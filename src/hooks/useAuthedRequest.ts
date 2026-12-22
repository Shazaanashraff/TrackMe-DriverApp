import { useCallback, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';

type ApiMethod<A extends unknown[], R> = (token: string, ...args: A) => Promise<R>;
type AuthCtx = {
  token: string | null;
  authenticatedRequest?: (fn: (token: string, ...args: unknown[]) => Promise<unknown>, ...args: unknown[]) => Promise<unknown>;
};

/**
 * A stable function that calls an API method with the current access token and,
 * when the server answers 401, refreshes the token once and tries again.
 *
 * Access tokens last 15 minutes. Queries and uploads that read the raw `token`
 * failed for good after that: a recorded ride was dropped, the on-board card
 * vanished and the "Scan rider QR" row disappeared.
 */
export function useAuthedRequest() {
  const auth = useAuth() as AuthCtx;
  const ref = useRef(auth);
  useEffect(() => {
    ref.current = auth;
  });
  return useCallback(<A extends unknown[], R>(fn: ApiMethod<A, R>, ...args: A): Promise<R> => {
    const { authenticatedRequest, token } = ref.current;
    if (typeof authenticatedRequest === 'function') {
      return authenticatedRequest(fn as never, ...args) as Promise<R>;
    }
    return fn(token as string, ...args);
  }, []);
}
