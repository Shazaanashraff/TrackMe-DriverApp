import { API_URL } from '../../config';
import { requestJson } from './transport';
import { authHeaders } from './authHeaders';

export async function getMyVehicle(token: string) {
  return requestJson(`${API_URL}/api/vehicle/my-vehicle`, {
    headers: authHeaders(token),
  });
}
