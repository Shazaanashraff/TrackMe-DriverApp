# PROFILE — Driver App

Driver profile (read-only): details, assigned vehicle, enrollment key, app version, log out.

**Status:** `PLANNED (doc)` — the code is shipped; **this document is not yet written**.
Do not read its absence as "no such feature". Read the source below, then fill this file in from
[`../guides/_MODULE_TEMPLATE.md`](../processes/templates/MODULE_TEMPLATE.md) as part of your next change
here — that is the change protocol, not optional extra work.

## Source of truth until this doc exists

`src/screens/DriverProfileScreen.js`, `src/features/profile/EnrollmentKeyCard.tsx`

## Recorded so far

- **App version footer (2026-10-18):** the screen ends with `Pingo Driver v<version> (build <n>)`
  (`testID="app-version"`), built by `src/helpers/appVersion.ts` from `expo-application`
  (`nativeApplicationVersion`, `nativeBuildVersion` = Android versionCode, the number the
  [update check](APP_UPDATES.md) compares). Falls back to `Version unavailable`.

- **Assignment refresh (2026-12-16):** the screen listens for the server's `driver:assignment`
  socket event and reloads the vehicle and the enrollment key, so a manager's change shows
  without signing in again.

- **Enrollment key storage (2026-12-22):** the key is never written to the phone. Its query
  (`qk.myEnrollmentKey()`, prefix `enrollment-key`) is left out of the persisted query cache and
  kept in memory for the signed-in session only. Offline, the card still shows a key loaded
  earlier in the same session; after an app restart while offline it shows the retry state
  until the app reaches the server. Logout clears it. See
  [`../DATA_LAYER.md`](../overview/DATA_LAYER.md#offline-persistence).

## What this doc must cover

Template section order: Purpose · Key files (one job each) · Data flow · Contracts (API/socket/
storage) · **Not visible in the frontend** · Gotchas · Tests · Change protocol.

Pay particular attention to:
- the **backend contract** it depends on — verify real endpoint paths against `backend/src`
  rather than inferring them, and link the matching `backend/docs/modules/*.md`;
- which auth endpoints it shares with sign-in.
