import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import * as Location from 'expo-location';
import {
  dispatchFix,
  getBufferedCount,
  getLostConnection,
  resetDispatch,
  setTrackingTarget,
  startReplayOnReconnect,
  stopReplayOnReconnect,
  subscribeToBufferCount,
  subscribeToFixes,
  subscribeToLostConnection,
} from '../services/locationDispatch';
import { LocationFix, usableHeading, usableSpeed } from '../helpers/locationUtils';

export type LocationPermissionStatus = 'granted' | 'denied' | 'undetermined';

// expo-location's web build can throw on subscription.remove()
// ("LocationEventEmitter.removeSubscription is not a function") depending on the
// Expo/RN version. Removing the watcher must never crash the app (e.g. on End
// Journey), so swallow that teardown error.
export function safeRemove(subscription: { remove: () => void } | null): void {
  try {
    subscription?.remove();
  } catch {
    /* expo-location web teardown incompatibility — safe to ignore */
  }
}

export interface UseLocationBroadcastOptions {
  active: boolean;
  vehicleId: string;
  routeId: string;
  // When the OS-managed background task is delivering fixes, the foreground
  // watcher is redundant — both feed the same dispatcher.
  backgroundActive?: boolean;
}

export interface UseLocationBroadcastResult {
  permission: LocationPermissionStatus;
  bufferedCount: number;
  lastFix: LocationFix | null;
  // True once the server has rejected REJECTION_STREAK_THRESHOLD updates in a row —
  // a signal distinct from bufferedCount/offline, since these rejections happen while
  // the socket believes it's connected (issue #30).
  lostConnection: boolean;
}

export function useLocationBroadcast({
  active,
  vehicleId,
  routeId,
  backgroundActive = false,
}: UseLocationBroadcastOptions): UseLocationBroadcastResult {
  const [permission, setPermission] = useState<LocationPermissionStatus>('undetermined');
  const [bufferedCount, setBufferedCount] = useState(getBufferedCount());
  const [lastFix, setLastFix] = useState<LocationFix | null>(null);
  const [lostConnection, setLostConnection] = useState(getLostConnection());

  const subscriptionRef = useRef<{ remove: () => void } | null>(null);

  useEffect(() => {
    const unsubscribeFixes = subscribeToFixes(setLastFix);
    const unsubscribeBuffer = subscribeToBufferCount(setBufferedCount);
    // The rejection streak is counted in locationDispatch, not here: the
    // background task emits through the same pipeline with no React tree
    // mounted, so a warning owned by this hook would miss every NACK a
    // backgrounded shift collects.
    const unsubscribeLost = subscribeToLostConnection(setLostConnection);
    return () => {
      unsubscribeFixes();
      unsubscribeBuffer();
      unsubscribeLost();
    };
  }, []);

  useEffect(() => {
    if (!active) return undefined;
    void setTrackingTarget({ vehicleId, routeId });
    startReplayOnReconnect();
    return () => {
      stopReplayOnReconnect();
    };
  }, [active, vehicleId, routeId]);

  const handleFix = useCallback((fix: LocationFix) => {
    dispatchFix(fix);
  }, []);

  const beginWatching = useCallback(() => {
    return Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        timeInterval: 3000,
        distanceInterval: 3,
      },
      (location: {
        timestamp?: number;
        coords: {
          latitude: number;
          longitude: number;
          accuracy?: number | null;
          heading?: number | null;
          speed?: number | null;
        };
      }) => {
        handleFix({
          lat: location.coords.latitude,
          lng: location.coords.longitude,
          // When the fix was taken, not when JS got round to it, so a late
          // delivery can't make an older position look newer.
          timestamp: typeof location.timestamp === 'number' && Number.isFinite(location.timestamp)
            ? location.timestamp
            : Date.now(),
          accuracy: location.coords.accuracy,
          heading: usableHeading(location.coords),
          speed: usableSpeed(location.coords),
        });
      }
    );
  }, [handleFix]);

  useEffect(() => {
    let cancelled = false;

    async function start() {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      setPermission(status === 'granted' ? 'granted' : 'denied');
      if (status !== 'granted') return;
      if (backgroundActive) return;

      const subscription = await beginWatching();
      if (cancelled) {
        safeRemove(subscription);
        return;
      }
      subscriptionRef.current = subscription;
    }

    if (active) {
      start();
    } else {
      void resetDispatch();
    }

    return () => {
      cancelled = true;
      if (subscriptionRef.current) {
        safeRemove(subscriptionRef.current);
        subscriptionRef.current = null;
      }
      setLastFix(null);
      // resetDispatch() clears the streak itself on the !active branch above;
      // this covers unmount, where nothing else runs.
      setLostConnection(false);
    };
  }, [active, beginWatching, backgroundActive]);

  // Permission can change in either direction while a driver is on duty: granted
  // later via the OS Settings app after an earlier denial (issue #26), or revoked
  // mid-shift (issue #14) — neither was picked up without an app restart, since
  // permission was only ever checked once at mount. Re-checks (without prompting)
  // whenever the app returns to the foreground while tracking is meant to be
  // active: starts the watcher if now granted and not already watching, and stops
  // it (surfacing the denied state to DutyHero's live-status UI) if now denied.
  useEffect(() => {
    let cancelled = false;

    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState !== 'active' || !active) return;

      (async () => {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (cancelled) return;

        if (status !== 'granted') {
          setPermission('denied');
          if (subscriptionRef.current) {
            safeRemove(subscriptionRef.current);
            subscriptionRef.current = null;
          }
          return;
        }

        setPermission('granted');
        if (backgroundActive || subscriptionRef.current) return;

        const watcher = await beginWatching();
        if (cancelled || subscriptionRef.current) {
          safeRemove(watcher);
          return;
        }
        subscriptionRef.current = watcher;
      })();
    });

    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [active, beginWatching, backgroundActive]);

  return { permission, bufferedCount, lastFix, lostConnection };
}
