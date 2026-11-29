import api from '../api/client';
import { withMock } from '../api/withMock';
import { usersApi } from '../mock/handlers';

// Profile API calls. See API_CONTRACT.md section 2.
const userService = {
  getProfile: () => withMock(() => api.get('/users/profile'), () => usersApi.profile()),
  updateProfile: (body) => withMock(() => api.put('/users/profile', body), () => usersApi.updateProfile(body)),
  changePassword: (body) => withMock(() => api.put('/users/change-password', body), () => usersApi.changePassword(body)),
};
export default userService;
