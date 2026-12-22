# Docs rules — Pingo Driver App

Which doc to update for which kind of change. The short rule: **every change updates its docs
in the same PR.** What counts as a test update lives in
[`../testing/README.md`](../testing/README.md#when-to-add-or-update-a-test).

## Every change

1. The **module doc** of every module it touches (`docs/modules/<NAME>.md`): key files,
   contracts, gotchas, tests, Status line. A new module gets a new doc copied from
   [`templates/MODULE_TEMPLATE.md`](templates/MODULE_TEMPLATE.md).
2. A **[`docs/CHANGES.md`](../CHANGES.md)** entry (template at the top of that file), newest on top.
3. A **[`testing/TESTING_GUIDE.md`](../testing/TESTING_GUIDE.md)** row for every new or changed test.
4. The **`processes/`** doc for a process that changed (setup, branching, releasing, issues).
5. The **[`docs/README.md`](../README.md)** map when a doc is added, moved or removed — and the
   "Where to look" table in [`CLAUDE.md`](../../CLAUDE.md) plus the `MODULES` map in
   [`scripts/check-docs.mjs`](../../scripts/check-docs.mjs) for a module doc.

## Which doc for which change

| You changed… | Update |
|---|---|
| GPS, duty state, `driver:*` socket events, `locationDispatch`, the background task | [`modules/LOCATION_TRACKING.md`](../modules/LOCATION_TRACKING.md) **and** the backend's [`REALTIME.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/REALTIME.md) for any event or payload change |
| An endpoint function in `src/services/api/*` (URL, method, headers, body) | the owning module doc's Contracts table, [`overview/DATA_LAYER.md`](../overview/DATA_LAYER.md) §2, and the backend module doc |
| A query key, cache policy, persistence or invalidation | [`overview/DATA_LAYER.md`](../overview/DATA_LAYER.md) + the module doc |
| `AuthContext` (login, driver role gate, refresh, logout) | [`modules/AUTH.md`](../modules/AUTH.md) |
| A screen or flow (tracking, QR boarding, custom-route recording, Riders tab) | that module's doc; the Maestro flow table in [`testing/README.md`](../testing/README.md) if an E2E flow changed |
| Error kinds, `userMessage` copy, offline/permission UX | [`overview/ERROR_HANDLING.md`](../overview/ERROR_HANDLING.md) (+ [`modules/OFFLINE_STATUS.md`](../modules/OFFLINE_STATUS.md) for offline) |
| Folder layout, layering, a new top-level folder | [`overview/ARCHITECTURE.md`](../overview/ARCHITECTURE.md) and the architecture block in `CLAUDE.md` |
| Battery, list, bundle or startup work | [`overview/OPTIMISATION.md`](../overview/OPTIMISATION.md) |
| Theme tokens, a `components/ui` primitive, copy | [`design/STYLEGUIDE.md`](../design/STYLEGUIDE.md) and the UI table in `CLAUDE.md` |
| An `EXPO_PUBLIC_*` variable | `.env.example`, [`processes/SETUP.md`](SETUP.md), [`modules/APP_SHELL.md`](../modules/APP_SHELL.md) |
| Build profiles, versioning, store setup | [`processes/RELEASING.md`](RELEASING.md) |
| A finished one-off plan | move it to `docs/history/` with a "Historical:" line at the top |

## Cross-repo rule

This app is one client of the Track Me backend. Changing a response shape, status code or socket
payload is never driver-app only: update the backend module doc in the same change, linked by
its full GitHub URL (`https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/<NAME>.md`).

## Enforcement

`node scripts/check-docs.mjs` (run by `.githooks/pre-push`) warns when `src/` changed without a
`CHANGES.md` entry, a module's code changed without its module doc, or tests changed without a
`TESTING_GUIDE.md` row. Enable it once per clone with `git config core.hooksPath .githooks`.
