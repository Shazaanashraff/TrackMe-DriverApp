# Maestro E2E Tests

Maestro is a mobile UI testing framework. It is a CLI tool and is **not** an npm dependency.

## Installation

**macOS / Linux:**
```bash
curl -Ls "https://get.maestro.mobile.dev" | bash
```

**Windows:** Use WSL (run the curl command above inside WSL) or see the official docs at
https://maestro.mobile.dev/getting-started/installing-maestro for the Windows installer.

After installing, verify with:
```bash
maestro --version
```

## Running tests

### Set the App ID

`MAESTRO_APP_ID` is the bundle identifier for your build:
- **Android:** `com.pingo.driverapp` (`app.json` → `expo.android.package`)
- **iOS:** no `bundleIdentifier` is set in `app.json` yet
- Expo Go dev builds use `host.exp.exponent`

Export it:

```bash
export MAESTRO_APP_ID=<your bundle id>
```

### Start the app on a running emulator/simulator, then:

```bash
# Run all flows
npm run test:e2e

# Dry-run (parse-only, no device required)
npm run test:e2e:dry
```

## Flow files

| File | Description |
|------|-------------|
| `smoke.yaml` | Launches the app and asserts the Login screen's "Pingo" title is visible |
| `qr-scan.yaml` | Signs in and opens the QR scanner from Home ("Scan rider QR") |
| `on-board-roster.yaml` | Signs in, taps the Home "On board" card and asserts the "On board today" roster page |

`qr-scan` and `on-board-roster` need `DRIVER_TEST_EMAIL` (a driver ID or email) and
`DRIVER_TEST_PASSWORD` for a driver whose route has QR boarding switched on.

## Adding new flows

Create `.yaml` files in this directory. Each flow:
1. Starts with `appId: ${MAESTRO_APP_ID}`
2. Followed by `---`
3. Then a list of Maestro commands

See the Maestro docs at https://maestro.mobile.dev/api-reference for available commands.
