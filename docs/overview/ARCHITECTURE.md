# Driver App — Architecture

> How the driver app is laid out today and the layering rules new code follows. The driver
> app's **hero feature is broadcasting GPS** (not consuming a map), so the realtime/location
> layer is first-class — see [LOCATION_TRACKING.md](../modules/LOCATION_TRACKING.md).
> (This file used to be the "target structure" for the 2026-07 restructure todos; that
> restructure is done and the plan is kept in [RESTRUCTURE_PLAN.md](../history/RESTRUCTURE_PLAN.md).)

## Stack (as installed)

- Expo SDK ~54, React Native 0.81, React 19; React Navigation v7 (native stack + bottom tabs).
- Location: `expo-location` (foreground watch + `expo-task-manager` background task).
  Realtime: `socket.io-client`.
- Data: `@tanstack/react-query` with an AsyncStorage persister (`src/app/queryClient.ts`).
- Storage: `@react-native-async-storage/async-storage`. Fonts: Inter via
  `@expo-google-fonts/inter` (loaded in `App.js`).
- **No maps library** (the driver broadcasts position; it does not show a map).
- TypeScript is incremental (`allowJs`); Jest (`jest-expo`) for unit + integration, Maestro for E2E.

## Layering rules (enforced by review + lint warnings in `.eslintrc.js`)

```
screens / features       UI only. No fetch(), no direct api.*/socket/location imports in screens.
        │ (calls hooks)
        ▼
hooks                    useXQuery / useXMutation; useTrackingSession; useLocationBroadcast;
        │                useBackgroundTracking
        ▼
services/api  +  services/socket  +  services/locationDispatch / backgroundLocation
        │
        ▼
backend
```

- Hooks never embed fetch/socket emit logic directly except via the typed service.
- Only `AuthContext` + the api transport touch tokens.
- No cross-app imports (`user-app`, `web-admin`, `backend`).
- New files TypeScript; convert a `.js` only when you are editing it anyway.
- Known exceptions: `features/boarding/useBoardingScan.ts` (a hook that lives in a feature folder)
  and `features/communications/` (owns its own transport and realtime bridge — see
  [modules/COMMUNICATIONS.md](../modules/COMMUNICATIONS.md)) import services directly.

## Folder structure (as it is)

```
App.js                    Providers (SafeArea, PersistQueryClient, Auth, NetworkStatus), fonts/splash,
                          NavigationContainer; imports services/backgroundLocation at module scope
src/
  app/queryClient.ts      QueryClient + AsyncStorage persister (persisted key prefixes listed there)
  config.js               API_URL, SOCKET_URL (env-driven — see .env.example)
  theme/                  Signal Ink tokens (tokens.js) + `theme` object (index.js)
  lib/
    errors.ts             AppError, normalizeError, userMessage (+ location/permission kinds)
    queryKeys.ts          central query-key registry (qk.*)
  services/
    api/                  transport.ts (timeout, size guard, single read, error normalize),
                          authHeaders.ts, auth.ts, vehicle.ts, routes.ts, customRoutes.ts,
                          boarding.ts, appReleases.ts; index.ts re-exports them as `api`
    api.js                re-exports api/index so callers import '../services/api'
    socket.ts             Socket.IO: connect, driver:location / start-tracking / stop-tracking
    locationDispatch.ts   shared GPS pipeline: throttle + offline buffer + emit
    backgroundLocation.ts TaskManager background task (defined at module scope)
    routeRecorder.ts      records a custom route's first rides
    backendStatus.js      health poller + NetInfo → online / degraded / offline
  context/
    AuthContext.js        tokens, role-gated login, authenticatedRequest()
    NetworkStatusContext.js  starts the network monitor; exposes the three-way state
  hooks/
    auth/ vehicle/ route/ customRoute/ boarding/   TanStack Query hooks per domain
    useTrackingSession.ts   start/stop tracking lifecycle (socket acks, offline "pending")
    useLocationBroadcast.ts foreground watch → locationDispatch
    useBackgroundTracking.ts background permission + task start/stop
    useAppUpdateCheck.ts    direct-APK update check
    useAuthedRequest.ts     calls an api fn through AuthContext.authenticatedRequest (401 → refresh → retry)
    useReduceMotion.ts      follows the phone's Reduce Motion setting
  helpers/                formatters (formatTime), geo, locationUtils, appVersion
  components/
    ui/                   Signal Ink primitives (see CLAUDE.md's table), incl. PressableScale /
                          FadeInItem micro animations
    ErrorBoundary.tsx, PermissionDeniedState.tsx, ShiftVehicleIcon.js
  features/
    dashboard/            DutyHero, GoButton, VehicleCard, OnBoardCard, CustomRouteCard,
                          JourneyPicker, SetUpJourneyCard, StopNameSheet,
                          BackgroundLocationDisclosure, dutyHeroState.ts, journeys.ts,
                          useSocketConnection.ts
    boarding/             useBoardingScan.ts, ScanFeedbackBanner.tsx
    profile/              EnrollmentKeyCard
    communications/       Riders tab, rider profile, messages, absences, broadcasts
  navigation/AppNavigator.js
  screens/                DriverDashboard, QRScanner, BoardingRoster, DriverProfile, Login,
                          ForgotPassword
```

## Screen size

The restructure aimed at ≤250 lines per screen. Today `DriverDashboard.tsx` (~480),
`QRScannerScreen.tsx` (~350) and `DriverProfileScreen.js` (~290) are over that; split further
when you next make a large change to one of them.

## Industry-standard bar
Same as user-app: UI/data separation, one cache/fetch layer, typed contracts, test pyramid,
explicit error UX — **plus** a robust, battery-aware, offline-tolerant location broadcaster
([LOCATION_TRACKING.md](../modules/LOCATION_TRACKING.md)) since that is the driver app's core job.

Per-module detail (files, contracts, tests) lives in [`../modules/`](../README.md#modules); the
app shell (providers, navigation, config) is [APP_SHELL.md](../modules/APP_SHELL.md).
