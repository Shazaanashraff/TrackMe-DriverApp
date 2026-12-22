# Testing — Pingo Driver App

Every place a test lives in this repo, what it covers, how to run it, and what CI runs.
How to write a new one: [`ADDING_A_TEST.md`](ADDING_A_TEST.md). Which test covers which
behaviour: [`TESTING_GUIDE.md`](TESTING_GUIDE.md).

## Where tests live

| Location | Kind | Covers | Run with | In CI? |
|---|---|---|---|---|
| `src/**/__tests__/*.test.{ts,tsx,js}` (next to the code) | **Unit** — Jest (`jest-expo` preset) + React Native Testing Library | helpers, `lib/`, hooks (`renderHook`), components, screens, services (socket, `locationDispatch`, background task, route recorder) with mocked network/socket/native modules | `npm test` | **yes** |
| `src/__tests__/` | Unit — repo-wide guards | `app.config.js` release config, `config.js` URL resolution, "small imports" (no whole icon/font barrels) | `npm test` | **yes** |
| `__integration__/*.int.test.tsx` (repo root) | **Integration** — Jest, contract level | real `services/api/*` + `lib/errors` with only `global.fetch` (or the socket) mocked: auth refresh, vehicle, routes, tracking socket contract, plus end-to-end flows through real screens (login role gate, shift lifecycle, offline scan → replay → roster) | `npm test` (same Jest run) | **yes** |
| `.maestro/*.yaml` | **E2E** — Maestro on a device/emulator | `smoke.yaml` (app launches to Login), `qr-scan.yaml` (sign in → open the scanner), `on-board-roster.yaml` (sign in → On board card → roster). Setup: [`.maestro/README.md`](../../.maestro/README.md) | `npm run test:e2e` (device) · `npm run test:e2e:dry` (parse only) | no — local only |
| TypeScript | **Typecheck** — `tsc --noEmit` over the TS files (`allowJs`, `checkJs: false`) | types across `src/`, `App.js` imports, tests | `npm run typecheck` | no — local only |
| ESLint | **Lint** — `eslint .` (`.eslintrc.js`, layering warnings) | style, hooks rules, layering | `npm run lint` (0 errors required) | no — local only |

Jest setup: `jest.setup.js` (global mocks for AsyncStorage, `expo-task-manager`, `expo-keep-awake` and NetInfo). Config is the
`jest` block in `package.json` (preset `jest-expo`, 15 s timeout, coverage from `src/**`).

## Commands

```bash
npm test                         # all Jest tests: unit + integration (what CI runs)
npm test -- src/hooks/vehicle    # one folder or file
npx jest --ci --forceExit        # CI-style run (no watch, exits on open handles)
npm run test:coverage            # with coverage; thresholds: lines 60 %, branches 50 %
npm run typecheck                # tsc --noEmit
npm run lint                     # eslint .   (npm run lint:fix to auto-fix)
npm run test:e2e:dry             # validate Maestro flows without a device
npm run test:e2e                 # run Maestro flows (needs MAESTRO_APP_ID + a running app)
```

`qr-scan` and `on-board-roster` need `DRIVER_TEST_EMAIL` (a Driver ID or email) and
`DRIVER_TEST_PASSWORD` for a driver whose route has QR boarding switched on.

## What CI runs

`.github/workflows/ci.yml`, job **Unit Tests**, on every push and on pull requests to `main`:
Node 20 → `npm ci` → `npm test` with `CI=true`. That is **Jest only** (unit + integration). Lint,
typecheck and Maestro are not in CI: run them yourself before merging (see
[`../processes/BRANCHING_AND_PRS.md`](../processes/BRANCHING_AND_PRS.md)).

## When to add or update a test

Update tests **and** the matching [`TESTING_GUIDE.md`](TESTING_GUIDE.md) row when:

- an endpoint function in `src/services/api/*` changes URL, method, headers or body;
- a hook's query key, cache policy or invalidation changes;
- `AuthContext` changes (login, **driver role gate**, refresh, logout);
- a socket tracking event or payload changes (`driver:location`, `driver:start-tracking`,
  `driver:stop-tracking`), or `locationDispatch`, `useLocationBroadcast`, `useTrackingSession`,
  `useBackgroundTracking` or the background task behave differently;
- a screen or flow step changes for tracking, QR boarding, custom-route recording or the Riders tab
  (add or update the Maestro flow when a journey changes);
- a helper or `lib` function changes (`formatters`, `locationUtils`, `geo`, `errors`, `queryKeys`);
- error, offline or permission UX changes (`InlineError`, `ErrorState`, `OfflineBanner`, duty
  hero states, permission states);
- an `EXPO_PUBLIC_*` variable is renamed or added;
- caching, offline persistence or location-batching policy changes.

Then keep `lint`, `typecheck` and `test` green and run the affected Maestro flow (or
`test:e2e:dry`). Which docs change alongside: [`../processes/DOCS_RULES.md`](../processes/DOCS_RULES.md).

## The other testing docs

- [`TESTING_GUIDE.md`](TESTING_GUIDE.md) — traceability: behaviour ↔ test file ↔ layer ↔ trigger.
- [`ADDING_A_TEST.md`](ADDING_A_TEST.md) — which layer, and the GPS/socket cases.
- [`TEST_PLAN_UNIT.md`](TEST_PLAN_UNIT.md) · [`TEST_PLAN_INTEGRATION.md`](TEST_PLAN_INTEGRATION.md) ·
  [`TEST_PLAN_E2E.md`](TEST_PLAN_E2E.md) — coverage plans per layer.
