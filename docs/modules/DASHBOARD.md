# DASHBOARD — Driver App

The Home/duty screen: DutyHero, GoButton, vehicle card, on-board card, custom-route section.

**Status:** `PLANNED (doc)` — the code is shipped; **this document is not yet written**.
Do not read its absence as "no such feature". Read the source below, then fill this file in from
[`../guides/_MODULE_TEMPLATE.md`](../processes/templates/MODULE_TEMPLATE.md) as part of your next change
here — that is the change protocol, not optional extra work.

## Source of truth until this doc exists

`src/screens/DriverDashboard.tsx`, `src/features/dashboard/` (incl. `dutyHeroState.ts`, `useSocketConnection`, `VehicleCard`, `OnBoardCard`, `CustomRouteCard`, `JourneyPicker`, `SetUpJourneyCard`, `customRouteMessages`)

> **Note for whoever writes this doc:** the duty state machine now has a `pending` status —
> pressing GO with no connection puts the shift on duty locally (GPS buffering, amber hero, GO
> reads END) and it is announced to the server on reconnect. `DriverDashboard` gates
> `useLocationBroadcast` / `useBackgroundTracking` / keep-awake on `tracking || pending`. Full
> description in [`../LOCATION_TRACKING.md`](LOCATION_TRACKING.md) §"Offline go-on-duty".

> **QR boarding is optional (2026-10-06).** The On board card and the "Scan rider QR" quick
> action render only when the driver has a vehicle **and** its route has the manager's per-route
> switch on (`Route.qrEnabled`, read through `useRouteDetailsQuery`). Off, still loading, or no
> route means neither shows. The route is cached for 5 minutes (and persisted), so a manager's
> change reaches the driver within that window. Trip Progress was removed the same day: its
> distance along the stop list was never the shuttle's real route.

> **Assignment refresh (2026-12-16).** Home listens for the server's `driver:assignment` socket
> event and reloads the vehicle, so a manager's change shows without signing in again. When the
> vehicle has a shuttle, its name is shown on the vehicle card and in the duty hero.

## What this doc must cover

Template section order: Purpose · Key files (one job each) · Data flow · Contracts (API/socket/
storage) · **Not visible in the frontend** · Gotchas · Tests · Change protocol.

Pay particular attention to:
- the **backend contract** it depends on — verify real endpoint paths against `backend/src`
  rather than inferring them, and link the matching `backend/docs/modules/*.md`;
- `dutyHeroState.ts` is a **pure state machine** for headline/subline/dot — test it directly;
- its relationship to [`../LOCATION_TRACKING.md`](LOCATION_TRACKING.md), which owns the GPS path.

## Custom-route card (2026-11-04)

For a vehicle on a custom route that is still collecting rides, Home shows `CustomRouteCard` between the duty
hero and the vehicle card ("Ride 3 of 5", live distance and stops, Add stop, Discard this ride). End journey now
also sends the ride being recorded before going off duty. Off a custom route nothing changes. Full detail:
[`ROUTE_MANAGEMENT.md`](ROUTE_MANAGEMENT.md).
