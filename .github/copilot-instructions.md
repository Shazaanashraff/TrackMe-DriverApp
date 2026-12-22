# Copilot Instructions — driver-app (Pingo Driver App)

This file used to duplicate the project guide and drifted out of date. The single source of
truth is now **[`CLAUDE.md`](../CLAUDE.md)** (shape of the app, folder map, navigation, UI
components, rules), which routes to **[`docs/README.md`](../docs/README.md)** for detail.
Read those first.

## The short version

- Expo React Native (SDK ~54) app for bus drivers; standalone — shares no code with `user-app`.
- **Location broadcast is the product.** Read [`docs/modules/LOCATION_TRACKING.md`](../docs/modules/LOCATION_TRACKING.md)
  before touching GPS, the socket (`src/services/socket.ts`) or duty state.
- `TaskManager.defineTask` in `src/services/backgroundLocation.ts` stays at module scope and is
  imported from `App.js`.
- HTTP goes screen → hook (`src/hooks/*`, TanStack Query) → `src/services/api/<domain>.ts` →
  `src/services/api/transport.ts`. Screens never call `fetch` or `api.*` directly.
- Use the primitives in `src/components/ui/` and tokens from `src/theme/` — no raw hex.
- No untested code: behaviour changes ship with tests and a `docs/testing/TESTING_GUIDE.md` row.
- Every change updates its docs (module doc, `docs/CHANGES.md`, `docs/testing/TESTING_GUIDE.md`,
  `docs/processes/`, the `docs/README.md` map) — see `docs/processes/DOCS_RULES.md`.
