# DASHBOARD — Pingo Driver App

**Status:** `SHIPPED` — the Home tab: duty hero + GO/END, journey choice, custom-route card,
vehicle card, On board card, quick actions and the quick-broadcast panel.

---

## 1. Purpose

Home is where a driver goes on and off duty and sees, at a glance, whether riders can see them.
It composes the GPS path ([LOCATION_TRACKING.md](LOCATION_TRACKING.md)), the vehicle and route
the manager assigned, custom-route recording ([ROUTE_MANAGEMENT.md](ROUTE_MANAGEMENT.md)), QR
boarding ([BOARDING.md](BOARDING.md)) and quick broadcasts
([COMMUNICATIONS.md](COMMUNICATIONS.md)). The hard constraint: the duty state shown must never be
ambiguous, and a driver can go on duty even with no connection.

## 2. Key files (one job each)

| File | Responsibility |
|---|---|
| `src/screens/DriverDashboard.tsx` | Wires everything: vehicle + route queries, `useTrackingSession`, `useLocationBroadcast`, `useBackgroundTracking`, keep-awake, the recorder, End-journey confirm, alerts, unfinished-ride prompt, `driver:assignment` listener. |
| `src/features/dashboard/DutyHero.tsx` | Navy hero: greeting, headline/subline/dot, GO/END, stat chips, buffered-fix count, lost-connection warning. |
| `src/features/dashboard/dutyHeroState.ts` | **Pure** state machine for the hero's headline/subline/dot (off duty, live, on duty offline, reconnecting, permission denied, no vehicle / assignment removed). |
| `src/features/dashboard/GoButton.tsx` | The big GO/END button (a11y labels, idle pulse only off duty, reduce-motion aware). |
| `src/features/dashboard/VehicleCard.tsx` | Vehicle name, route and shuttle name; "No vehicle yet / Ask your manager to assign one" when none (not pressable). Also used on Profile. |
| `src/features/dashboard/OnBoardCard.tsx` | "X / Y on board" card, opens `BoardingRoster`. |
| `src/features/dashboard/JourneyPicker.tsx`, `SetUpJourneyCard.tsx`, `CustomRouteCard.tsx`, `StopNameSheet.tsx`, `journeys.ts`, `customRouteMessages.ts` | Custom-route UI — documented in [ROUTE_MANAGEMENT.md](ROUTE_MANAGEMENT.md). |
| `src/features/dashboard/BackgroundLocationDisclosure.tsx` | The Play-required disclosure shown before the background-location prompt. |
| `src/features/dashboard/useSocketConnection.ts` | Connects the socket for the signed-in token and reports `connecting`. |
| `src/features/communications/BroadcastPanel.js` | Quick-broadcast panel and absence strip at the bottom of Home — see [COMMUNICATIONS.md](COMMUNICATIONS.md). |
| `src/hooks/vehicle/index.ts` | `useMyVehicleQuery` (404 → `null`, 5 min stale, revalidates on mount/focus). |
| `src/hooks/route/index.ts` | `useRouteDetailsQuery` (route detail incl. `qrEnabled`, 5 min stale). |
| `src/components/ui/PressableScale.tsx`, `FadeInItem.tsx`, `src/hooks/useReduceMotion.ts` | Press and list-entry micro animations, off when Reduce Motion is on. |

## 3. Data flow

```
DriverDashboard
  useMyVehicleQuery ─ GET /api/vehicle/my-vehicle (qk.myVehicle)   ← refetch on socket 'driver:assignment'
  useRouteDetailsQuery(routeId) ─ GET /api/routes/:id (qk.route)    → qrBoarding = route.qrEnabled === true
  useCustomRouteQuery ─ GET /api/driver/custom-routes/current       → JourneyPicker / CustomRouteCard
  useTrackingSession → status idle | starting | tracking | pending | error
     onDuty = tracking || pending
       → useLocationBroadcast({ active: onDuty }) → locationDispatch → driver:location
       → useBackgroundTracking(onDuty)
       → expo-keep-awake while on duty and background tracking is not running
  dutyHeroState(status, connection, permission, vehicle…) → DutyHero
```

