import { useCallback, useEffect, useRef, useState } from 'react';
import { onConnectionStateChange, startTracking, stopTracking, TrackingAck } from '../services/socket';
import { AppError } from '../lib/errors';

// Backoff for re-announcing a live shift whose re-announce after a reconnect failed.
export const REANNOUNCE_BASE_MS = 2000;
export const REANNOUNCE_MAX_MS = 30_000;

// A refusal a retry can fix: the server was busy, rate-limited the emit, or the
// ack never came back. Anything else (the vehicle was un-assigned, the account
// is not a driver) would only be refused again.
const isRetryableRefusal = (ack: TrackingAck) =>
  !ack.code || ack.code === 'RATE_LIMITED' || ack.code === 'SERVER_ERROR';

type TimerRef = { current: ReturnType<typeof setTimeout> | null };
const clearTimer = (ref: TimerRef) => {
  if (ref.current) clearTimeout(ref.current);
  ref.current = null;
};

// 'pending' — the driver pressed GO with no connection. The shift is treated as
// on-duty locally (GPS buffers, screen stays awake) but the server does not know
// about it yet; it is announced for real on the next reconnect. See §chunk-1 of
// the Offline & Caching Audit.
export type TrackingStatus = 'idle' | 'starting' | 'tracking' | 'pending' | 'error';

export interface UseTrackingSessionResult {
  status: TrackingStatus;
  error?: AppError;
  // True while `status` is 'tracking' but the socket has dropped — coordinates with
  // useLocationBroadcast (019) and the offline buffer (073) to show "reconnecting, buffering".
  isReconnecting: boolean;
  // `direction` is the journey the driver chose (PICKUP or DROP); omitted for a single-route vehicle.
  start: (vehicleId: string, direction?: string) => Promise<void>;
  stop: (vehicleId: string) => Promise<void>;
  // The server refused this shift for good (assignment changed, vehicle taken
  // away): end it locally and say why. Safe to call when already idle.
  endByServer: (message?: string) => void;
}

export const SHIFT_ENDED_MESSAGE = 'Your vehicle assignment changed, so this journey has ended. Check Home for your current vehicle.';

