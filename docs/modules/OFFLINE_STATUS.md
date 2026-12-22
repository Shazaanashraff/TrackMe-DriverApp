# OFFLINE / BACKEND STATUS — Pingo Driver App

**Status:** `SHIPPED` — three-way network state (online / degraded / offline), the offline
banner, offline-disabled actions, and the offline queues that keep a shift's data.

---

## 1. Purpose

Tells the driver, without taking the app over, when the phone has no connection or the server is
unreachable, and keeps working from cached data. The hard constraint: going offline must not lose
GPS fixes, boarding scans or recorded rides — each has its own queue that replays on reconnect.
There is no full-screen offline page (`OfflineScreen` was deleted 2026-08); the navigators stay
mounted so the enrollment key and the offline GPS buffer stay reachable.

## 2. Key files (one job each)

| File | Responsibility |
|---|---|
| `src/services/backendStatus.js` | NetInfo (device connectivity) + `GET /health` every 30 s and on app foreground → `'online' \| 'degraded' \| 'offline'`; `subscribeNetworkStatus`, `subscribeBackendStatus`, `markBackendOnline/Offline` (aliases of `markBackendHealthy/Unhealthy`). |
| `src/context/NetworkStatusContext.js` | Starts the monitor (mounted in `App.js`); `useNetworkStatus()` → `{ networkState, isOffline, isDegraded }`. |
| `src/services/api/transport.ts` | Marks the backend online on any HTTP answer and offline on a network failure, so the state follows real traffic. |
| `src/components/ui/OfflineBanner.tsx` | "No connection — showing cached data" (offline) / "Can't reach the server — showing saved data" (degraded). |
| `src/components/ui/OfflineActionNote.tsx` | Amber note under an action disabled while offline (e.g. Login's "You need a connection to sign in."). |
| `src/app/queryClient.ts` | `networkMode: 'offlineFirst'`, 24 h persisted cache for `me`, `vehicle`, `routes`, `boarding`, `communications`. |
| `src/services/locationDispatch.ts` | Offline GPS buffer (50 fixes, AsyncStorage) — owned by [LOCATION_TRACKING.md](LOCATION_TRACKING.md). |
| `src/features/boarding/useBoardingScan.ts` | Offline scan queue — owned by [BOARDING.md](BOARDING.md). |
| `src/services/routeRecorder.ts` | Offline ride queue — owned by [ROUTE_MANAGEMENT.md](ROUTE_MANAGEMENT.md). |

## 3. Data flow

```
NetInfo.isConnected ─┐
GET /health (30 s, on foreground) ─┼→ backendStatus → computeNetworkState()
transport success / network error ─┘        │
                                            ├→ NetworkStatusContext → OfflineBanner, LoginScreen, BoardingRoster, communications
                                            └→ subscribeBackendStatus → useBoardingScan replay
socket reconnect → locationDispatch replays buffered fixes; useTrackingSession announces a pending shift
```

## 4. Contracts (API / socket / storage)

| Kind | Name | Shape / notes |
|---|---|---|
| REST | `GET /health` | Public. 2xx = backend healthy. Polled every 30 s. |
| Storage | AsyncStorage `driver_location_buffer` | Buffered GPS fixes (see LOCATION_TRACKING). |
| Storage | AsyncStorage `boarding_scan_queue` | Offline scans (see BOARDING). |
| Storage | AsyncStorage `route_recording_queue`, `route_recording_active` | Unsent and in-progress rides (see ROUTE_MANAGEMENT). |
| Storage | AsyncStorage `trackme-driver-query-cache` | Persisted query cache, 24 h max age. |

## 5. Not visible in the frontend

- `degraded` means the phone is online but the server is not answering (e.g. Render cold start).
- What happens to queued GPS fixes while offline: they are capped at 50 (oldest dropped),
  persisted so a headless relaunch keeps them, and replayed oldest-first on reconnect. Fixes the
  server refuses for good (`VEHICLE_NOT_FOUND`, `FORBIDDEN_ROLE`) are not buffered.
- An offline-started shift is `pending`; a server refusal on reconnect ends it and clears the
  unsendable buffer.

## 6. Known gotchas / regressions

- Communications lists use their own `online` flag from `CommunicationProvider`, read from the
  same context.
- The health poll uses plain `fetch`, not `requestJson`, and marks health itself; the transport
  separately marks the backend online/offline from real API traffic.

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| Unit | `src/services/__tests__/backendStatus.test.js` | monitor, subscribe, exactly one notification per real change |
| Unit | `src/components/ui/__tests__/OfflineBanner.test.tsx` | hidden online, offline vs degraded copy |
| Unit | `src/app/__tests__/queryClient.test.tsx` | persisted prefixes, key never persisted |
| Unit | `src/services/__tests__/locationDispatch.test.ts` | buffer cap, replay order, headless restore |
| Integration | `__integration__/offline-scan-roster.int.test.tsx` | offline scan → replay on reconnect |
| E2E | *not written yet* (todo 067) | offline → reconnect while tracking |

Rows: "Cross-cutting" in [`TESTING_GUIDE.md`](../testing/TESTING_GUIDE.md).

## 8. Change protocol

1. Run the tests above green first.
2. Never add a full-screen offline gate; keep the navigators mounted.
3. Add tests for every changed state or queue rule; re-run `lint`, `typecheck`, `test`.
4. Update this doc (and the owning module doc for a queue), the `TESTING_GUIDE.md` rows and
   [`CHANGES.md`](../CHANGES.md).
