import {
  availableJourneys,
  canSetUp,
  defaultJourney,
  journeyProgress,
  type CustomRouteData,
} from '../journeys';

const leg = (routeId: string, status: 'RECORDING' | 'PENDING_REVIEW' | 'ACTIVE' = 'RECORDING') => ({
  routeId, status, requiredRuns: 5, acceptedRuns: 1,
});

const both = (over: Partial<CustomRouteData> = {}): CustomRouteData => ({
  ...leg('CUST-P'),
  legs: { pickup: leg('CUST-P'), drop: leg('CUST-D') },
  canCreate: { pickup: false, drop: false },
  ...over,
});

describe('availableJourneys', () => {
  it('is empty with no data, or from an older backend that sends no legs', () => {
    expect(availableJourneys(null)).toEqual([]);
    expect(availableJourneys(leg('CUST-P'))).toEqual([]);
  });

  it('lists both journeys when the vehicle has both', () => {
    expect(availableJourneys(both())).toEqual(['PICKUP', 'DROP']);
  });

  it('offers a journey that does not exist yet when the driver may set it up', () => {
    const data = both({ legs: { pickup: leg('CUST-P'), drop: null }, canCreate: { pickup: false, drop: true } });
    expect(availableJourneys(data)).toEqual(['PICKUP', 'DROP']);
  });

  it('does not offer a journey that is missing and cannot be set up', () => {
    const data = both({ legs: { pickup: leg('CUST-P'), drop: null }, canCreate: { pickup: false, drop: false } });
    expect(availableJourneys(data)).toEqual(['PICKUP']);
  });
});

describe('defaultJourney', () => {
  const at = (hour: number) => new Date(2026, 11, 16, hour, 0, 0);

  it('is the pickup before noon and the drop after', () => {
    expect(defaultJourney(['PICKUP', 'DROP'], at(7))).toBe('PICKUP');
    expect(defaultJourney(['PICKUP', 'DROP'], at(11))).toBe('PICKUP');
    expect(defaultJourney(['PICKUP', 'DROP'], at(12))).toBe('DROP');
    expect(defaultJourney(['PICKUP', 'DROP'], at(15))).toBe('DROP');
  });

  it('is the only journey there is', () => {
    expect(defaultJourney(['DROP'], at(7))).toBe('DROP');
  });

  it('uses the journey that exists even when the time of day points at the other one', () => {
    expect(defaultJourney(['PICKUP'], at(15))).toBe('PICKUP');
  });
});

describe('journeyProgress', () => {
  it('returns each journey own progress', () => {
    const data = both();
    expect(journeyProgress(data, 'PICKUP')?.routeId).toBe('CUST-P');
    expect(journeyProgress(data, 'DROP')?.routeId).toBe('CUST-D');
  });

  it('is null for a journey not set up yet', () => {
    expect(journeyProgress(both({ legs: { pickup: leg('CUST-P'), drop: null } }), 'DROP')).toBeNull();
  });

  it('treats an older backend answer as the one and only route', () => {
    const legacy = leg('CUST-P');
    expect(journeyProgress(legacy, 'PICKUP')).toBe(legacy);
  });

  it('is null with nothing', () => {
    expect(journeyProgress(null, 'PICKUP')).toBeNull();
  });
});

describe('canSetUp', () => {
  it('is true only for a missing journey the server allows', () => {
    const data = both({ legs: { pickup: leg('CUST-P'), drop: null }, canCreate: { pickup: false, drop: true } });
    expect(canSetUp(data, 'DROP')).toBe(true);
    expect(canSetUp(data, 'PICKUP')).toBe(false);
  });

  it('is false once the journey exists', () => {
    expect(canSetUp(both({ canCreate: { pickup: true, drop: true } }), 'DROP')).toBe(false);
  });
});
