import axios from 'axios';

// The ONE Axios instance for the whole app. The base URL comes from .env
// (VITE_API_BASE_URL) so it is never hardcoded in components.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/web';

// When true, services return mock data from src/mock instead of calling the backend.
export const USE_MOCK = String(import.meta.env.VITE_USE_MOCK) === 'true';

export const TOKEN_KEY = 'ewaste_token';

const client = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// Attach the JWT token (if any) to every request.
client.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Turn every failure into one predictable shape: { message, code, status }.
client.interceptors.response.use(
  (res) => res.data,
  (err) => {
    const status = err.response?.status;
    const body = err.response?.data;
    // A 401 means the session expired: clear it and go to login.
    if (status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem('ewaste_user');
      if (!window.location.pathname.startsWith('/login')) window.location.assign('/login');
    }
    return Promise.reject({
      message: body?.error?.message || err.message || 'Something went wrong. Please try again.',
      code: body?.error?.code || 'NETWORK_ERROR',
      status,
    });
  }
);

export default client;
