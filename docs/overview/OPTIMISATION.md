# Driver App — Optimisation Guide

> Perf + reliability targets, weighted toward the driver's reality: a phone on a mount,
> screen on for hours, GPS streaming, often patchy mobile data. Battery and offline tolerance
> matter more here than raw fps. Items marked **(done)** are in the code today.

## Targets
- GPS broadcast continues reliably for a full shift without draining the battery.
- No dropped location data across brief network blips (buffer + replay).
- Lists (riders, boarding roster) scroll smoothly.
- Cold start < 3s; tracking starts within ~2s of tapping start.

## 1. Location batching & battery (the big one — TODO 071) — partly done
- (done) `Accuracy.High` (not `BestForNavigation`) in both the foreground watcher and the
  background task. No high-accuracy toggle yet.
- (done) **Min-distance / min-time gate**: `locationDispatch` drops a fix closer than 3 m and
  sooner than 2.5 s after the last one (`shouldEmit`), and re-sends the last fix every 30 s while
  parked so the backend's 90 s stale sweep never ends a live shift.
- Not done: an adaptive interval (faster when moving, slower when stationary) and batching several
  fixes into one emit (the backend takes one fix per `driver:location`).
- (done) **Stop the watcher the instant tracking stops** — a leaked watcher is the #1 drain.
- (done) `expo-keep-awake` only while on duty in the foreground (released when background
  tracking takes over).

## 2. Background tracking (TODO 072) — (done)
- Implemented in `services/backgroundLocation.ts` + `hooks/useBackgroundTracking.ts`: `expo-location`
  `startLocationUpdatesAsync` + TaskManager + Android foreground-service notification +
  iOS `UIBackgroundModes: location`. Permission-sensitive + store-compliance notes required.

## 3. Offline GPS buffer (TODO 073) — (done)
- `services/locationDispatch.ts`: a buffer of the last `MAX_BUFFER_SIZE` (50) fixes, persisted to
  AsyncStorage, replayed in order on reconnect. See [LOCATION_TRACKING.md](../modules/LOCATION_TRACKING.md).

## 4. Lists (TODO 070, retired)
- The rider directory and the boarding roster use `FlatList`. Still worth applying where a list grows:
  `FlatList` with `keyExtractor`, `getItemLayout`, `windowSize`, `removeClippedSubviews`,
  `maxToRenderPerBatch`; memoized rows + stable callbacks; pull-to-refresh → `refetch`.

## 5. Re-render hygiene
- Split context so token refresh doesn't re-render the dashboard mid-tracking.
- Keep the tracking status in a dedicated hook; don't re-render the whole screen on each fix.
- TanStack Query `select` to subscribe to slices.

## 6. Bundle & startup
- Verify **Hermes** (SDK 54 default). Lazy-load heavy screens. Defer
  post-navigation work with `InteractionManager.runAfterInteractions`. Audit fonts/deps on the
  critical path (Inter regular + medium load at splash — keep it lean).
- **Import icons and fonts one piece at a time.** `import { Ionicons } from '@expo/vector-icons'`
  packs all 19 icon fonts (~4 MB) plus ~1.6 MB of glyph maps; use
  `import Ionicons from '@expo/vector-icons/Ionicons'`. Likewise `@expo-google-fonts/inter` packs
  all 18 Inter files (~6 MB); import each weight from `@expo-google-fonts/inter/<weight>` and
  `useFonts` from `expo-font`. Guarded by `src/__tests__/smallImports.test.js`. (Dec 2026: these
  two changes took `expo export --platform android` from 14.1 MB to 4.5 MB.)

## 7. Network
- Caching per [DATA_LAYER.md](DATA_LAYER.md) (me, vehicle, routes, boarding, communications persisted).

## Verification
Completion tests assert the technique is present (adaptive interval, min-distance skip, buffer
replay, getItemLayout, lazy import) since battery/fps aren't unit-testable; record before/after
battery + a manual shift-length test in the PR.
