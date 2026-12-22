# Driver App Unit Test Plan

> What each unit is tested for. Runner: Jest + `@testing-library/react-native` (jest-expo).
> Co-locate in `__tests__/`. The exact file for each row is in
> [TESTING_GUIDE.md](TESTING_GUIDE.md); this plan is the "what should be covered" view.
> Updated 2026-12-22 to match the code (earnings, trip history, vehicle registration and the
> old route management are gone, and so are their rows).

## Coverage target
Helpers/lib 100% lines; hooks/services ≥90% branches; components render + key interaction.
Jest `coverageThreshold` in `package.json` is the enforced floor.

## Helpers / lib
| Item | Test focus | Status |
|---|---|---|
| formatters.formatTime | format + falsy input | exists ✓ |
| locationUtils.distanceMeters / shouldEmit / usableHeading / isValidCoord | math, throttle window, heading at speed, bad coords | exists ✓ |
| geo (haversine, breadcrumb distance) | math | exists ✓ |
| lib/errors.normalizeError / userMessage / isOfflineError | offline/timeout/http/parse + permission/tracking kinds; safe copy | exists ✓ |
| lib/queryKeys | stable keys | exists ✓ |

## Services
| Item | Test focus | Status |
|---|---|---|
| api surface (`api.test.ts`) | expected fns exported, removed fns stay removed, login payload | exists ✓ |
| api/transport.requestJson | timeout, size guard, single read, preserves server `code`, online/offline marks | no direct test (todo 040); `code` mapping covered in `errors.test.ts` |
| backendStatus | subscribe/unsubscribe, three-way state, isBackendConnectionError, transition-only notify | exists ✓ |
| socket | connect auth, token refresh on refusal, backoff reconnect, emitLocation payload + ack timeout, start/stop acks | exists ✓ |
| locationDispatch | throttle, buffer cap/replay, NACK re-buffer, headless restore | exists ✓ |
| backgroundLocation | OS batch → dispatch, foreground-service options, start/stop idempotence | exists ✓ |
| routeRecorder | points, stops, persistence, resume window | exists ✓ |

> Endpoint fns' fetch wiring is also covered by integration (contract); their hooks are unit-tested.

## Context & hooks
| Item | Test focus | Status |
|---|---|---|
| context/AuthContext | load/save, driver role-gate, logout clears, authenticatedRequest 401→refresh→retry, shared refresh | exists ✓ |
| hooks/auth (useLogin/useLogout/useMeQuery/useMyEnrollmentKeyQuery) | calls endpoint, role-gate, success/error | exists ✓ |
| hooks/vehicle (useMyVehicleQuery) | query key, revalidation | exists ✓ |
| hooks/route (useRouteDetailsQuery) | key, enabled only with a route id | no direct test (covered via DriverDashboard) |
| hooks/customRoute | progress query, create journey, recorder upload | exists ✓ |
| hooks/boarding (useBoardingRosterQuery) | key, staleTime | exists ✓ |
| hooks/useTrackingSession | start ack success/failure, offline → pending, re-announce retry, stop, cleanup | exists ✓ |
| hooks/useLocationBroadcast | permission branches, throttle, min-distance skip, buffer+replay, watcher removed on stop | exists ✓ |
| hooks/useBackgroundTracking, useAppUpdateCheck | permission flow; version compare | exists ✓ |

## UI components
| Item | Test focus | Status |
|---|---|---|
| ui/FormInput, PrimaryButton, ScreenHeader, LoadingScreen | render, error, loading/disabled, back handler | exists ✓ |
| ui/AppText, Card, ListRow, StatusPill, EmptyState, Skeleton, ConfirmSheet | variants, interaction | exists ✓ |
| ui/InlineError / ErrorState / OfflineBanner / UpdateAvailableBanner | states, Retry, offline toggle | exists ✓ |
| ShiftVehicleIcon, ErrorBoundary, PermissionDeniedState | render, catches throwing child, Open Settings | exists ✓ |
| features/dashboard/* | DutyHero, GoButton, VehicleCard, OnBoardCard, CustomRouteCard, JourneyPicker, SetUpJourneyCard, StopNameSheet, BackgroundLocationDisclosure, dutyHeroState, journeys | exists ✓ |
| features/boarding/useBoardingScan | scan result mapping, offline queue | exists ✓ |
| features/profile/EnrollmentKeyCard | share message, states | exists ✓ |
| features/communications/* | broadcast, send hooks, provider events/permission, riders | exists ✓ |
