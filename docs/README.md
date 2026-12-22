# Pingo Driver App — documentation map

Every doc under `docs/`, one line each. [`../CLAUDE.md`](../CLAUDE.md) routes you here; the
repo [`../README.md`](../README.md) says what the app is and how to run it. The same layout is
used in all four Track Me repos.

**Rule:** every change updates its docs in the same PR — see
[`processes/DOCS_RULES.md`](processes/DOCS_RULES.md).

## Log

- [`CHANGES.md`](CHANGES.md) — per-change session log, newest on top. Add an entry before every push.
- Release notes live in [`../CHANGELOG.md`](../CHANGELOG.md) (repo root).

## Overview

How the whole app fits together.

- [`overview/ARCHITECTURE.md`](overview/ARCHITECTURE.md) — stack, layering rules, folder map, screen-size budget.
- [`overview/DATA_LAYER.md`](overview/DATA_LAYER.md) — transport → api fns → TanStack Query hooks, query keys, caching, offline persistence.
- [`overview/ERROR_HANDLING.md`](overview/ERROR_HANDLING.md) — `AppError` kinds, the four data states, driver-specific states.
- [`overview/OPTIMISATION.md`](overview/OPTIMISATION.md) — battery, GPS cadence, lists, bundle size and startup.
- [`overview/UX_GUIDELINES.md`](overview/UX_GUIDELINES.md) — UX rules for an app used while driving.

## Modules

One doc per feature area, all in the shape of
[`processes/templates/MODULE_TEMPLATE.md`](processes/templates/MODULE_TEMPLATE.md).

- [`modules/LOCATION_TRACKING.md`](modules/LOCATION_TRACKING.md) — **the hero feature**: GPS watch, throttle, keepalive, offline buffer, duty state, socket. Read before touching anything location-related.
- [`modules/DASHBOARD.md`](modules/DASHBOARD.md) — Home: duty hero, GO/END, vehicle card, On board card, quick actions.
- [`modules/ROUTE_MANAGEMENT.md`](modules/ROUTE_MANAGEMENT.md) — recording a custom route's first rides; Pickup / Drop journeys.
- [`modules/BOARDING.md`](modules/BOARDING.md) — QR pass scanning, offline scan queue, on-board roster.
- [`modules/COMMUNICATIONS.md`](modules/COMMUNICATIONS.md) — Riders tab, absences, quick broadcasts, popups, push.
- [`modules/AUTH.md`](modules/AUTH.md) — Driver ID sign-in, token refresh, driver-only gate, sign-out.
- [`modules/PROFILE.md`](modules/PROFILE.md) — read-only profile, enrollment key, app version.
- [`modules/OFFLINE_STATUS.md`](modules/OFFLINE_STATUS.md) — online / degraded / offline, banner, offline queues.
- [`modules/APP_UPDATES.md`](modules/APP_UPDATES.md) — native-APK update check and install banner.
- [`modules/APP_SHELL.md`](modules/APP_SHELL.md) — `App.js` providers, navigation, error boundary, `config.js`.

Removed features with no doc left: earnings (2026-08-07), vehicle registration (2026-10-06; its
note was deleted 2026-12-22) and trip history (code deleted 2026-12-22). See [`CHANGES.md`](CHANGES.md).

## Processes

How work gets done.

- [`processes/SETUP.md`](processes/SETUP.md) — local setup, environment variables, first run.
- [`processes/ADDING_A_FEATURE.md`](processes/ADDING_A_FEATURE.md) — the ship-a-feature loop.
- [`processes/WORKING_AN_ISSUE.md`](processes/WORKING_AN_ISSUE.md) — issue → regression tests → PR → merge, for agents and people alike.
- [`processes/BRANCHING_AND_PRS.md`](processes/BRANCHING_AND_PRS.md) — branch names, one PR per change, PR description, checks, who merges.
- [`processes/RELEASING.md`](processes/RELEASING.md) — EAS builds, Play / direct-APK releases, store checklist (no OTA yet).
- [`processes/DOCS_RULES.md`](processes/DOCS_RULES.md) — which doc to update for which change.
- [`processes/templates/MODULE_TEMPLATE.md`](processes/templates/MODULE_TEMPLATE.md) — copy to start a module doc.

## Testing

- [`testing/README.md`](testing/README.md) — every test location, what it covers, the command to run it, what CI runs.
- [`testing/TESTING_GUIDE.md`](testing/TESTING_GUIDE.md) — traceability: behaviour ↔ test file ↔ layer ↔ trigger.
- [`testing/ADDING_A_TEST.md`](testing/ADDING_A_TEST.md) — which layer, plus the GPS/socket cases.
- [`testing/TEST_PLAN_UNIT.md`](testing/TEST_PLAN_UNIT.md) · [`testing/TEST_PLAN_INTEGRATION.md`](testing/TEST_PLAN_INTEGRATION.md) · [`testing/TEST_PLAN_E2E.md`](testing/TEST_PLAN_E2E.md) — coverage plans per layer.

## Design

- [`design/DESIGN.md`](design/DESIGN.md) — the design language in one paragraph.
- [`design/STYLEGUIDE.md`](design/STYLEGUIDE.md) — Signal Ink tokens, components, copy and a11y spec (`src/theme/tokens.js` is the source).

## History

Finished one-off plans and logs, kept for the record; they may not match the code.

- [`history/RESTRUCTURE_PLAN.md`](history/RESTRUCTURE_PLAN.md) — the 2026-07 restructure plan.
- [`history/IMPLEMENTATION_GUIDE.md`](history/IMPLEMENTATION_GUIDE.md) — how the restructure todos were executed.
- [`history/PROGRESS.md`](history/PROGRESS.md) — restructure phase progress.
- [`history/SIGNAL_INK_PLAN.md`](history/SIGNAL_INK_PLAN.md) — the Signal Ink redesign plan.

## Outside `docs/`

- [`../.maestro/README.md`](../.maestro/README.md) — Maestro install and flow list.
- `../todos/` — a separate routine/backlog system with its own `CLAUDE.md` and `ROUTINE.md`; left
  as it is. Its todo files cite docs by their **old** paths (e.g. `docs/LOCATION_TRACKING.md` is
  now `docs/modules/LOCATION_TRACKING.md`, `docs/TEST_PLAN_UNIT.md` is now
  `docs/testing/TEST_PLAN_UNIT.md`); use this map to find them.
- Enforcement: [`../scripts/check-docs.mjs`](../scripts/check-docs.mjs) + `.githooks/pre-push`
  (enable with `git config core.hooksPath .githooks`).
- Backend integration matrix (server side):
  [TrackMe-backend `TEST_PLAN_INTEGRATION.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/testing/TEST_PLAN_INTEGRATION.md).
