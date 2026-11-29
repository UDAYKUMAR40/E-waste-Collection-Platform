import api from '../api/client';
import { withMock } from '../api/withMock';
import { eprApi } from '../mock/handlers';

// EPR credits. See API_CONTRACT.md section 6.
const eprService = {
  summary: (params) => withMock(() => api.get('/epr/summary', { params }), () => eprApi.summary(params?.scope)),
  credits: (params) => withMock(() => api.get('/epr/credits', { params }), () => eprApi.credits(params)),
  transactions: (params) => withMock(() => api.get('/epr/transactions', { params }), () => eprApi.transactions(params)),
  orgSummary: () => withMock(() => api.get('/epr/organization-summary'), () => eprApi.orgSummary()),
  purchase: (body) => withMock(() => api.post('/epr/purchase', body), () => eprApi.purchase(body)),
};
export default eprService;
