import { renderHook } from '@testing-library/react-native';
import { useAuthedRequest } from '../useAuthedRequest';

const mockAuth: { token: string | null; authenticatedRequest?: jest.Mock } = { token: 'tok' };
jest.mock('../../context/AuthContext', () => ({
  __esModule: true,
  useAuth: () => mockAuth,
}));

describe('useAuthedRequest', () => {
  it('goes through authenticatedRequest so a 401 refreshes the token and retries', async () => {
    mockAuth.authenticatedRequest = jest.fn(async (fn, ...args) => fn('fresh', ...args));
    const method = jest.fn(async (token: string, value: number) => `${token}:${value}`);

    const { result } = renderHook(() => useAuthedRequest());
    await expect(result.current(method, 7)).resolves.toBe('fresh:7');
    expect(mockAuth.authenticatedRequest).toHaveBeenCalledWith(method, 7);
  });

  it('keeps the same function across renders', () => {
    const { result, rerender } = renderHook(() => useAuthedRequest());
    const first = result.current;
    rerender({});
    expect(result.current).toBe(first);
  });

  it('falls back to the current token when no refreshing request is available', async () => {
    delete mockAuth.authenticatedRequest;
    const method = jest.fn(async (token: string) => token);
    const { result } = renderHook(() => useAuthedRequest());
    await expect(result.current(method)).resolves.toBe('tok');
  });
});
