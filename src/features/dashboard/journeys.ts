// A custom-route shuttle can run two different journeys a day: the morning PICKUP (homes to
// school) and the afternoon DROP (school to homes). Each has its own recorded route. These
// helpers are pure so the rules are testable without a screen.

export type Journey = 'PICKUP' | 'DROP';

export interface LegProgress {
  routeId: string;
  status: 'RECORDING' | 'PENDING_REVIEW' | 'ACTIVE';
  requiredRuns: number;
  acceptedRuns: number;
}

// What `GET /api/driver/custom-routes/current` returns. The top-level fields are the pickup
// journey's progress (else the drop's), kept for older apps; `legs` and `canCreate` are new
// and absent on an older backend, in which case there is simply no journey choice.
export interface CustomRouteData extends LegProgress {
  legs?: { pickup: LegProgress | null; drop: LegProgress | null };
  canCreate?: { pickup: boolean; drop: boolean };
}

export const JOURNEYS: Journey[] = ['PICKUP', 'DROP'];

export const JOURNEY_LABEL: Record<Journey, string> = { PICKUP: 'Pickup', DROP: 'Drop' };
export const JOURNEY_HINT: Record<Journey, string> = {
  PICKUP: 'Home to school',
  DROP: 'School to home',
};

const key = (journey: Journey) => (journey === 'PICKUP' ? 'pickup' : 'drop') as 'pickup' | 'drop';

/** The journeys this vehicle has, or the driver may set up. Empty when there is no choice data. */
export function availableJourneys(data: CustomRouteData | null | undefined): Journey[] {
  if (!data?.legs) return [];
  return JOURNEYS.filter((j) => !!data.legs![key(j)] || !!data.canCreate?.[key(j)]);
}

/** Which journey to preselect: the morning one before noon, the afternoon one after. */
export function defaultJourney(journeys: Journey[], now: Date = new Date()): Journey {
  if (journeys.length === 1) return journeys[0];
  const wanted: Journey = now.getHours() < 12 ? 'PICKUP' : 'DROP';
  return journeys.includes(wanted) ? wanted : journeys[0] ?? 'PICKUP';
}

/** Progress of one journey, or null when it has not been set up yet. */
export function journeyProgress(
  data: CustomRouteData | null | undefined,
  journey: Journey
): LegProgress | null {
  if (!data) return null;
  return data.legs ? data.legs[key(journey)] : data;
}

/** True when the driver may create this journey (and it does not exist yet). */
export function canSetUp(data: CustomRouteData | null | undefined, journey: Journey): boolean {
  return !!data?.canCreate?.[key(journey)] && !data?.legs?.[key(journey)];
}
