import api from '../api/client';
import { withMock } from '../api/withMock';
import { auth } from '../mock/handlers';

// Authentication API calls. See API_CONTRACT.md section 1.
const authService = {
  login: (body) => withMock(() => api.post('/auth/login', body), () => auth.login(body)),
  register: (body) => withMock(() => api.post('/auth/register', body), () => auth.register(body)),
  forgotPassword: (body) => withMock(() => api.post('/auth/forgot-password', body), () => auth.forgotPassword(body)),
  me: () => withMock(() => api.get('/auth/me'), () => auth.me()),
  logout: () => withMock(() => api.post('/auth/logout'), () => Promise.resolve({ success: true })),
};
export default authService;
