// Contract test for reading the driver's vehicle (docs/testing/TESTING_GUIDE.md's
// useMyVehicleQuery row). Drivers no longer register or edit vehicles in the app
// (managers assign them in WebAdmin), so the register and update cases went with
// those forms. Only `global.fetch` is mocked; services/api/vehicle.ts and
// lib/errors.ts are real, unlike the mocked-api unit test in
// src/hooks/vehicle/__tests__/vehicle.test.ts.
import api from '../src/services/api';

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: async () => JSON.stringify(body),
  };
}

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  jest.clearAllMocks();
});

describe('api.getMyVehicle — contract', () => {
  it('gets the driver’s own vehicle with bearer auth', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse(200, { data: { _id: 'v1', plateNumber: 'ABC-123' } }));
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await api.getMyVehicle('driver-token');

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/vehicle\/my-vehicle$/);
    expect(options.headers.Authorization).toBe('Bearer driver-token');
    expect(result).toEqual({ data: { _id: 'v1', plateNumber: 'ABC-123' } });
  });
});
