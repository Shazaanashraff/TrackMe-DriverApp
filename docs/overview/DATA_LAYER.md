# Driver App — Central Data Layer (TanStack Query)

> How REST data is fetched, cached and kept offline. Goal: no duplicate fetch logic, one cache,
> predictable states. **Location/socket broadcasting is separate** (see
> [LOCATION_TRACKING.md](../modules/LOCATION_TRACKING.md)).

## Three layers (never skip one)
```
1. Transport    services/api/transport.ts   requestJson(url, opts) → parsed JSON or throws AppError
2. Endpoint fns services/api/<domain>.ts     login(), getMyVehicle(token), getBoardingRoster(token, …)
3. Feature hooks hooks/<domain>/index.ts      useMyVehicleQuery(), useRouteDetailsQuery(), …
```
UI calls only layer 3. (Exception: `features/communications/` has its own small transport on
top of `requestJson` — see [modules/COMMUNICATIONS.md](../modules/COMMUNICATIONS.md).)

## 1. Transport (`services/api/transport.ts`)
- Single `fetch` wrapper; `AbortController` timeout (15 s) → `timeout` AppError.
- Response size guard (5 MB) and a **single body read**.
- Failures normalized to `AppError`: network → `offline`, non-2xx → `http` (carries `status` and
  the server's `code`/`message`/`fields`), bad JSON → `parse`.
- Calls `markBackendOnline()` / `markBackendOffline()` in `services/backendStatus.js`.

## 2. Endpoint fns (`services/api/<domain>.ts`)
Pure async fns grouped by domain; `authHeaders(token)` builds the bearer header.
`services/api/index.ts` re-exports them as one `api` object (`services/api.js` re-exports that).
- **auth**: `login`, `getMe`, `getMyEnrollmentKey`, `refreshToken`, `logout`.
- **vehicle**: `getMyVehicle`.
- **routes**: `getRouteById`.
- **customRoutes**: `getCurrentCustomRoute`, `submitCustomRouteRun`, `discardCustomRouteRun`,
  `createCustomRouteLeg`.
- **boarding**: `submitBoardingScan`, `getBoardingRoster`.
- **appReleases** (public): `getLatestAppRelease`.

`src/services/api/__tests__/api.test.ts` pins this surface, including the removed functions.

## 3. Feature hooks (`hooks/<domain>/`)

### Query keys (`lib/queryKeys.ts`)
```ts
export const qk = {
  me: () => ['me'],
  myEnrollmentKey: () => ['enrollment-key', 'mine'], // not persisted (credential)
  myVehicle: () => ['vehicle', 'mine'],
  route: (routeId) => ['routes', 'detail', routeId],
  customRoute: () => ['custom-route', 'current'],
  boardingRoster: (vehicleId) => ['boarding', 'roster', vehicleId],
};
```
Communications queries use `['communications', accountId, path]` directly.

### Queries / mutations
- `useMeQuery`, `useMyEnrollmentKeyQuery`, `useLogin` (driver-gated), `useLogout` (`hooks/auth`).
- `useMyVehicleQuery` (`hooks/vehicle`), `useRouteDetailsQuery` (`hooks/route`).
- `useCustomRouteQuery`, `useCreateJourney`, `useRouteRecorder` (`hooks/customRoute`).
- `useBoardingRosterQuery` (`hooks/boarding`); scans go through `features/boarding/useBoardingScan`.
- Hooks call api fns through `useAuthedRequest()` (`hooks/useAuthedRequest.ts`), which goes through
  `AuthContext.authenticatedRequest`: a 401 refreshes the token once and retries. Never pass the raw
  `token` from `useAuth()` straight into a long-lived query or upload.

## Caching policy (as coded)
| Data | staleTime | Revalidate | Notes |
|---|---|---|---|
| me, enrollment key | default (30 s) | on mount + focus | manager edits/rotates them on another device; the key is memory-only, `gcTime: Infinity` |
| myVehicle | 5 min | on mount + focus | carries privacy status and assignment |
| route detail | 5 min | — | `qrEnabled` switch; manager changes arrive within 5 min |
| custom route | default | after upload/discard | not polled |
| boarding roster | 30 s | after a scan | |
| communications | 0 | on focus while online | |

## Offline persistence
`@tanstack/react-query-persist-client` + AsyncStorage persister (key
`trackme-driver-query-cache`, 24 h max age). Only queries whose first key part is in
`PERSIST_PREFIXES` in `app/queryClient.ts` are saved (today: `me`, `vehicle`, `routes`,
`boarding`, `communications`). `networkMode: 'offlineFirst'` for queries and mutations.
On logout, `queryClient.clear()`.

**The enrollment key is never persisted.** It is a credential, so `qk.myEnrollmentKey()` uses
its own `enrollment-key` prefix, which is not in `PERSIST_PREFIXES` (it used to sit under `me`,
which *is* persisted, so it was written to AsyncStorage until 2026-12-22). It stays in memory for
the whole signed-in session (`gcTime: Infinity`), so once loaded it can still be shown offline,
but after an app restart it is unavailable until the app reaches the server again. As a backstop the
persist filter refuses any key containing `enrollment-key` (this also drops the copy older
builds saved). Never put the key under a persisted prefix; `app/__tests__/queryClient.test.tsx`
pins this.

## QueryClient defaults (`app/queryClient.ts`)
`retry` skips offline errors and caps at 2; `staleTime` 30 s; `networkMode: 'offlineFirst'`;
`refetchOnWindowFocus: false` (hooks opt in where they need it).

## Relationship to location broadcasting
The GPS broadcast path (`driver:location`) is **not** a Query — it is a socket emit handled by
`useLocationBroadcast` → `services/locationDispatch` ([LOCATION_TRACKING.md](../modules/LOCATION_TRACKING.md)). The tracking session
state lives in `useTrackingSession`. The dashboard composes both.
