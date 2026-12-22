# Driver App — Error Handling & UX

> How the app behaves on failure/empty/offline, plus driver-specific location/permission
> states. Principle: the driver always sees a clear, professional
> state — and the **tracking status is never ambiguous** (a driver must always know if the
> backend is receiving their location).

## Error taxonomy (`lib/errors.ts`)
Same `AppError` model as user-app, with two driver-specific kinds added:
```ts
export type AppErrorKind =
  | 'offline' | 'timeout' | 'http' | 'parse' | 'unknown'
  | 'permission'   // location permission denied / services off
  | 'tracking';    // start/stop tracking ack failed, socket not connected
```
- `AppError.fromHttp(status, body)` copies `code`/`message`/`fields` from the server body.
- `normalizeError`, `isOfflineError`, `userMessage` as in user-app; `userMessage` maps known
  server `code`s + the two new kinds to friendly, actionable copy.

## The four data states (every data view handles all four)
Loading → skeleton/`LoadingScreen`; Empty → `EmptyState`; Error → `ErrorState` + Retry;
Offline → `OfflineBanner` + cached data. Reviewers reject screens handling only loading+success.

## Components (`components/ui/` unless noted)
- `InlineError` — under form fields (login).
- `ErrorState` — full/compact error block with Retry (uses `userMessage`).
- `OfflineBanner` — reads the three-way network state (`online` / `degraded` / `offline`).
- `OfflineActionNote` — amber note under an action that is disabled while offline.
- `components/ErrorBoundary.tsx` — app-root crash fallback + Reload.
- `components/PermissionDeniedState.tsx` — location permission denied, with Open Settings.
- There is no full-screen offline page: the navigators stay mounted offline (`OfflineScreen`
  was deleted 2026-08-23).

## Driver-specific states
- **Tracking status indicator** (dashboard): clearly show `idle / starting / tracking /
  reconnecting(buffering) / error`. While tracking and offline, show "buffering — N queued",
  not a silent failure.
- **Location permission denied**: dedicated state explaining why location is needed + "Open
  Settings" action; tracking controls disabled until granted.
- **GPS/location services off**: actionable message.
- **Start-tracking ack failure**: `ErrorState` (kind `tracking`) with Retry; do not show the
  toggle as "on" if the backend didn't confirm.

## Form error pattern
Client validation first (`InlineError`); server `fields` → per-field inline; top-level →
form-level `ErrorState compact`. Submit buttons use mutation `isPending`.

## Global safety net
`ErrorBoundary` wraps the navigator in `App.js`. There is no toast utility; screens show
results inline.

## Logging hygiene (production)
Gate `console.*` behind `__DEV__`; **never log token material**. `socket.ts` is gated; one
ungated `console.log` remains at the start of `AuthContext`'s init effect (no token in it).

## Definition of done
- Every query-backed screen renders all four states.
- Tracking status is always unambiguous; offline-while-tracking shows buffering, not failure.
- Permission-denied + GPS-off have explicit, actionable UX.
- No raw server error rendered; everything via `userMessage`. No token logged.
