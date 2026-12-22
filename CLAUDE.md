# driver-app — Pingo Driver App

Expo React Native app (SDK ~54) for bus drivers: go on duty, broadcast real-time GPS, scan
passenger QR passes, record a custom route's first rides, and send riders quick updates. Standalone
project — shares **no code** with `user-app`.

**This file is a router, not a manual.** It gives you the shape of the app and points you at the
one doc you need. Deep detail lives in [`docs/`](docs/README.md) — do not duplicate it here.

---

## Session start

1. Check claude-mem for prior context (`/mem-search <topic>`) before re-reading files.
2. Open [`docs/README.md`](docs/README.md) — the documentation map.
3. Doing feature / test / release work? Go straight to the matching guide:
   - **Setting up a clone** → [`docs/processes/SETUP.md`](docs/processes/SETUP.md)
   - **Adding a feature** → [`docs/processes/ADDING_A_FEATURE.md`](docs/processes/ADDING_A_FEATURE.md)
   - **Adding a test** → [`docs/testing/ADDING_A_TEST.md`](docs/testing/ADDING_A_TEST.md) ·
     where tests live and how to run them: [`docs/testing/README.md`](docs/testing/README.md)
   - **Branches, PRs, merging** → [`docs/processes/BRANCHING_AND_PRS.md`](docs/processes/BRANCHING_AND_PRS.md)
   - **Cutting a release** → [`docs/processes/RELEASING.md`](docs/processes/RELEASING.md)
   - **Working a GitHub issue** (agent routine/schedule or manual "finish up #N") →
     [`docs/processes/WORKING_AN_ISSUE.md`](docs/processes/WORKING_AN_ISSUE.md)
4. Before you push, update the docs your change touches (see "Every change updates its docs"
   below) and append an entry to [`docs/CHANGES.md`](docs/CHANGES.md).

**One-time setup per clone:**
```bash
git config core.hooksPath .githooks
```

> **The hero path is location broadcast.** If a change touches GPS, the socket, or duty state, read
> [`docs/modules/LOCATION_TRACKING.md`](docs/modules/LOCATION_TRACKING.md) first — passengers see a stale or absent
> bus when this breaks, and the failure is invisible from inside this app.

---

## Where to look (the map)

