# BOARDING — Pingo Driver App

**Status:** `SHIPPED` — QR pass scanning (BOARD/ALIGHT), offline scan queue, and the enrolled
on-board roster ("X / Y on board"). Only on routes where the manager switched QR boarding on.

---

## 1. Purpose

The driver scans a rider's QR pass as they get on or off; the server decides whether the scan is
a BOARD or an ALIGHT and records it. Home shows how many enrolled riders are on board, and the
roster page lists each one. The hard constraint: a scan made with no signal must never be lost
or shown as a failure — it is saved and replayed.

## 2. Key files (one job each)

| File | Responsibility |
|---|---|
| `src/screens/QRScannerScreen.tsx` | Camera (`expo-camera` `CameraView`), camera-permission state with settings steps, maps scan status to a feedback banner, shows the pending (queued) count. |
| `src/features/boarding/useBoardingScan.ts` | Submits a scan through `authenticatedRequest`, 3 s cooldown, friendly error copy per status, offline queue in AsyncStorage, replay with exponential backoff when the backend comes back, roster invalidation. |
| `src/features/boarding/ScanFeedbackBanner.tsx` | Coloured banner + viewfinder colour; one buzz for a recorded scan, a double buzz for a refused one, none for a saved one. |
| `src/screens/BoardingRosterScreen.tsx` | "On board today" page: count summary, every enrolled rider with an ON / OFF / NOT_BOARDED pill, guests section, skeleton/empty/error/offline states. |
| `src/features/dashboard/OnBoardCard.tsx` | Home's "X / Y on board" card (pressable → roster). |
| `src/hooks/boarding/index.ts` | `useBoardingRosterQuery(vehicleId)` (qk `boardingRoster`, 30 s stale). |
| `src/services/api/boarding.ts` | `submitBoardingScan`, `getBoardingRoster`. |
| Backend | [`TrackMe-backend QR_ATTENDANCE.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/QR_ATTENDANCE.md) |

## 3. Data flow

```
QRScannerScreen (barcode) → useBoardingScan.submitScan(qrToken)
   → authenticatedRequest(api.submitBoardingScan) → POST /api/driver/boarding/scan
      success   → banner "<name> · <code> · BOARD|ALIGHT · <time>" (or the server's discrepancy)
                  → invalidate qk.boardingRoster(vehicleId)
      debounced → "Already recorded"
      offline   → push to AsyncStorage 'boarding_scan_queue' → amber "Saved — will confirm when back online."
      4xx       → friendly message (see §4)
   backend healthy again (subscribeBackendStatus) → replay queue oldest-first, backoff 1 s → 8 s

OnBoardCard / BoardingRosterScreen → useBoardingRosterQuery → GET /api/driver/boarding/roster?vehicleId=
```

## 4. Contracts (API / socket / storage)

| Kind | Name | Shape / notes |
|---|---|---|
| REST | `POST /api/driver/boarding/scan` | `{ token: qrToken, vehicleId, type? }` (the app sends no `type`; the server toggles). → `{ studentName, riderCode, type, timestamp, discrepancy?, plannedAbsence?, … }` or `{ debounced: true }`. 401 invalid/expired QR · 403 QR off for the route **or** rider not enrolled (told apart by the message) · 404 vehicle not the driver's. |
| REST | `GET /api/driver/boarding/roster?vehicleId=` | `{ vehicleId, routeId, tripId, enrolledCount, onBoardCount, roster: [{ studentId, studentName, status, lastEventAt }], guests: [...] }`. 403 when QR is off. |
| Storage | AsyncStorage `boarding_scan_queue` | `[{ qrToken, vehicleId, timestamp }]` scans made offline. |
| Storage | query cache `boarding` prefix | Persisted, so the roster shows offline. |

## 5. Not visible in the frontend

- The server enforces the per-route `qrEnabled` switch on both endpoints; Home hides the entry
  points too (see [DASHBOARD.md](DASHBOARD.md)).
- PUBLIC routes have no enrollment, so `enrolledCount` is 0 there; riders who scan without being
  enrolled appear under guests.
- After a valid scan the server may return a planned-absence discrepancy ("marked absent today"),
  shown in place of the normal line.
- On replay, non-offline errors are dropped: the server is the source of truth and replays are
  idempotent.

## 6. Known gotchas / regressions

- A 403 has two meanings; `friendlyMessageFor` tells them apart by "not enrolled" in the message.
- The 3 s cooldown swallows a second scan of the same pass; the screen says "Please wait".
- `QRScannerScreen.tsx` (~350 lines) is over the screen budget.

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| Unit | `src/features/boarding/__tests__/useBoardingScan.test.ts` | success/debounced/error, offline queue + replay + backoff, roster invalidation, error copy |
| Unit | `src/features/boarding/__tests__/ScanFeedbackBanner.test.tsx` | colours and vibration per result |
| Unit | `src/screens/__tests__/QRScannerScreen.test.tsx` | camera permission, feedback banners, cooldown, queued state |
| Unit | `src/screens/__tests__/BoardingRosterScreen.test.tsx`, `src/features/dashboard/__tests__/OnBoardCard.test.tsx`, `src/hooks/boarding/__tests__/useBoardingRosterQuery.test.ts` | roster page, card, query |
| Integration | `__integration__/offline-scan-roster.int.test.tsx` | scan offline → saved → reconnect → replay → roster updates |
| E2E | `.maestro/qr-scan.yaml`, `.maestro/on-board-roster.yaml` | open scanner from Home; open the roster from the card |

Rows: "Boarding / QR Attendance" in [`TESTING_GUIDE.md`](../testing/TESTING_GUIDE.md).

## 8. Change protocol

1. Run the tests above green first.
2. Keep scan logic in `useBoardingScan`; the screen only maps status to UI.
3. Add tests for every changed status or message; re-run `lint`, `typecheck`, `test`.
4. Update this doc, the `TESTING_GUIDE.md` rows and [`CHANGES.md`](../CHANGES.md). A payload
   change also updates the backend QR_ATTENDANCE doc.
