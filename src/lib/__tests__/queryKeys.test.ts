import { qk } from '../queryKeys';

describe('qk.myVehicle', () => {
  it('returns a stable key', () => {
    expect(qk.myVehicle()).toEqual(['vehicle', 'mine']);
    expect(qk.myVehicle()).toEqual(qk.myVehicle());
  });
});
