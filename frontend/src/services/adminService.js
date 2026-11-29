import api from '../api/client';
import { withMock } from '../api/withMock';
import { adminApi, eprApi } from '../mock/handlers';

// Admin APIs. See API_CONTRACT.md section 8.
const adminService = {
  users: (params) => withMock(() => api.get('/admin/users', { params }), () => adminApi.users(params)),
  setUserStatus: (id, status) => withMock(() => api.patch(`/admin/users/${id}/status`, { status }), () => adminApi.setUserStatus(id, status)),
  approvals: (params) => withMock(() => api.get('/admin/approvals', { params }), () => adminApi.approvals(params)),
  decide: (id, body) => withMock(() => api.patch(`/admin/approvals/${id}`, body), () => adminApi.decide(id, body)),
  auditLogs: (params) => withMock(() => api.get('/admin/audit-logs', { params }), () => adminApi.auditLogs(params)),
  getSettings: () => withMock(() => api.get('/admin/settings'), () => adminApi.getSettings()),
  saveSettings: (body) => withMock(() => api.put('/admin/settings', body), () => adminApi.saveSettings(body)),
  creditLedger: (params) => withMock(() => api.get('/admin/epr', { params }), () => eprApi.adminLedger(params)),
  adjustCredits: (id, body) => withMock(() => api.post(`/admin/epr/${id}/adjust`, body), () => eprApi.adjust(id, body)),
};
export default adminService;
