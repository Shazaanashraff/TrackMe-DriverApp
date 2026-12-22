# Driver App Docs Index

The documentation map for driver-app. [`../CLAUDE.md`](../CLAUDE.md) routes you here.
**Modules** = "how does feature X work". **Guides** = "how do I do task Y".

> New module docs start from [`guides/_MODULE_TEMPLATE.md`](processes/templates/MODULE_TEMPLATE.md).
> House style: terse, senior-engineer, per-file "one job" tables.

## The hero feature
- **[LOCATION_TRACKING.md](modules/LOCATION_TRACKING.md)** — GPS watch, emit throttling, duty state, and
  the socket path. **Read this before touching anything location-related.** A regression here is
  invisible in this app and surfaces as missing buses in `user-app`.

## Modules (per feature)
- **[COMMUNICATIONS.md](modules/COMMUNICATIONS.md)** — the Riders tab: dated absence changes,
  fixed quick broadcasts, delivery progress, push setup, and recovery behavior.
- **[ROUTE_MANAGEMENT.md](modules/ROUTE_MANAGEMENT.md)** — recording a custom route's first rides,
  Pickup / Drop journeys.
- **[APP_UPDATES.md](modules/APP_UPDATES.md)** — native-APK update check and install banner.
- **[BUS_REGISTRATION.md](modules/BUS_REGISTRATION.md)** — record of a removed feature (managers
  assign vehicles now).

The rest are currently **stubs** — each names its source files and must be filled in by the next
change touching it:
[AUTH](modules/AUTH.md) · [DASHBOARD](modules/DASHBOARD.md) · [BOARDING](modules/BOARDING.md) ·
[PROFILE](modules/PROFILE.md) · [OFFLINE_STATUS](modules/OFFLINE_STATUS.md)

Removed features with no doc left: earnings (2026-08-07) and trip history (unmounted 2026-10-06,
code deleted 2026-12-22). See [CHANGES.md](CHANGES.md).

## Guides
- **[guides/ADDING_A_FEATURE.md](processes/ADDING_A_FEATURE.md)** — the ship-a-feature loop.
- **[guides/ADDING_A_TEST.md](testing/ADDING_A_TEST.md)** — which layer, plus the GPS/socket cases.
- **[guides/RELEASING.md](processes/RELEASING.md)** — ⚠️ release tooling is **not set up yet**; read before assuming.
- **[guides/WORKING_AN_ISSUE.md](processes/WORKING_AN_ISSUE.md)** — issue → regression tests → PR →
  merge, for agents and manual sessions alike.
- **[guides/_MODULE_TEMPLATE.md](processes/templates/MODULE_TEMPLATE.md)** — copy to start a module doc.

## Architecture (cross-cutting)
- **[ARCHITECTURE.md](overview/ARCHITECTURE.md)** · **[DATA_LAYER.md](overview/DATA_LAYER.md)** ·
  **[ERROR_HANDLING.md](overview/ERROR_HANDLING.md)** · **[OPTIMISATION.md](overview/OPTIMISATION.md)** ·
  **[UX_GUIDELINES.md](overview/UX_GUIDELINES.md)** · **[IMPLEMENTATION_GUIDE.md](history/IMPLEMENTATION_GUIDE.md)**
- **[RESTRUCTURE_PLAN.md](history/RESTRUCTURE_PLAN.md)** — historical plan (the 2026-07 restructure; done).

## Design
- **[redesign/SIGNAL_INK_PLAN.md](history/SIGNAL_INK_PLAN.md)** · **[redesign/STYLEGUIDE.md](design/STYLEGUIDE.md)**

## Testing
- **[TESTING_GUIDE.md](testing/TESTING_GUIDE.md)** — traceability table.
- **[QA_UPDATE_TRIGGERS.md](processes/DOCS_RULES.md)** — when to update tests + docs.
- **[TEST_PLAN_UNIT.md](testing/TEST_PLAN_UNIT.md)** / **[TEST_PLAN_INTEGRATION.md](testing/TEST_PLAN_INTEGRATION.md)** / **[TEST_PLAN_E2E.md](testing/TEST_PLAN_E2E.md)**

## Status & log
- **[CHANGES.md](CHANGES.md)** — session log (write before every push).
- **[../CHANGELOG.md](../CHANGELOG.md)** · **[PROGRESS.md](history/PROGRESS.md)**
- **Enforcement:** [`../scripts/check-docs.mjs`](../scripts/check-docs.mjs) + `.githooks/pre-push`.
  Enable with `git config core.hooksPath .githooks`.

> Canonical backend integration/CRUD matrix: `../../backend/docs/TEST_PLAN_INTEGRATION.md`.
