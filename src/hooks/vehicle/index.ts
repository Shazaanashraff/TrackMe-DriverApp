import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { qk } from '../../lib/queryKeys';
import api from '../../services/api';
import { useAuthedRequest } from '../useAuthedRequest';

const FIVE_MINUTES = 5 * 60 * 1000;

type AuthCtx = { token: string | null };

export function useMyVehicleQuery() {
  const { token } = useAuth() as AuthCtx;
  const call = useAuthedRequest();
  return useQuery({
    queryKey: qk.myVehicle(),
    // No vehicle (404) is an answer, not an error: return null so a vehicle the
    // manager took away disappears instead of staying on screen from the cache
    // with GO still pressable.
    queryFn: async () => {
      try {
        return await call(api.getMyVehicle);
      } catch (error) {
        if ((error as { status?: number })?.status === 404) return null;
        throw error;
      }
    },
    staleTime: FIVE_MINUTES,
    enabled: !!token,
    // The vehicle carries the driver's privacy status, which only the manager
    // can change and only from another device. Left to staleTime alone, the
    // persisted cache re-serves the old answer on every restart inside the
    // window, so a driver switched to public still reads Private. Revalidating
    // on mount and on focus keeps the cached copy for an instant first paint
    // while correcting it from the server.
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
}
