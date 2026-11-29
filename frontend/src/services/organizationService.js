import api from '../api/client';
import { withMock } from '../api/withMock';
import { orgApi } from '../mock/handlers';

// Organization pages. See API_CONTRACT.md section 7.
const organizationService = {
  contributions: (params) => withMock(() => api.get('/organizations/contributions', { params }), () => orgApi.contributions(params)),
  compliance: (params) => withMock(() => api.get('/organizations/compliance', { params }), () => orgApi.compliance(params)),
  generateReport: () => withMock(() => api.post('/organizations/compliance/generate'), () => orgApi.generateReport()),
  certificates: (params) => withMock(() => api.get('/organizations/certificates', { params }), () => orgApi.certificates(params)),
  // Returns { blob, filename } so the UI can save the file.
  downloadCertificate: (id) =>
    withMock(
      async () => {
        const res = await api.get(`/organizations/certificates/${id}/download`, { responseType: 'blob' });
        return { blob: res, filename: `${id}.pdf` };
      },
      () => orgApi.downloadCertificate(id)
    ),
};
export default organizationService;
