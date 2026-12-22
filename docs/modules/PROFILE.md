# PROFILE — Pingo Driver App

**Status:** `SHIPPED` — read-only driver profile: details, assigned vehicle, enrollment key,
log out, app version.

---

## 1. Purpose

Shows the driver what their manager has on record (name, phone, email), the vehicle assigned to
them, and the **enrollment key** riders use to join their shuttle, with copy and share. Nothing
here is editable: managers maintain driver details and rotate the key in WebAdmin. The hard
constraint: the enrollment key is a credential, so it is masked by default and never written to
the phone.

## 2. Key files (one job each)

| File | Responsibility |
|---|---|
| `src/screens/DriverProfileScreen.js` | Identity block, "Personal details" card, `VehicleCard`, `EnrollmentKeyCard`, Log out (`ConfirmSheet`), version footer; refetches vehicle + key on `driver:assignment`. |
| `src/features/profile/EnrollmentKeyCard.tsx` | Masked key ("Tap to reveal", re-hides after a timeout), Copy (`expo-clipboard`), Share (`Share.share` with `buildShareMessage`), retry state. |
| `src/hooks/auth/index.ts` | `useMeQuery` (live details), `useMyEnrollmentKeyQuery` (memory-only), `useLogout`. |
| `src/hooks/vehicle/index.ts` | `useMyVehicleQuery`. |
| `src/features/dashboard/VehicleCard.tsx` | Shared with Home. |
| `src/helpers/appVersion.ts` | `Pingo Driver v<version> (build <n>)` from `expo-application`; `Version unavailable` fallback. |

## 3. Data flow

```
DriverProfileScreen
  useMeQuery ─ GET /api/auth/me (qk.me, refetch on mount + focus) — server copy wins over the stored sign-in copy
  useMyEnrollmentKeyQuery ─ GET /api/driver/enrollment-key (qk.myEnrollmentKey, gcTime Infinity, not persisted)
  useMyVehicleQuery ─ GET /api/vehicle/my-vehicle
  socket 'driver:assignment' → refetch vehicle + key
  Log out → ConfirmSheet → useLogout → AuthContext.logout (see AUTH.md)
```

## 4. Contracts (API / socket / storage)

| Kind | Name | Shape / notes |
|---|---|---|
| REST | `GET /api/auth/me` | Bearer. `{ name, email, phoneNumber, driverCode?, role }`. Shared with [AUTH.md](AUTH.md). |
| REST | `GET /api/driver/enrollment-key` | Bearer. The driver's current key. A manager can rotate it, which voids the old one. |
| REST | `GET /api/vehicle/my-vehicle` | See [DASHBOARD.md](DASHBOARD.md). |
| Socket | `driver:assignment` (in) | Refetch vehicle and key. |
| Storage | none for the key | `enrollment-key` prefix is left out of `PERSIST_PREFIXES`; the persist filter also refuses any key containing it. See [DATA_LAYER.md](../overview/DATA_LAYER.md#offline-persistence). |

## 5. Not visible in the frontend

- Offline, the card still shows a key loaded earlier in the same session; after a restart while
  offline it shows the retry state until the app reaches the server. Logout clears it.
- The version footer's build number is the Android `versionCode` that the
  [update check](APP_UPDATES.md) compares.
- There is no edit profile, change password or vehicle edit for drivers.

## 6. Known gotchas / regressions

- Never move the key query under a persisted prefix (`me` *is* persisted); `queryClient.test.tsx`
  pins this.
- The phone row reads `phoneNumber` (an old `phone` field never existed on the server).
- A manager clearing the email must make the row disappear, not show the stale stored copy.

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| Unit | `src/screens/__tests__/DriverProfileScreen.test.js` | details merge (server wins), no-vehicle state, logout confirm, version footer |
| Unit | `src/features/profile/__tests__/EnrollmentKeyCard.test.tsx` | mask, reveal + re-hide, copy, share message, retry |
| Unit | `src/hooks/auth/__tests__/auth.test.ts` | `/me` and key queries refetch on mount; key kept in memory |
| Unit | `src/app/__tests__/queryClient.test.tsx` | key never dehydrated to AsyncStorage |

Rows: "Auth" and "Profile / Login" in [`TESTING_GUIDE.md`](../testing/TESTING_GUIDE.md).

## 8. Change protocol

1. Run the tests above green first.
2. Keep the screen read-only; anything editable belongs to WebAdmin.
3. Add tests for every changed behaviour; re-run `lint`, `typecheck`, `test`.
4. Update this doc, the `TESTING_GUIDE.md` rows and [`CHANGES.md`](../CHANGES.md).