export function useTrackingSession(): UseTrackingSessionResult {
  const [status, setStatus] = useState<TrackingStatus>('idle');
  const [error, setError] = useState<AppError | undefined>(undefined);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const statusRef = useRef<TrackingStatus>('idle');
  const activeVehicleIdRef = useRef<string | null>(null);
  const reassertingRef = useRef(false);
  // Epoch ms of the GO press for a shift started while offline — sent as the
  // real `startedAt` when the pending shift is announced on reconnect.
  const pendingSinceRef = useRef<number | null>(null);
  const reannounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reannounceDelayRef = useRef(REANNOUNCE_BASE_MS);
  // The journey chosen at GO. Every later announcement of this shift (after a reconnect, or an
  // offline start going live) repeats it, so the server never has to guess the direction.
  const directionRef = useRef<string | null>(null);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const endByServer = useCallback((message?: string) => {
    if (statusRef.current !== 'tracking' && statusRef.current !== 'pending') return;
    clearTimer(reannounceTimerRef);
    activeVehicleIdRef.current = null;
    directionRef.current = null;
    pendingSinceRef.current = null;
    setIsReconnecting(false);
    statusRef.current = 'error';
    setStatus('error');
    setError(new AppError('shift-ended', message || SHIFT_ENDED_MESSAGE));
  }, []);

  useEffect(() => {
    // Re-announce a live shift after a reconnect. The backend may have restarted
    // while this screen stayed mounted; its in-memory live registry is then empty
    // even though the driver still sees an active trip, and waiting for the next
    // GPS movement can leave riders on "WAITING" forever.
    const reannounce = (vehicleId: string) => {
      reassertingRef.current = true;
      const announce = directionRef.current
        ? startTracking(vehicleId, undefined, directionRef.current)
        : startTracking(vehicleId);
      void announce.then((ack) => {
        reassertingRef.current = false;
        if (statusRef.current !== 'tracking' || activeVehicleIdRef.current !== vehicleId) return;
        if (ack.success) {
          reannounceDelayRef.current = REANNOUNCE_BASE_MS;
          setIsReconnecting(false);
          setError(undefined);
          return;
        }
        if (!ack.offline && !isRetryableRefusal(ack)) {
          // The server will refuse this shift every time (e.g. the vehicle was
          // given to someone else). End it instead of "Reconnecting…" forever.
          endByServer(ack.error);
          return;
        }
        setIsReconnecting(true);
        setError(new AppError('tracking', ack.error || 'Failed to restore live tracking'));
        // One failed re-announce used to leave "Reconnecting…" up until the
        // socket dropped again, though the connection itself was back. Retry on
        // a backoff while it stays connected; a fresh reconnect starts over.
        if (ack.offline || !isRetryableRefusal(ack)) return;
        const delay = reannounceDelayRef.current;
        reannounceDelayRef.current = Math.min(delay * 2, REANNOUNCE_MAX_MS);
        clearTimer(reannounceTimerRef);
        reannounceTimerRef.current = setTimeout(() => {
          reannounceTimerRef.current = null;
          if (
            statusRef.current === 'tracking' &&
            activeVehicleIdRef.current === vehicleId &&
            !reassertingRef.current
          ) {
            reannounce(vehicleId);
          }
        }, delay);
      });
    };

    const unsubscribe = onConnectionStateChange((state) => {
      const current = statusRef.current;
      if (current !== 'tracking' && current !== 'pending') return;

      if (state.status !== 'connected') {
        clearTimer(reannounceTimerRef);
        // A pending shift is already showing "no signal" — only a live shift
        // needs to flip into the reconnecting sub-state.
        if (current === 'tracking') setIsReconnecting(true);
        return;
      }

      const vehicleId = activeVehicleIdRef.current;
      if (!vehicleId || reassertingRef.current) return;
      reassertingRef.current = true;

      if (current === 'pending') {
        // The driver pressed GO with no signal. Now that the socket is back,
        // announce the shift for real — stamped with the actual press time so
        // the recorded duration is honest — then let locationDispatch replay
        // the fixes buffered in the meantime.
        const startedAtIso =
          pendingSinceRef.current != null
            ? new Date(pendingSinceRef.current).toISOString()
            : undefined;
        const announcePending = directionRef.current
          ? startTracking(vehicleId, startedAtIso, directionRef.current)
          : startTracking(vehicleId, startedAtIso);
        void announcePending.then((ack) => {
          reassertingRef.current = false;
          if (statusRef.current !== 'pending' || activeVehicleIdRef.current !== vehicleId) return;
          if (ack.success) {
            pendingSinceRef.current = null;
            setStatus('tracking');
            setError(undefined);
          } else if (!ack.offline) {
            // The server refused it — most likely the vehicle was un-assigned
            // during the offline window. Drop the shift; useLocationBroadcast
            // then sees `active` go false and clears the local buffer.
            pendingSinceRef.current = null;
            activeVehicleIdRef.current = null;
            setStatus('error');
            setError(new AppError('tracking', ack.error || 'Failed to start live tracking'));
          }
          // ack.offline: the socket dropped again before the emit landed — stay
          // pending; the next reconnect retries.
        });
        return;
      }

      // current === 'tracking' — re-announce a live shift after a drop.
      clearTimer(reannounceTimerRef);
      reannounceDelayRef.current = REANNOUNCE_BASE_MS;
      reannounce(vehicleId);
    });
    return unsubscribe;
  }, []);

  // Stop cleanly on unmount (covers logout / navigating away mid-session).
  // Fire-and-forget: the component is gone, so there's nothing left to
  // update the ack result into.
  useEffect(() => {
    return () => {
      clearTimer(reannounceTimerRef);
      if (activeVehicleIdRef.current) {
        void stopTracking(activeVehicleIdRef.current);
      }
    };
  }, []);

  const start = useCallback(async (vehicleId: string, direction?: string) => {
    setStatus('starting');
    setError(undefined);
    setIsReconnecting(false);
    directionRef.current = direction || null;

    const ack = direction ? await startTracking(vehicleId, undefined, direction) : await startTracking(vehicleId);

    if (ack.success) {
      activeVehicleIdRef.current = vehicleId;
      pendingSinceRef.current = null;
      setStatus('tracking');
    } else if (ack.offline) {
      // No connection yet — don't fail the shift. Hold it as pending: the GPS
      // pipeline starts buffering locally (DriverDashboard turns it on for
      // 'pending' too) and the reconnect handler above announces it to the
      // server, backdated to now, as soon as the socket returns.
      activeVehicleIdRef.current = vehicleId;
      pendingSinceRef.current = Date.now();
      setStatus('pending');
    } else {
      const reason = ack.error || 'Failed to start tracking';
      // No crash-reporting SDK wired up yet — console.error is the floor so a
      // "go on duty" failure is at least visible in device/Metro logs (issue #20).
      console.error(`[useTrackingSession] start('${vehicleId}') refused:`, reason);
      setStatus('error');
      setError(new AppError('tracking', reason));
    }
  }, []);

  const stop = useCallback(async (vehicleId: string) => {
    setError(undefined);
    clearTimer(reannounceTimerRef);

    // A pending shift never reached the server — there is nothing to stop there.
    // Go straight to idle; DriverDashboard then drops `active` and
    // locationDispatch clears the buffered-but-unsent fixes.
    if (statusRef.current === 'pending') {
      activeVehicleIdRef.current = null;
      directionRef.current = null;
      pendingSinceRef.current = null;
      setIsReconnecting(false);
      setStatus('idle');
      return;
    }

    const ack = await stopTracking(vehicleId);

    if (ack.success) {
      activeVehicleIdRef.current = null;
      directionRef.current = null;
      setIsReconnecting(false);
      setStatus('idle');
    } else {
      // Don't show "off duty" as confirmed until the server has actually
      // acknowledged the stop (issue #12) — status stays 'tracking' so the
      // driver knows to retry, and location keeps broadcasting in the
      // meantime rather than going dark on an unconfirmed stop.
      const reason = ack.error || "Failed to confirm you're off duty";
      console.error(`[useTrackingSession] stop('${vehicleId}') unconfirmed:`, reason);
      setError(new AppError('tracking', reason));
    }
  }, []);

  return { status, error, isReconnecting, start, stop, endByServer };
}
