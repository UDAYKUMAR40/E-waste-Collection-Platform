import api from '../api/client';
import { withMock } from '../api/withMock';
import { recyclingApi } from '../mock/handlers';

// Recycler workflow: receive -> verify weight -> complete. See API_CONTRACT.md section 5.
const recyclingService = {
  list: (params) => withMock(() => api.get('/recycling', { params }), () => recyclingApi.list(params)),
  receive: (id) => withMock(() => api.patch(`/recycling/${id}/receive`), () => recyclingApi.receive(id)),
  verifyWeight: (id, body) => withMock(() => api.post(`/recycling/${id}/verify-weight`, body), () => recyclingApi.verifyWeight(id, body)),
  complete: (id) => withMock(() => api.post(`/recycling/${id}/complete`), () => recyclingApi.complete(id)),
};
export default recyclingService;
