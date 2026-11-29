import api from '../api/client';
import { withMock } from '../api/withMock';
import { reportsApi } from '../mock/handlers';

// Dashboards and reports. See API_CONTRACT.md section 10.
const reportService = {
  dashboard: () => withMock(() => api.get('/reports/dashboard'), () => reportsApi.dashboard(JSON.parse(localStorage.getItem('ewaste_user') || '{}').role || 'citizen')),
  report: (type, params) => withMock(() => api.get(`/reports/${type}`, { params }), () => reportsApi.report(type, params)),
  publicStats: () => withMock(() => api.get('/public/stats'), () => reportsApi.publicStats()),
  contact: (body) => withMock(() => api.post('/contact', body), () => new Promise((r) => setTimeout(() => r({ success: true }), 500))),
};
export default reportService;
