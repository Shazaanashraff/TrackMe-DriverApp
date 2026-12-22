# LOCATION_TRACKING — Pingo Driver App (the hero feature)

**Status:** `SHIPPED` — foreground + background GPS broadcast, throttle, 30 s keepalive, offline
buffer and replay, offline go-on-duty, token refresh on reconnect.

---

## 1. Purpose

Broadcasts the bus's position to the backend while the driver is on duty, so riders and
managers see a live vehicle. A regression here is **invisible inside this app**: it shows up as a
stale or missing bus in the User App and the web admin map. The design detail below is the
contract for that path; read it before changing cadence, throttling, duty state or the socket.

## 2. Key files (one job each)

| File | Responsibility |
|---|---|
| `src/services/socket.ts` | Typed Socket.IO transport: `connectSocket`, `emitLocation`, `startTracking`, `stopTracking`, connection state, token refresher, backoff reconnect. |
| `src/hooks/useTrackingSession.ts` | Shift lifecycle: `idle → starting → tracking`, offline `pending`, re-announce on reconnect, `error`. |
| `src/hooks/useLocationBroadcast.ts` | Foreground `watchPositionAsync` → `locationDispatch`; permission state; lost-connection streak. |
| `src/hooks/useBackgroundTracking.ts` | Background-permission upgrade and OS location updates for the shift. |
| `src/services/locationDispatch.ts` | One pipeline for both producers: throttle (3 m / 2.5 s), 30 s keepalive, 50-fix AsyncStorage buffer, replay, shift-refusal callbacks. |
| `src/services/backgroundLocation.ts` | `TaskManager.defineTask` at **module scope** (imported from `App.js`); headless restore + reconnect from the stored token. |
| `src/helpers/locationUtils.ts`, `src/helpers/geo.js` | `shouldEmit`, `distanceMeters`, `usableHeading`, speed; haversine and breadcrumbs. |
| `src/features/dashboard/useSocketConnection.ts`, `dutyHeroState.ts` | Connection state for the hero; what the driver sees (see [DASHBOARD.md](DASHBOARD.md)). |
| Backend | [backend `REALTIME.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/REALTIME.md) |

## 3. Data flow

```
GO → useTrackingSession.start() → driver:start-tracking { vehicleId, startedAt?, direction? } (ack)
on duty (tracking | pending):
  useLocationBroadcast (foreground) ─┐
  backgroundLocation task (OS)      ─┴→ locationDispatch → throttle → driver:location (ack)
                                                       └→ socket down / NACK → buffer (50) → replay on reconnect
END → driver:stop-tracking { vehicleId } (ack) → idle
```

## 4. Contracts (API / socket / storage)

| Kind | Name | Shape / notes |
|---|---|---|
| Socket | `driver:start-tracking` (out, ack) | `{ vehicleId, startedAt?, direction? }`; 5 s ack timeout. |
| Socket | `driver:location` (out, ack) | `vehicleId, routeId, lat, lng, heading?, speed?, accuracy?, timestamp`; 5 s ack timeout; NACK re-buffers, `stale: true` ack does not. |
| Socket | `driver:stop-tracking` (out, ack) | `{ vehicleId }`; 5 s ack timeout. |
| Socket | handshake `auth.token` | Expired-token refusal → refresh → reconnect; refused handshake → backoff 2 s → 30 s. |
| Storage | AsyncStorage `driver_location_buffer` | Buffered fixes + active target, restored by a headless launch. |

## 5. Not visible in the frontend

- The backend ends a session it has not heard from for 90 s; the 30 s keepalive keeps a parked,
  on-duty shuttle live.
- A headless background launch has no `AuthProvider`, so no token refresh.
- `VEHICLE_NOT_FOUND` / `FORBIDDEN_ROLE` refusals end the shift and are never buffered.

## 6. Known gotchas / regressions

- `TaskManager.defineTask` must stay at module scope, registered from `App.js`.
- Never start a second GPS watcher (the route recorder listens to the dispatch stream).
- See the design notes below for every past regression and its fix.

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| Unit | `src/services/__tests__/socket.test.ts` | acks + timeouts, payloads, token refresh, backoff reconnect |
| Unit | `src/hooks/__tests__/useTrackingSession.test.ts` | lifecycle, offline `pending`, re-announce retry |
| Unit | `src/hooks/__tests__/useLocationBroadcast.test.ts` | permission, throttle, buffer, lost connection |
| Unit | `src/services/__tests__/locationDispatch.test.ts`, `backgroundLocation.test.ts`, `src/hooks/__tests__/useBackgroundTracking.test.ts` | pipeline, keepalive, headless task, background permission |
| Unit | `src/helpers/__tests__/locationUtils.test.ts`, `geo.test.js` | pure throttle/geo helpers |
| Integration | `__integration__/tracking.int.test.tsx`, `shift-lifecycle.int.test.tsx` | socket contract, GO → stream → END |
| E2E | *not written yet* (todos 062, 063, 067) | start/stop, permission denied, offline → reconnect |

Full list in "Testing" below and the "Tracking (hero)" rows of
[`TESTING_GUIDE.md`](../testing/TESTING_GUIDE.md).

## 8. Change protocol

1. Read this whole doc first; run the tests above green.
2. Change cadence, throttling (`shouldEmit`) or duty state only with tests for the new rule.
3. A socket event or payload change updates [backend `REALTIME.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/REALTIME.md) in the same change.
4. Exercise the emit path on a real device before release (see [RELEASING.md](../processes/RELEASING.md)).
5. Update this doc, the `TESTING_GUIDE.md` rows and [`CHANGES.md`](../CHANGES.md).

