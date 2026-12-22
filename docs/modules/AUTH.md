# AUTH — Pingo Driver App

**Status:** `SHIPPED` — Driver ID (or email) sign-in, token refresh, driver-only gate, sign-out.

---

## 1. Purpose

Signs a driver in with the **Driver ID** their manager issued (older accounts can still type an
email), keeps the session alive across the 15-minute access-token lifetime, and signs out
cleanly. Only accounts with role `driver` may use the app. Drivers never register and never
reset their own password in the app: managers create accounts and reset passwords in WebAdmin
(Manager › Drivers).

## 2. Key files (one job each)

| File | Responsibility |
|---|---|
| `src/screens/LoginScreen.tsx` | Driver ID + password form, client validation (ID required, password ≥ 6), server error via `ErrorState`, "Forgot password?" link, `OfflineActionNote` while offline. |
| `src/screens/ForgotPasswordScreen.tsx` | Info screen only: "Your transport manager can reset it for you". Sends no request. |
| `src/hooks/auth/index.ts` | `useLogin` (calls `api.login`, **enforces the driver role gate**, saves the account), `useLogout` (clears the query cache), `useMeQuery`, `useMyEnrollmentKeyQuery` (used by Profile). |
| `src/context/AuthContext.js` | The one source of auth state: loads/saves `token`, `refreshToken`, `user`; `authenticatedRequest` (401 → one shared refresh → retry); hands the refresher to the socket (`setSocketTokenRefresher`); `logout`. |
| `src/hooks/useAuthedRequest.ts` | Stable wrapper that routes a hook's API call through `authenticatedRequest`, so queries and uploads survive a token expiry. |
| `src/services/api/auth.ts` | `login`, `getMe`, `getMyEnrollmentKey`, `refreshToken`, `logout`. |
| `src/navigation/AppNavigator.js` | Shows `Login` / `ForgotPassword` while signed out, `MainTabs` once `token` is set. |
| Backend | [`TrackMe-backend AUTH.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/AUTH.md) |

## 3. Data flow

```
LoginScreen → useLogin → api.login → POST /api/auth/login
   role !== 'driver' → AppError(http 403, NOT_A_DRIVER), nothing saved
   else → AuthContext.login(user, accessToken, refreshToken) → AsyncStorage → AppNavigator shows MainTabs

any hook → useAuthedRequest → AuthContext.authenticatedRequest(apiFn)
   401 → refreshAccessToken() (one in-flight refresh shared with the socket) → retry once

Profile "Log out" → useLogout → AuthContext.logout
   → DELETE /api/notifications/device-token (best effort) → clear storage → disconnectSocket
   → queryClient.clear() → POST /api/auth/logout (best effort)
```

## 4. Contracts (API / socket / storage)

| Kind | Name | Shape / notes |
|---|---|---|
| REST | `POST /api/auth/login` | `{ identifier, password }` → `{ user: { _id, name, email, driverCode?, phoneNumber?, role }, accessToken, refreshToken }`. `identifier` is a Driver ID or an email. |
| REST | `POST /api/auth/refresh-token` | `{ refreshToken }` → new `{ user, accessToken, refreshToken }`. The server **rotates** the refresh token on every use. |
| REST | `POST /api/auth/logout` | Bearer. Best effort after the local sign-out. |
| REST | `GET /api/auth/me` | Bearer. The live account (a manager edits name/phone/email elsewhere). |
| REST | `DELETE /api/notifications/device-token` | `{ token }`, sent on logout when a push token was registered. |
| Socket | handshake `auth.token` | An expired-token refusal calls the registered refresher — see [LOCATION_TRACKING.md](LOCATION_TRACKING.md). |
| Storage | AsyncStorage `token`, `refreshToken`, `user` | Plain AsyncStorage (no SecureStore in this app); on web, `window.localStorage` too. Cleared on logout with `communication-push-token`. |

## 5. Not visible in the frontend

- The role gate lives in `useLogin`, not in the screen: a non-driver's tokens are never saved.
- A refresh that fails for lack of network (`offline` / `timeout`) keeps the driver signed in; a
  server rejection signs them out.
- A headless background launch has no `AuthProvider`, so it reconnects the socket with the stored
  token only (no refresh).
- Server-side rate limits on login apply per address.

## 6. Known gotchas / regressions

- Never start a second refresh in parallel: the rotated refresh token makes the second one fail
  and signs the driver out. `refreshInFlightRef` in `AuthContext` prevents it.
- Hooks must call the API through `useAuthedRequest`, not with the raw `token`; reading the raw
  token once dropped recorded rides and hid the On board card after 15 minutes.
- `AuthContext` still has one ungated `console.log` at init (no token in it).
- The error copy for wrong credentials is fixed by `lib/errors.ts` (`INVALID_CREDENTIALS`).

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| Unit | `src/hooks/auth/__tests__/auth.test.ts` | login payload, role gate, saved fields, `/me` revalidation, enrollment-key query |
| Unit | `src/context/__tests__/AuthContext.test.js` | load/save/logout, 401 refresh, one shared refresh, offline refresh keeps session |
| Unit | `src/hooks/__tests__/useAuthedRequest.test.ts` | calls go through `authenticatedRequest` with a stable function |
| Unit | `src/screens/__tests__/LoginScreen.test.tsx`, `ForgotPasswordScreen.test.tsx` | form validation, sign-in by ID or email, forgot-password copy |
| Unit | `src/services/api/__tests__/api.test.ts` | auth endpoint URLs/bodies, removed functions stay removed |
| Integration | `__integration__/auth.int.test.tsx` | refresh body, expired refresh → logout |
| Integration | `__integration__/login-rolegate-flow.int.test.tsx` | non-driver rejected, driver reaches the dashboard |
| E2E | `.maestro/smoke.yaml` | Login screen renders ("Pingo") |

See [`ADDING_A_TEST.md`](../testing/ADDING_A_TEST.md) and the "Auth" rows in
[`TESTING_GUIDE.md`](../testing/TESTING_GUIDE.md).

## 8. Change protocol

1. Run the tests above green first.
2. Keep the role gate in `useLogin` and all token handling in `AuthContext`.
3. Add tests for every changed behaviour, including the refusal paths.
4. Re-run `npm run lint`, `npm run typecheck`, `npm test`.
5. Update this doc, the `TESTING_GUIDE.md` rows and [`CHANGES.md`](../CHANGES.md). A change to a
   login or refresh payload also updates the backend AUTH doc.
