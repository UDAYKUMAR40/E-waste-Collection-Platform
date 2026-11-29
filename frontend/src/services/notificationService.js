import api from '../api/client';
import { withMock } from '../api/withMock';
import { notificationsApi } from '../mock/handlers';

// Notifications. See API_CONTRACT.md section 9.
const notificationService = {
  list: () => withMock(() => api.get('/notifications'), () => notificationsApi.list()),
  markRead: (id) => withMock(() => api.patch(`/notifications/${id}/read`), () => notificationsApi.markRead(id)),
  markAllRead: () => withMock(() => api.patch('/notifications/read-all'), () => notificationsApi.markAllRead()),
  remove: (id) => withMock(() => api.delete(`/notifications/${id}`), () => notificationsApi.remove(id)),
};
export default notificationService;
