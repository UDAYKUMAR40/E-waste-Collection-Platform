import { USE_MOCK } from './client';

// Helper used by every service file.
//   realCall: () => axios request (talks to the backend)
//   mockCall: () => mock data (from src/mock)
// Keeps mock data completely separate from real API code.
export const withMock = (realCall, mockCall) => (USE_MOCK ? mockCall() : realCall());