GO → `session.start()` (with the chosen journey). End journey → `ConfirmSheet` → recorder
`finish()` (send the ride) → `session.stop()`.

## 4. Contracts (API / socket / storage)

| Kind | Name | Shape / notes |
|---|---|---|
| REST | `GET /api/vehicle/my-vehicle` | Bearer. The assigned vehicle (`vehicleId`/`_id`, `routeId`/`assignedRoute`, shuttle name). **404 = no vehicle** (the hook returns `null`). |
| REST | `GET /api/routes/:id` | Sent with the driver's token. `{ routeId, routeName, stops, qrEnabled, … }` (unwrapped from `data`). |
| Socket | `driver:assignment` (in) | A manager changed the assignment: Home refetches the vehicle. |
| Socket | `driver:start-tracking` / `driver:stop-tracking` / `driver:location` (out) | Owned by [LOCATION_TRACKING.md](LOCATION_TRACKING.md). |
| Storage | AsyncStorage `driver_had_vehicle_before` | Picks "Vehicle assignment removed" over "No vehicle assigned yet". |
| Storage | query cache (`vehicle`, `routes` prefixes) | Persisted for offline start; see [DATA_LAYER.md](../overview/DATA_LAYER.md). |

## 5. Not visible in the frontend

- QR boarding is a per-route manager switch (`Route.qrEnabled`). The On board card and the "Scan
  rider QR" row render only with a vehicle **and** the switch on; off, loading or no route hides
  both. A manager's change reaches the driver within the 5-minute route cache.
- Drivers cannot register or edit a vehicle (removed 2026-10-06 and 2026-12-22); managers assign
  vehicles in WebAdmin (Manager › Vehicles, or Manager › Drivers).
- GO with no connection starts a `pending` shift: on duty locally, GPS buffering, amber hero,
  announced to the server on reconnect.
- There is no trip progress, earnings or trip history on Home (all removed).

## 6. Known gotchas / regressions

- `dutyHeroState.ts` is pure on purpose — test it directly; keep copy out of the component.
- Priority in the hero: reconnecting > lost-connection warning > permission denied.
- A vehicle the manager took away must disappear (404 → `null`), or a cached vehicle keeps GO
  pressable.
- `DriverDashboard.tsx` is ~480 lines, over the 250-line screen budget; split it when next making
  a large change.

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| Unit | `src/screens/__tests__/DriverDashboard.test.js` | QR gate, alerts on start/stop failure, no-vehicle messaging, lost-connection wiring, journeys, unfinished ride |
| Unit | `src/features/dashboard/__tests__/dutyHeroState.test.ts`, `DutyHero.test.tsx`, `GoButton.test.tsx` | every hero state, GO/END labels and a11y |
| Unit | `src/features/dashboard/__tests__/VehicleCard.test.tsx`, `OnBoardCard.test.tsx`, `BackgroundLocationDisclosure.test.tsx` | cards and disclosure |
| Unit | `src/hooks/vehicle/__tests__/vehicle.test.ts` | 404 → null, revalidation |
| Integration | `__integration__/vehicle.int.test.tsx`, `routes.int.test.tsx`, `shift-lifecycle.int.test.tsx` | vehicle/route contracts, GO → stream → END |
| E2E | `.maestro/qr-scan.yaml`, `.maestro/on-board-roster.yaml` | Home entry points to the scanner and roster |

Rows: "Home / DutyHero" and "Vehicle & Routes" in [`TESTING_GUIDE.md`](../testing/TESTING_GUIDE.md).

## 8. Change protocol

1. Run the tests above green first.
2. Anything touching GPS, duty state or the socket: read [LOCATION_TRACKING.md](LOCATION_TRACKING.md) first.
3. Keep hero copy in `dutyHeroState.ts`; keep fetch logic in hooks.
4. Add tests for every changed state; re-run `lint`, `typecheck`, `test`.
5. Update this doc, the `TESTING_GUIDE.md` rows and [`CHANGES.md`](../CHANGES.md).
