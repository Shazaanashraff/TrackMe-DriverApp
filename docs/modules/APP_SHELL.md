# APP_SHELL — Pingo Driver App

**Status:** `SHIPPED` — app entry, providers, fonts/splash, navigation, crash boundary and
environment config.

---

## 1. Purpose

Everything that wraps the screens: the provider stack in `App.js`, the root stack and bottom
tabs, the app-wide error boundary, and how the app finds the backend. The hard constraint:
`App.js` imports `src/services/backgroundLocation.ts` at module scope so the OS can launch the
background location task headless — never move that import into a screen.

## 2. Key files (one job each)

| File | Responsibility |
|---|---|
| `App.js` | Registers the background task (module-scope import), holds the splash until Inter 400/500 load, provider order: `SafeAreaProvider` → `PersistQueryClientProvider` → `AuthProvider` → `NetworkStatusProvider` → `ErrorBoundary` → `NavigationContainer` → `CommunicationProvider` → `AppNavigator`; mounts `UpdateAvailableBanner` only when `EXPO_PUBLIC_APK_UPDATER === '1'`. |
| `src/navigation/AppNavigator.js` | Root native stack. Signed out: `Login`, `ForgotPassword`. Signed in: `MainTabs` + pushed `QRScanner`, `BoardingRoster`, `RiderProfile`. `MainTabs`: `Dashboard` ("Home"), `Riders`, `DriverProfile` ("Profile"). |
| `src/components/ErrorBoundary.tsx` | Crash fallback with Reload. |
| `src/config.js` | `API_URL` / `SOCKET_URL`: `EXPO_PUBLIC_API_URL` (full URL, production) → `EXPO_PUBLIC_API_HOST` → Expo debugger host → `localhost`, port 5000; `EXPO_PUBLIC_SOCKET_URL` overrides the socket only. |
| `src/app/queryClient.ts` | Query client + AsyncStorage persister (see [DATA_LAYER.md](../overview/DATA_LAYER.md)). |
| `src/theme/`, `src/components/ui/` | Signal Ink tokens and primitives — see [design/STYLEGUIDE.md](../design/STYLEGUIDE.md) and the UI table in `CLAUDE.md`. |
| `app.config.js`, `app.json`, `eas.json` | Expo config and build profiles — see [RELEASING.md](../processes/RELEASING.md). |

## 3. Data flow

```
App.js ─ import './src/services/backgroundLocation' (TaskManager.defineTask at module scope)
  └ providers … → AppNavigator
       token ? MainTabs(+ pushed screens) : Login / ForgotPassword
```

Tab screen names stay `Dashboard` / `DriverProfile` so existing `navigation.navigate('…')`
calls keep working; pushed screens sit on the root stack above the tabs, so navigating to them
from a tab bubbles up.

## 4. Contracts (API / socket / storage)

| Kind | Name | Shape / notes |
|---|---|---|
| Env | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_API_HOST`, `EXPO_PUBLIC_SOCKET_URL` | Backend address (see `.env.example`). |
| Env | `EXPO_PUBLIC_APK_UPDATER` | `1` only in the direct-APK build; see [APP_UPDATES.md](APP_UPDATES.md). |
| Env | `EXPO_PUBLIC_EAS_PROJECT_ID`, `GOOGLE_SERVICES_FILE` | Push setup; see [COMMUNICATIONS.md](COMMUNICATIONS.md). |

## 5. Not visible in the frontend

- The build is edge-to-edge, so every screen takes insets from `react-native-safe-area-context`
  (never `SafeAreaView` from `react-native`).
- Offline does not change the navigator: there is no offline screen.

## 6. Known gotchas / regressions

- A production build with no `EXPO_PUBLIC_API_URL` resolves to `localhost` on the phone.
- Import icons and fonts one piece at a time (`@expo/vector-icons/Ionicons`,
  `@expo-google-fonts/inter/<weight>`); see [OPTIMISATION.md](../overview/OPTIMISATION.md).

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| Unit | `src/navigation/__tests__/AppNavigator.test.js` | Home/Riders/Profile tabs, no Earnings or Trips tab, pushed screens |
| Unit | `src/components/__tests__/ErrorBoundary.test.tsx` | fallback and Reload |
| Unit | `src/__tests__/config.test.js` | API/socket URL resolution order |
| Unit | `src/__tests__/appConfig.test.js`, `src/__tests__/smallImports.test.js`, `src/screens/__tests__/safeAreaImports.test.js` | release config, small imports, safe-area imports |
| E2E | `.maestro/smoke.yaml` | the app launches to Login |

## 8. Change protocol

1. Run the tests above green first.
2. Keep the background-task import at module scope in `App.js`.
3. A new screen registers in `AppNavigator` and gets a test in `AppNavigator.test.js`.
4. Update this doc, the `TESTING_GUIDE.md` rows and [`CHANGES.md`](../CHANGES.md).
