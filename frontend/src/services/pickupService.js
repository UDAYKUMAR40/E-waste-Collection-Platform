import api from '../api/client';
import { withMock } from '../api/withMock';
import { pickupsApi, centersApi } from '../mock/handlers';

// Pickup requests + collection center inventory. See API_CONTRACT.md sections 3 and 4.
const pickupService = {
  list: (params) => withMock(() => api.get('/pickups', { params }), () => pickupsApi.list(params)),
  create: (body) => withMock(() => api.post('/pickups', body), () => pickupsApi.create(body)),
  track: (id) => withMock(() => api.get(`/pickups/${id}/tracking`), () => pickupsApi.track(id)),
  // body: { status, scheduledAt?, reason? }
  updateStatus: (id, body) => withMock(() => api.patch(`/pickups/${id}/status`, body), () => pickupsApi.updateStatus(id, body)),
  inventory: (params) => withMock(() => api.get('/centers/inventory', { params }), () => centersApi.inventory(params)),
  dispatchInventory: (id) => withMock(() => api.patch(`/centers/inventory/${id}/dispatch`), () => centersApi.dispatch(id)),
};
export default pickupService;