---

## Design notes (detail)


> The driver app exists to broadcast accurate, reliable GPS to the backend so passengers see
> live buses. This doc is the design for that path. Reliability + battery + offline tolerance
> are production-critical.

## Current state (verified)
- `useLocationBroadcast` watches position (~3s / 3m) while a shift is active and feeds every fix
  into `services/locationDispatch`, which throttles, emits `driver:location`, or buffers.
- `useBackgroundTracking` promotes the shift to OS-managed background updates once the driver
  grants background permission; the foreground watcher stands down while that is running, since
  both feed the same dispatcher.
- `startTracking(vehicleId, startedAt?, direction?)` / `stopTracking(vehicleId)` emit `driver:start-tracking` /
  `driver:stop-tracking`; **both ack paths are timeout-bounded** — an unanswered start used to
  leave the GO button spinning forever with no way to retry.
- **Pressing GO with no connection no longer fails.** `startTracking` resolves
  `{ success: false, offline: true }` when the socket is down; `useTrackingSession` parks the
  shift in a `'pending'` state (on duty locally, GPS buffering) and announces it for real on the
  next reconnect — see §"Offline go-on-duty" below.
- **A reconnect refused over an expired token refreshes it and tries again.** Access tokens last
  15 minutes and the server checks the token only when a connection opens. After a drop (screen
  lock, network switch) the reconnect used to offer the same expired token; the server refused
  it, socket.io stops retrying after an auth refusal, and the shift sat on "Offline, will sync
  later" while riders never saw the vehicle. Now `connect_error` with `jwt expired` or
  `Invalid token` calls the refresher `AuthContext` registers via `setSocketTokenRefresher`, puts
  the fresh token on `socket.auth` and reconnects. `AuthContext.refreshAccessToken` shares one
  in-flight refresh between the socket and 401 retries, because the backend rotates the refresh
  token on every use and a second parallel refresh would sign the driver out. A refresh that fails
  for lack of network (`offline` / `timeout`) no longer signs the driver out. A refreshed token
  refused for a reason other than expiry is tried once per connection, not in a loop.
  **Not covered:** a headless background launch has no `AuthProvider`, so no refresher; it still
  reconnects with the stored token only.
- **A refreshed token no longer drops the connection (2026-10-19).** `connectSocket(token)` with a
  new token used to call `socket.disconnect().connect()`, so every 15-minute refresh opened a gap in
  which the server's events (absence notices, location acks) were lost. The new token is now kept on
  `socket.auth` for the next handshake; a connected socket stays up, a refused one (`active` false)
  connects at once, and one socket.io is already retrying picks the token up on its next attempt.
  Signing out closes the socket (`disconnectSocket`), so a new token here is always the same account.
