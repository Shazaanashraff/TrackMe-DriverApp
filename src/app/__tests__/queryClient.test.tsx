import React from 'react';
import { Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { queryClient, asyncStoragePersister, persistOptions } from '../queryClient';
import { QueryClient, dehydrate } from '@tanstack/react-query';
import { qk } from '../../lib/queryKeys';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

describe('queryClient', () => {
  it('is a QueryClient instance', () => {
    expect(queryClient).toBeInstanceOf(QueryClient);
  });

  it('has offlineFirst networkMode for queries', () => {
    const defaults = queryClient.getDefaultOptions();
    expect(defaults.queries?.networkMode).toBe('offlineFirst');
  });

  it('has offlineFirst networkMode for mutations', () => {
    const defaults = queryClient.getDefaultOptions();
    expect(defaults.mutations?.networkMode).toBe('offlineFirst');
  });

  it('has staleTime of 30 seconds', () => {
    const defaults = queryClient.getDefaultOptions();
    expect(defaults.queries?.staleTime).toBe(30_000);
  });
});

describe('asyncStoragePersister', () => {
  it('is constructed without throwing', () => {
    expect(asyncStoragePersister).toBeDefined();
  });
});

describe('persistOptions', () => {
  it('has a 24h maxAge', () => {
    expect(persistOptions.maxAge).toBe(24 * 60 * 60 * 1000);
  });

  it('persists vehicle prefix', () => {
    const { shouldDehydrateQuery } = persistOptions.dehydrateOptions;
    expect(shouldDehydrateQuery({ queryKey: ['vehicle', 'mine'] })).toBe(true);
  });

  it('persists routes prefix', () => {
    const { shouldDehydrateQuery } = persistOptions.dehydrateOptions;
    expect(shouldDehydrateQuery({ queryKey: ['routes'] })).toBe(true);
  });

  it('persists boarding prefix', () => {
    const { shouldDehydrateQuery } = persistOptions.dehydrateOptions;
    expect(shouldDehydrateQuery({ queryKey: ['boarding', 'roster', 'v1'] })).toBe(true);
  });

  it('persists the me prefix (driver details stay available offline)', () => {
    const { shouldDehydrateQuery } = persistOptions.dehydrateOptions;
    expect(shouldDehydrateQuery({ queryKey: qk.me() })).toBe(true);
  });

  it('never persists the enrollment key, a credential', () => {
    const { shouldDehydrateQuery } = persistOptions.dehydrateOptions;
    expect(shouldDehydrateQuery({ queryKey: qk.myEnrollmentKey() })).toBe(false);
  });

  it('drops the old me-prefixed enrollment key that earlier builds saved', () => {
    const { shouldDehydrateQuery } = persistOptions.dehydrateOptions;
    expect(shouldDehydrateQuery({ queryKey: ['me', 'enrollment-key'] })).toBe(false);
  });

  it('leaves the enrollment key out of what is written to storage, while me and vehicle go in', () => {
    // Dehydrate a real cache with the app's own filter: this is exactly what
    // the AsyncStorage persister serialises.
    const qc = new QueryClient();
    qc.setQueryData(qk.me(), { user: { name: 'Driver' } });
    qc.setQueryData(qk.myVehicle(), { data: { plate: 'NB-1234' } });
    qc.setQueryData(qk.myEnrollmentKey(), { data: { enrollmentKey: 'TMD-SECR-ET00-KEY0' } });

    const state = dehydrate(qc, persistOptions.dehydrateOptions);
    const keys = state.queries.map((q) => q.queryKey);

    expect(keys).toContainEqual(qk.me());
    expect(keys).toContainEqual(qk.myVehicle());
    expect(keys).not.toContainEqual(qk.myEnrollmentKey());
    expect(JSON.stringify(state)).not.toContain('TMD-SECR-ET00-KEY0');
    qc.clear();
  });

  it('does not persist an unrelated prefix', () => {
    const { shouldDehydrateQuery } = persistOptions.dehydrateOptions;
    expect(shouldDehydrateQuery({ queryKey: ['tracking', 'session'] })).toBe(false);
  });
});

describe('PersistQueryClientProvider', () => {
  it('renders children without crashing (AsyncStorage mocked)', () => {
    const { getByText } = render(
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        <Text>ready</Text>
      </PersistQueryClientProvider>
    );
    expect(getByText('ready')).toBeTruthy();
  });
});
