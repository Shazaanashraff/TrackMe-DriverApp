import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { subscribeBackendStatus } from '../../services/backendStatus';
import { AppError, normalizeError, isOfflineError } from '../../lib/errors';
import { qk } from '../../lib/queryKeys';
import api from '../../services/api';

export type BoardingEventType = 'BOARD' | 'ALIGHT';

export type BoardingScanResult = {
  eventId?: string;
  studentId?: string;
  studentName?: string;
  riderCode?: string;
  vehicleId?: string;
  routeId?: string;
  type?: BoardingEventType;
  timestamp?: string;
  tripId?: string;
  source?: string;
  discrepancy?: string;
  plannedAbsence?: { _id: string; revision: number; conversationId: string };
};

export type BoardingScanStatus = 'idle' | 'scanning' | 'success' | 'error' | 'debounced' | 'queued';

type QueuedScan = { qrToken: string; vehicleId: string; timestamp: number };

const QUEUE_KEY = 'boarding_scan_queue';
const COOLDOWN_MS = 3000;
const BASE_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 8000;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const INVALID_QR_MESSAGE = 'This QR code is invalid or expired.';
const QR_NOT_ENABLED_MESSAGE = "QR attendance isn't enabled for this route yet — contact your manager.";
const NOT_ENROLLED_MESSAGE = "This rider isn't enrolled with your shuttle. They can join with your enrollment key.";
const VEHICLE_NOT_FOUND_MESSAGE = "This vehicle isn't assigned to you any more. Check Home for your current vehicle.";
const GENERIC_ERROR_MESSAGE = 'Something went wrong. Please try again.';

function unwrap<T>(response: unknown): T {
  return ((response as { data?: T })?.data ?? response) as T;
}

function isDebounced(response: unknown): boolean {
  return !!response && typeof response === 'object' && (response as { debounced?: boolean }).debounced === true;
}

function friendlyMessageFor(error: AppError): string {
  if (error.status === 401) return INVALID_QR_MESSAGE;
  // The server answers 403 for two different reasons; only one is "QR is off".
  if (error.status === 403) return /not enrolled/i.test(error.message || '') ? NOT_ENROLLED_MESSAGE : QR_NOT_ENABLED_MESSAGE;
  if (error.status === 404) return VEHICLE_NOT_FOUND_MESSAGE;
  return GENERIC_ERROR_MESSAGE;
}

async function readQueue(): Promise<QueuedScan[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeQueue(queue: QueuedScan[]): Promise<void> {
  try {
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // Best-effort; losing the persisted queue just means fewer offline replays.
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AuthenticatedRequest = (fn: (...args: any[]) => Promise<unknown>, ...args: unknown[]) => Promise<unknown>;

export function useBoardingScan(vehicleId: string) {
  const { authenticatedRequest } = useAuth() as { authenticatedRequest: AuthenticatedRequest };
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<BoardingScanStatus>('idle');
  const [lastResult, setLastResult] = useState<BoardingScanResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  const cooldownRef = useRef(false);
  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const replayingRef = useRef(false);
  // Grows on each replay failure, resets on success — spreads out repeated
  // retries during a server hiccup instead of hammering it back-to-back
  // (issue #22). A fresh single scan always fires immediately; only the
  // request *after* a failure waits.
  const backoffRef = useRef(0);

  useEffect(() => {
    readQueue().then((queue) => setPendingCount(queue.length));
  }, []);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
    };
  }, []);

  const startCooldown = useCallback(() => {
    cooldownRef.current = true;
    if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
    cooldownTimerRef.current = setTimeout(() => {
      cooldownRef.current = false;
    }, COOLDOWN_MS);
  }, []);

  const queueScan = useCallback(async (qrToken: string, vehicleId: string) => {
    const queue = await readQueue();
    queue.push({ qrToken, vehicleId, timestamp: Date.now() });
    await writeQueue(queue);
    setPendingCount(queue.length);
  }, []);

  const submitScan = useCallback(
    async (qrToken: string, type?: BoardingEventType) => {
      if (!vehicleId) return;
      if (cooldownRef.current) return;
      startCooldown();

      setStatus('scanning');
      setErrorMessage(null);

      try {
        const res = await authenticatedRequest(api.submitBoardingScan, { qrToken, vehicleId, type });
        const data = unwrap<BoardingScanResult>(res);
        if (isDebounced(res)) {
          setStatus('debounced');
        } else {
          setStatus('success');
          // A new BOARD/ALIGHT changed the on-board roster — refresh the count card + page.
          queryClient.invalidateQueries({ queryKey: qk.boardingRoster(vehicleId) });
        }
        setLastResult(data);
      } catch (err) {
        const normalized = normalizeError(err);
        if (isOfflineError(normalized)) {
          await queueScan(qrToken, vehicleId);
          // Distinct from 'error': the scan is safely saved, not lost — a driver
          // must never see the same red banner for "saved, will send later" as
          // for "this QR code is invalid."
          setStatus('queued');
          setErrorMessage("Saved — will confirm when back online.");
          return;
        }
        setStatus('error');
        setErrorMessage(friendlyMessageFor(normalized));
      }
    },
    [authenticatedRequest, vehicleId, queueScan, startCooldown, queryClient]
  );

  const replayQueuedScans = useCallback(async () => {
    if (replayingRef.current) return;
    replayingRef.current = true;
    try {
      const queue = await readQueue();
      if (queue.length === 0) return;

      const remaining: QueuedScan[] = [];
      for (const item of queue) {
        if (backoffRef.current > 0) {
          await delay(backoffRef.current);
        }

        try {
          const res = await authenticatedRequest(api.submitBoardingScan, {
            qrToken: item.qrToken,
            vehicleId: item.vehicleId,
          });
          const data = unwrap<BoardingScanResult>(res);
          setLastResult(data);
          setStatus(isDebounced(res) ? 'debounced' : 'success');
          backoffRef.current = 0;
        } catch (err) {
          backoffRef.current =
            backoffRef.current === 0 ? BASE_BACKOFF_MS : Math.min(MAX_BACKOFF_MS, backoffRef.current * 2);

          const normalized = normalizeError(err);
          if (isOfflineError(normalized)) {
            // Still offline — keep this (and the rest of the queue) for next time.
            remaining.push(item);
          }
          // Non-offline errors (e.g. now-expired token) are dropped; the server
          // is the source of truth and near-duplicate replays are idempotent.
        }
      }

      await writeQueue(remaining);
      setPendingCount(remaining.length);
    } finally {
      replayingRef.current = false;
    }
  }, [authenticatedRequest]);

  useEffect(() => {
    const unsubscribe = subscribeBackendStatus((online: boolean) => {
      if (online) replayQueuedScans();
    });
    return unsubscribe;
  }, [replayQueuedScans]);

  return { status, lastResult, errorMessage, pendingCount, submitScan, replayQueuedScans };
}