- **A refused reconnect retries on its own (2026-10-19).** socket.io stops retrying once the
  server's auth middleware refuses a handshake (`socket.active` goes false), so a refusal the
  refresh could not fix, or a refresh that came back empty, left the driver on "Reconnecting…"
  for good. `connect_error` with `socket.active === false` now schedules `socket.connect()` on a
  backoff: `RECONNECT_BASE_MS` 2 s, doubling, capped at `RECONNECT_MAX_MS` 30 s. One retry is
  pending at a time; it is skipped if socket.io came back by itself, reset on `connect`, and
  cancelled by `disconnectSocket()`. A transport failure (`active` still true) is left to
  socket.io.
- **A failed re-announce retries while the socket stays up.** After a reconnect,
  `useTrackingSession` re-announces a live shift. One failed re-announce used to keep
  "Reconnecting…" up until the next connection change. Now a refusal a retry can fix (no `code`,
  `RATE_LIMITED` or `SERVER_ERROR`) retries on the same 2 s to 30 s backoff
  (`REANNOUNCE_BASE_MS` / `REANNOUNCE_MAX_MS`). An `offline` ack waits for the next reconnect,
  and any other refusal (for example `VEHICLE_NOT_FOUND`) is not retried. A drop, END, unmount or
  a fresh reconnect cancels the pending retry, and a fresh reconnect starts back at 2 s.