| I need to… | Read |
|---|---|
| **GPS broadcast, duty state, socket emit** (the hero feature) | [`docs/modules/LOCATION_TRACKING.md`](docs/modules/LOCATION_TRACKING.md) |
| Driver sign-in / session / role gate | [`docs/modules/AUTH.md`](docs/modules/AUTH.md) |
| The Home/duty screen (DutyHero, GoButton, vehicle card) | [`docs/modules/DASHBOARD.md`](docs/modules/DASHBOARD.md) |
| QR scanning + boarding/alighting + the on-board roster | [`docs/modules/BOARDING.md`](docs/modules/BOARDING.md) |
| Recording + submitting custom routes | [`docs/modules/ROUTE_MANAGEMENT.md`](docs/modules/ROUTE_MANAGEMENT.md) |
| Riders tab: riders, absences, quick broadcasts, popups, push | [`docs/modules/COMMUNICATIONS.md`](docs/modules/COMMUNICATIONS.md) |
| Driver profile | [`docs/modules/PROFILE.md`](docs/modules/PROFILE.md) |
| Native-APK update check / install banner (direct-APK builds only) | [`docs/modules/APP_UPDATES.md`](docs/modules/APP_UPDATES.md) |
| Offline / backend-status handling | [`docs/modules/OFFLINE_STATUS.md`](docs/modules/OFFLINE_STATUS.md) |
| App entry, providers, navigation, error boundary, `config.js` | [`docs/modules/APP_SHELL.md`](docs/modules/APP_SHELL.md) |
| Data fetching / caching | [`docs/overview/DATA_LAYER.md`](docs/overview/DATA_LAYER.md) |
| Error taxonomy + UI states | [`docs/overview/ERROR_HANDLING.md`](docs/overview/ERROR_HANDLING.md) |
| Folder structure / layering / TS policy | [`docs/overview/ARCHITECTURE.md`](docs/overview/ARCHITECTURE.md) |
| Performance, battery, bundle size · UX rules | [`docs/overview/OPTIMISATION.md`](docs/overview/OPTIMISATION.md) · [`docs/overview/UX_GUIDELINES.md`](docs/overview/UX_GUIDELINES.md) |
| Design tokens, components, copy (Signal Ink) | [`docs/design/STYLEGUIDE.md`](docs/design/STYLEGUIDE.md) · [`docs/design/DESIGN.md`](docs/design/DESIGN.md) |
| Tests: locations, commands, CI · traceability | [`docs/testing/README.md`](docs/testing/README.md) · [`docs/testing/TESTING_GUIDE.md`](docs/testing/TESTING_GUIDE.md) |
| Which doc to update for a change | [`docs/processes/DOCS_RULES.md`](docs/processes/DOCS_RULES.md) |
| Old plans (restructure, Signal Ink reskin) | [`docs/history/`](docs/README.md#history) |

---

## Architecture at a glance

```
src/
  screens/            One file per screen (DriverDashboard, QRScanner, BoardingRoster,
                      DriverProfile, Login, ForgotPassword)
  features/<domain>/  dashboard (DutyHero, GoButton, VehicleCard, OnBoardCard,
                      CustomRouteCard, JourneyPicker, SetUpJourneyCard, StopNameSheet,
                      BackgroundLocationDisclosure, dutyHeroState.ts, journeys.ts,
                      useSocketConnection), boarding (useBoardingScan,
                      ScanFeedbackBanner), profile (EnrollmentKeyCard), communications
                      (Riders tab, rider profile, dated absences, quick broadcasts,
                      popups, push, and the app-owned realtime bridge)
  components/         ErrorBoundary, PermissionDeniedState, ShiftVehicleIcon (SVG
                      logo mark); components/ui/ = Signal Ink primitives
  context/
    AuthContext.js    Auth state, login/logout, token refresh, authenticatedRequest()
    NetworkStatusContext.js  Starts the network monitor; exposes online/degraded/offline
  navigation/          AppNavigator — auth gate → MainTabs + pushed screens
  app/queryClient.ts   TanStack Query client + AsyncStorage persistence
  hooks/<domain>/      auth, boarding, vehicle, route, customRoute (TanStack Query)
  hooks/               useTrackingSession, useLocationBroadcast, useBackgroundTracking,
                       useAppUpdateCheck, useAuthedRequest (401 → refresh → retry),
                       useReduceMotion
  services/
    api/ + api.js      HTTP calls (api/ split by domain; api.js re-exports api/index)
    socket.ts          Socket.IO — emitLocation, start/stopTracking
    backendStatus.js   Health poller + NetInfo — three-way online/degraded/offline state
    locationDispatch.ts    # Shared GPS pipeline: throttle + offline buffer + emit.
                           # Both the foreground watcher and the background task feed this.
    backgroundLocation.ts  # TaskManager background location task (registered from App.js
                           # at module scope — the OS can launch the process headless, so this
                           # registration must never move into a screen)
    routeRecorder.ts   Records a custom route's first rides (points + named stops)
  lib/                 queryKeys, errors
  helpers/             formatters (formatTime), geo (haversine), locationUtils (shouldEmit
                       throttle), appVersion
  theme/               Signal Ink tokens + `theme` object
```

### Navigation flow

```
App.js
└── AppNavigator (root native stack)
    ├── [logged out]   → Login, ForgotPassword (only role `driver` may sign in — enforced in `useLogin`)
    └── [logged in]    → MainTabs (bottom tabs) + pushed: QRScanner, BoardingRoster, RiderProfile
                           MainTabs:
                           ├── Dashboard      ("Home" tab — DutyHero + VehicleCard + OnBoardCard)
                           ├── Riders         ("Riders" tab — rider directory | absences, segmented)
                           └── DriverProfile  ("Profile" tab)
```

Going offline no longer takes the app over: the navigators stay mounted so a driver keeps
access to the vehicle enrollment code and the offline GPS buffer while the backend is
unreachable. `NetworkStatusProvider` (`src/context/NetworkStatusContext.js`, mounted in
`App.js`) starts the network monitor, and `OfflineBanner` and the query layer read it, but no
offline state is threaded into `AppNavigator`. There is no full-screen offline page.
There is no Trips or Earnings tab: earnings were removed on 2026-08-07, and the unmounted trip
history screen was deleted on 2026-12-22 because the backend saves no trip when a journey ends.
Only `driver` role users may log in (enforced in `useLogin`, `src/hooks/auth`, which `LoginScreen` uses).
Tab screen names stay `Dashboard`/`DriverProfile` so existing
`navigation.navigate('…')` call sites keep working; pushed screens (`QRScanner`,
`BoardingRoster`) are registered on the root stack above the tabs, so navigating to
them from a tab bubbles up automatically.
The "Signal Ink" reskin is done; `docs/history/SIGNAL_INK_PLAN.md` is its historical plan.
See `docs/modules/COMMUNICATIONS.md` for message, absence, broadcast, push, and recovery contracts.

---

## The non-negotiables

- **Location broadcast is the product.** Don't change emit cadence, throttling (`shouldEmit`), or
  duty state without reading [`docs/modules/LOCATION_TRACKING.md`](docs/modules/LOCATION_TRACKING.md) and adding tests.
- **Background tracking's `TaskManager.defineTask` stays at module scope.** It's registered from
  `App.js` because the OS can launch the process headless — moving it into a screen breaks it silently.
- **No untested code.** Behaviour changes ship with tests + a
  [`docs/testing/TESTING_GUIDE.md`](docs/testing/TESTING_GUIDE.md) row.
- **Every change updates its docs** (in the same PR; details in
  [`docs/processes/DOCS_RULES.md`](docs/processes/DOCS_RULES.md)):
  1. the module doc of every module it touches — a new module gets a new doc from
     [`docs/processes/templates/MODULE_TEMPLATE.md`](docs/processes/templates/MODULE_TEMPLATE.md)
     (and a row in the map above and in `scripts/check-docs.mjs`);
  2. a [`docs/CHANGES.md`](docs/CHANGES.md) entry, before every push;
  3. a [`docs/testing/TESTING_GUIDE.md`](docs/testing/TESTING_GUIDE.md) row for new or changed tests;
  4. the [`docs/processes/`](docs/README.md#processes) doc when a process changes;
  5. the [`docs/README.md`](docs/README.md) map when a doc is added, moved or removed.
- **Socket events are a backend contract.** Changing one means updating
  [`backend/docs/modules/REALTIME.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/REALTIME.md) too.

---

## UI components (`src/components/ui/`)

| Component      | Purpose |
|----------------|---------|
| `AppText`      | Text with a type-scale `variant` (display/h1/h2/body/label/caption/overline); `onInk` for white-on-navy, `weight` to override the role's default weight |
| `Card`         | White card, radius 12, hairline border, optional `title` |
| `ListRow`      | Icon-badge + title/subtitle/value row, optional `onPress` + chevron |
| `StatusPill`   | Pill badge; variants neutral/live/warn/danger |
| `EmptyState`   | Centered icon + title/subtitle + optional action Button |
| `Skeleton`     | Pulsing placeholder block (reduce-motion aware) — replaces full-screen spinners in lists |
| `ConfirmSheet` | Bottom-sheet confirm/cancel modal (End journey, Log out) |
| `FormInput`    | Labeled text input; `icon`, `error` props; focus ring in signal blue |
| `PrimaryButton`| `variant` = primary/secondary/danger; `loading`/`disabled`; override style via `style` prop |
| `ScreenHeader` | Back (chevron-back) + left-aligned title + right placeholder |
| `LoadingScreen`| Full-screen centered ActivityIndicator, page bg + signal-blue spinner |
| `OfflineBanner` / `InlineError` / `ErrorState` | Status/error surfaces recolored to theme tokens |
| `OfflineActionNote` | Inline note under an action that needs the backend while offline |
| `UpdateAvailableBanner` | Install banner for direct-APK builds (see `docs/modules/APP_UPDATES.md`) |
| `PressableScale` | Pressable that shrinks slightly while pressed (micro animation; off under Reduce Motion) |
| `FadeInItem`   | Fades/slides list rows in, a moment apart (off under Reduce Motion) |

All primitives read colors/type/spacing from `src/theme/` only (no hardcoded hex). See
`docs/design/STYLEGUIDE.md` §6.1 for the full spec each one implements.

---

## Helpers (`src/helpers/`)

| File / function | Purpose |
|----------|---------|
| `formatters.js` `formatTime(dateString)` | `"02:30 PM"` format; used by `BoardingRosterScreen` |
| `geo.js` | Haversine distance and breadcrumb helpers |
| `locationUtils.ts` | `distanceMeters`, `shouldEmit` throttle, `usableHeading` (GPS path) |
| `appVersion.ts` | Installed version label ("v1.0.2 (build 5)") shown to drivers and compared by the update check |

The driver app shows no money anywhere (earnings removed 2026-08-07), so the old currency and
date formatters were deleted.

---

## Running tests

```bash
npm start          # expo
npm test           # jest
npm run typecheck
npm run lint
npm run test:e2e   # maestro test .maestro   (--dry-run via test:e2e:dry)
```
CI runs `npm test` (Jest) only; lint, typecheck and Maestro are local. See
[`docs/testing/README.md`](docs/testing/README.md).
