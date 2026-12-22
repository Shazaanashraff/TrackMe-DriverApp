import { QueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { isOfflineError } from '../lib/errors';

// Query-key prefixes saved to AsyncStorage so drivers have them after a restart
// while offline. The enrollment key (`qk.myEnrollmentKey()`, prefix
// `enrollment-key`) is deliberately absent: it is a credential and stays in
// memory only.
export const PERSIST_PREFIXES = ['me', 'vehicle', 'routes', 'boarding', 'communications'];
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, err) => !isOfflineError(err) && count < 2,
      staleTime: 30_000,
      networkMode: 'offlineFirst',
      refetchOnWindowFocus: false,
    },
    mutations: {
      networkMode: 'offlineFirst',
    },
  },
});

export const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'trackme-driver-query-cache',
});

export const persistOptions = {
  persister: asyncStoragePersister,
  maxAge: MAX_AGE_MS,
  dehydrateOptions: {
    shouldDehydrateQuery: (query: { queryKey: readonly unknown[] }) => {
      // Belt and braces: never save anything keyed as an enrollment key. This
      // also drops the old `['me', 'enrollment-key']` entry that builds before
      // 2026-12-22 saved, the first time this build rewrites the cache.
      if (query.queryKey.includes('enrollment-key')) return false;
      const [prefix] = query.queryKey;
      return typeof prefix === 'string' && PERSIST_PREFIXES.includes(prefix);
    },
  },
};