- Backend contract for all of the above: [backend `REALTIME.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/REALTIME.md).

## Architecture (three pieces)

### 1. `services/socket.ts` (typed transport)
Typed exports: `connectSocket(token)`, `emitLocation(vehicleId, routeId, lat, lng, ack?, heading?, timestamp?)`,
`startTracking(vehicleId, startedAt?, direction?): Promise<TrackingAck>`, `stopTracking(vehicleId)`,
`onConnectionStateChange`, `disconnectSocket`, `setSocketTokenRefresher`. No React. No business
logic. (The old `notificationService` listeners for booking/route/payment events were removed
2026-12-22: the backend never sends those events to drivers.)

### 2. `hooks/useTrackingSession.ts` (lifecycle)
Owns the **session**: start → broadcasting → stop.
- `start()` → `startTracking(vehicleId, …)`; on ack success set state `tracking`; on a **connectivity**
  failure (`ack.offline`) set state `pending`; on a server refusal surface an `AppError`
  (kind `tracking`) and set state `error`.
- `stop()` → `stopTracking(vehicleId)` → state `idle`. From `pending` it short-circuits straight to
  `idle` (nothing reached the server to stop).
- Tracks `status: 'idle' | 'starting' | 'tracking' | 'pending' | 'error'`, derived from socket
  connection state + acks.
- On unmount / logout / app-background-policy, stop cleanly.

### 3. `hooks/useLocationBroadcast.ts` (the GPS pump)
Owns position acquisition + emit, active while `useTrackingSession` is `tracking` **or**
`pending` (an offline-started shift buffers locally until it reconnects).
- Request permissions first (foreground always; background if enabled — see below). Expose
  `permission: 'granted' | 'denied' | 'undetermined'` for UX.
- `watchPositionAsync` with tuned accuracy/interval (see Battery).
- **Throttle/batch** emits (see below); attach an ack callback to detect dropped emits.
- **Offline buffer**: when socket disconnected or emit nacks fail, queue fixes (cap size,
  drop oldest) and **replay** on reconnect so the server gets a continuous-ish trail.
- Cleanup: remove the watcher on stop/unmount; never leak a background watcher.

The dashboard composes: `useMyVehicleQuery` (which vehicle) → `useTrackingSession` → while tracking,
`useLocationBroadcast`.

## Battery & accuracy policy (Phase 7: 071)
- Use `Accuracy.High` (not `BestForNavigation`) by default; allow a "high-accuracy" toggle.
- Adaptive interval: faster updates when moving, slower when stationary (compare last fix
  distance via `locationUtils`); skip emits below a min distance delta.
- **A min-distance gate alone silently ends a shift.** The distance filter emits nothing while a
  shuttle waits at a stop, and the backend ends any session it has not heard from for 90s
  (`LIVE_STALE_AFTER_MS`) — a parked, on-duty vehicle used to flip to OFFLINE for every rider
  after ~2 minutes. So `MAX_INTERVAL_MS` (30s) overrides the distance gate in `shouldEmit()`, and
  `locationDispatch` runs a keepalive timer that re-sends the last known fix if the platform has
  stopped producing callbacks entirely. The latter is the only path on web, where the browser's
  `watchPosition` fires once for a device that never moves. Any change here must stay well inside
  the backend's stale window — see the backend's `docs/modules/REALTIME.md` §7.
- Batch multiple fixes into one emit per N seconds when the backend accepts arrays (else emit
  the latest and drop intermediate). Document which the backend supports.
- Stop the watcher immediately on `stop()` — a running GPS watcher is the #1 battery drain.

## Heading (vehicle direction on rider and manager maps)
- Every fix carries `heading` (degrees clockwise from north) from `usableHeading(coords)` in
  `helpers/locationUtils.ts`. It is the GPS course only while the vehicle moves at
  `MIN_HEADING_SPEED_MPS` (1 m/s) or faster. Otherwise it is null: platforms report -1 or a
  stale 0 with no course, and a parked vehicle's course swings at random.
- `emitLocation(..., heading)` adds `heading` to the `driver:location` payload only when it
  is a number. The backend already stores and relays it on `vehicle:update`
  (`backend/docs/modules/REALTIME.md`). Map clients keep the last direction they saw while it
  is null.
- Both producers set it: the foreground watcher (`useLocationBroadcast`) and the background
  task (`backgroundLocation.ts`). Buffered fixes keep it, since the fix object is persisted.

## Speed (2026-12-22)
- Every fix carries `speed` (metres per second) from `usableSpeed(coords)` in
  `helpers/locationUtils.ts`: the GPS speed when it is a number 0 or above, otherwise null (iOS
  reports -1 when it has no speed).
- `emitLocation(..., heading, timestamp, speed)` adds `speed` to the `driver:location` payload
  only when it is a number 0 or above, so a missing speed stays missing. The backend contract
  already had the field (`backend/docs/modules/REALTIME.md`), stores it, and the manager's Live
  tracking page turns it into km/h. Before this, the app never sent it and the page always showed
  0 km/h.
- Both producers set it (foreground watcher and background task), and buffered fixes keep it.
- The 30s keepalive re-sends the last fix with `speed: 0` when it had one: it only fires when the
  vehicle has stood still for that long, so the old moving speed would be wrong.

## Accuracy, refusals and session end (2026-12-22)
- `emitLocation(..., heading, timestamp, speed, accuracy)` adds `accuracy` (metres) when it is a
  number 0 or above. The backend already took it (`backend/docs/modules/REALTIME.md`) and uses it
  to ignore poor fixes for stop arrivals and when deciding pickup or drop.
- The foreground watcher stamps `location.timestamp` (when the fix was taken), falling back to
  `Date.now()`.
- `emitFix` reads the refusal `code`. `ASSIGNMENT_CHANGED`, `SHUTTLE_UNAVAILABLE`,
  `VEHICLE_NOT_FOUND` and `FORBIDDEN_ROLE` are repeated for every fix, so they are not buffered:
  `onShiftRefused` fires once per shift and `DriverDashboard` calls `session.endByServer()`, which
  ends the shift locally with a "Journey ended" alert. `INVALID_COORDS` / `INVALID_INPUT` drop that
  fix. Other refusals (no code, rate limit, server error, ack timeout) are buffered as before.
- `useTrackingSession`'s reconnect re-announce ends the shift the same way on a refusal a retry
  can't fix, instead of leaving "Reconnecting…" up for good. The error kind is `shift-ended`, so
  the off-duty alert ("Couldn't confirm you're off duty") never fires for it.
- The backend now keeps the running `sessionId` and `startedAt` when the same driver re-announces
  the same journey within 10 minutes of its last fix, so a reconnect no longer resets stop-arrival
  alerts or the shift clock.

## Fix timestamp (2026-10-19)
- `emitLocation(..., heading, timestamp)` adds `timestamp` (epoch ms, when the fix was taken) to
  the `driver:location` payload when it is a finite number, and `emitFix` passes
  `fix.timestamp`. The contract already had the field (`backend/docs/modules/REALTIME.md`); the
  backend keeps a fix only if it is not older than the stored one, clamping a phone clock that is
  too far off to server time.
- Before this, a fix re-sent after a slow ack counted as new and went out to riders, so their van
  jumped back to an old spot.

## Background tracking (Phase 7: 072) — IMPLEMENTED

A shift must keep broadcasting with the driver's screen locked, so tracking is **not**
foreground-only. Three pieces:

**`services/locationDispatch.ts` — one pipeline, two producers.** The throttle, the offline
buffer, and the emit path live here rather than inside the React hook, because the OS-driven
background task runs outside React and must share the same buffer and the same last-emitted
fix. The foreground watcher and the background task both call `dispatchFix()`. UI reads it
back through `subscribeToFixes` / `subscribeToBufferCount`.

Buffer and session target are mirrored to AsyncStorage: the OS can launch this process
**headless**, with no React tree having run, so `restoreDispatchState()` rehydrates both before
the first fix is handled.

**`services/backgroundLocation.ts` — the OS task.** `TaskManager.defineTask` is registered at
module scope and imported from `App.js`, never from a screen — a headless launch mounts no
navigator. `startLocationUpdatesAsync` runs with an Android `foregroundService` notification
(Android kills a background location process within minutes without one) and
`showsBackgroundLocationIndicator` on iOS. If the task wakes with a dead socket it reconnects
from the stored token; anything it still can't send buffers and replays.

**`hooks/useBackgroundTracking.ts` — two-step permission.** A shift starts foreground-only on
GO, then background is offered behind `BackgroundLocationDisclosure`. **Google Play requires
that disclosure to precede the system prompt** and to name the data, the background collection,
and the purpose — do not merge it into the OS dialog or show it afterwards. Once granted, later
shifts promote automatically without re-prompting. The OS service is stopped when the shift
ends *and* on unmount, so logout cannot strand a running foreground service.

While tracking foreground-only (background declined or not yet granted), the dashboard holds
`expo-keep-awake` so a screen timeout can't silently demote the shift to nothing.

**Testing this needs a physical device and a dev-client/EAS build — Expo Go cannot run
background location.** Everything else about the shift is exercised in Jest with the OS APIs
mocked.

## Offline buffer (Phase 7: 073) — IMPLEMENTED
- `services/locationDispatch.ts` keeps the last `MAX_BUFFER_SIZE` (50) fixes, persisted to
  AsyncStorage (`driver_location_buffer`) so a headless relaunch can restore them.
- On reconnect it replays them in order with their timestamps; the backend dedupes by timestamp.

## Offline go-on-duty (Offline & Caching Audit, chunk 1)
Pressing GO with no connection used to dead-end at `Alert("Couldn't go on duty",
"Socket not connected")` — the GPS pipeline never started, so a driver in a dead zone could not
begin a shift at all.

Now:
- `startTracking()` tags its not-connected rejection `{ offline: true }`.
- `useTrackingSession.start()` sees that and enters **`pending`** instead of `error`: it records
  the GO-press time (`pendingSinceRef`, in memory) and keeps `activeVehicleIdRef`.
- `DriverDashboard` turns `useLocationBroadcast` / `useBackgroundTracking` / keep-awake on for
  `pending` as well as `tracking`, so fixes buffer in `locationDispatch` from the moment GO is
  pressed. `DutyHero` shows an amber "You're on duty · No signal — you'll sync when you're back
  online" with the existing "saved, not sent" buffered-count chip; GO reads END.
- On the next `onConnectionStateChange('connected')` the reconnect effect emits
  `startTracking(vehicleId, <GO-press time as ISO>)`. Success → `tracking`, and the existing
  `locationDispatch` replay flushes the buffer. A still-offline retry keeps it `pending`. A
  **server refusal** (e.g. the vehicle was un-assigned during the offline window) → `error`;
  `active` then goes false and `locationDispatch` clears the unsendable buffer.
- **Not covered:** surviving an app kill before reconnect. `pending` is in-memory only — this
  matches today's behaviour for a *confirmed* shift (neither survives a cold start) and is called
  out as a shared follow-up, not a regression.
- Backend: `driver:start-tracking` accepts an optional `startedAt`, clamped to `[now − 6h, now]`
  (`backend/docs/modules/REALTIME.md`).

## Permission & error UX (ties to [ERROR_HANDLING.md](../overview/ERROR_HANDLING.md))
- Permission denied → clear screen explaining why + a button to open settings; tracking
  disabled until granted.
- GPS unavailable / location services off → actionable message.
- Socket down while tracking → "reconnecting, buffering" state, not a crash.
- **Lost-connection warning (issue #30)**: distinct from a dropped socket — `useLocationBroadcast`
  tracks a streak of consecutive server-rejected (NACK) updates while the socket believes it's
  connected (e.g. repeated ack timeouts, issue #13) and flips `lostConnection: true` once the
  streak hits `REJECTION_STREAK_THRESHOLD` (5). DutyHero shows "Losing connection — recent updates
  may not be reaching the server" while live; the streak/warning reset on any acknowledged update
  or when tracking stops. Priority: reconnecting > lost-connection warning > permission denied.

## Testing
- `socket` token refresh: an expired-token refusal refreshes and reconnects, network errors are
  left to socket.io, back-to-back refusals share one refresh, a non-expiry refusal is retried once
  per connection; `AuthContext` shares one refresh between socket and 401 retry, stays signed in
  on a network failure, signs out on a server rejection.
- `socket` refreshed token: a connected socket keeps its connection and saves the new token, a
  refused one connects with it, one socket.io is retrying is left to its own loop.
- `socket` backoff reconnect (fake timers): a refusal with `active` false retries at 2, 4, 8, 16,
  30, 30 s; a transport failure schedules nothing; back-to-back refusals keep one retry; `connect`
  resets the backoff; a socket that came back on its own is not reconnected; `disconnectSocket`
  cancels; an empty refresh still retries. `emitLocation` sends `timestamp` and leaves it out
  when null or NaN.
- `useTrackingSession` re-announce retry (fake timers): 2 s then 4 s until the server takes it,
  then reconnecting clears; no retry for `VEHICLE_NOT_FOUND` or an `offline` ack; a drop cancels
  and the next reconnect starts at 2 s; END and unmount cancel.
- `locationDispatch`: throttle, buffer cap/replay ordering, NACK re-buffer vs. accepted-stale,
  headless restore from AsyncStorage, reset at end of shift.
- `backgroundLocation`: OS batch → dispatch, headless reconnect from the stored token,
  foreground-service options, start/stop idempotence.
- `useBackgroundTracking`: offer/dismiss, grant + deny, auto-start on a later shift, stop on
  shift end and on unmount.
- `useTrackingSession`: start success/failure (ack), stop, cleanup on unmount (mock socket);
  **offline GO → `pending`; pending announced with the real press time on reconnect → `tracking`;
  still-offline retry stays `pending`; server refusal on reconnect → `error`; END from `pending`
  → `idle` without a socket call**.
- `useLocationBroadcast`: permission branches; throttle limits emit frequency (fake timers);
  min-distance skip; offline buffer queues + replays on reconnect; watcher removed on stop.
- `locationUtils`: distance, throttle, coord validation (pure).
- Integration (`__integration__/tracking.int.test.tsx`, `shift-lifecycle.int.test.tsx`): socket
  emit contract — `driver:location`/`start`/`stop` payload shapes + ack handling + reconnect replay.
- E2E: not written yet (todos 062, 063, 067: start/stop tracking, permission-denied,
  offline→reconnect). Today's Maestro flows are `smoke`, `qr-scan` and `on-board-roster`.

## Definition of done
- No location/socket logic remains inside screens (all in services/hooks).
- Tracking survives a socket drop (buffers + replays) and stops cleanly (no leaked watcher).
- Permission states have explicit UX.
- Battery policy implemented (adaptive interval + min-distance + stop-on-stop).
