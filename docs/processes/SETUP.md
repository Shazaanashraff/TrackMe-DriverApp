# Setup — Pingo Driver App

How to get the driver app running on your machine and pointed at a backend.

## Prerequisites

- Node.js 20 (what CI uses) and npm.
- The Expo toolchain comes from `npx expo` (no global install needed).
- An Android emulator or a phone. Background location, push and the camera need a **development
  build** on a real device; Expo Go cannot test them fully.
- A running Track Me backend (local: the
  [TrackMe-backend](https://github.com/Shazaanashraff/TrackMe-backend) repo on port 5000, or the
  deployed one).
- Optional: [Maestro](https://maestro.mobile.dev) for E2E flows (see
  [`../testing/README.md`](../testing/README.md)).

## First run

```bash
npm install
cp .env.example .env          # then edit it (see below)
git config core.hooksPath .githooks   # once per clone: enables the pre-push docs check
npx expo start                # or: npm start
```

## Environment variables

All are read at build time (`EXPO_PUBLIC_*`). `.env.example` is the commented source of truth.

| Variable | When | What it does |
|---|---|---|
| `EXPO_PUBLIC_API_HOST` | local dev | Host for `http://<host>:5000`. Unset → Expo's dev-server host (LAN) → `localhost`. |
| `EXPO_PUBLIC_API_URL` | **production / EAS builds** | Full backend URL; wins over the host. Set in `eas.json` profiles. Without it a store build talks to `localhost`. |
| `EXPO_PUBLIC_SOCKET_URL` | rarely | Socket URL when it differs from the API URL. |
| `EXPO_PUBLIC_APK_UPDATER` | direct-APK build only | `1` turns on the in-app update banner ([APP_UPDATES](../modules/APP_UPDATES.md)). Never for the Play build. |
| `EXPO_PUBLIC_EAS_PROJECT_ID` | push | EAS project id, copied into `expo.extra.eas.projectId` by `app.config.js`. |
| `GOOGLE_SERVICES_FILE` | Android push builds | Path to `google-services.json` (see [COMMUNICATIONS](../modules/COMMUNICATIONS.md)). |

How the app resolves these: [`src/config.js`](../../src/config.js), described in
[APP_SHELL](../modules/APP_SHELL.md).

## Signing in

Driver accounts are created by a manager in the web admin (Manager › Drivers). Sign in with the
Driver ID from that slip (or the email on older accounts). There is no sign-up in this app.

## Everyday commands

```bash
npm start            # expo dev server
npm test             # jest (unit + integration)
npm run typecheck    # tsc --noEmit
npm run lint         # eslint .
npm run test:e2e     # maestro flows in .maestro/ (needs a device)
```

Next: [ADDING_A_FEATURE.md](ADDING_A_FEATURE.md) · [BRANCHING_AND_PRS.md](BRANCHING_AND_PRS.md) ·
[RELEASING.md](RELEASING.md).
