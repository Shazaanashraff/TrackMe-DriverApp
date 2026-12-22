export const qk = {
  me: () => ['me'] as const,
  // Deliberately NOT under `me`: `me` is persisted to AsyncStorage, and the
  // enrollment key is a credential that must never be written to the phone.
  // Keep this prefix out of PERSIST_PREFIXES in app/queryClient.ts.
  myEnrollmentKey: () => ['enrollment-key', 'mine'] as const,
  myVehicle: () => ['vehicle', 'mine'] as const,
  route: (routeId: string) => ['routes', 'detail', routeId] as const,
  customRoute: () => ['custom-route', 'current'] as const,
  boardingRoster: (vehicleId: string) => ['boarding', 'roster', vehicleId] as const,
};
