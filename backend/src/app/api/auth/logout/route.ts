import { NextRequest } from 'next/server';
import { clearAuthCookie } from '@/lib/cookies';
import { successResponse } from '@/lib/response';

export async function POST(request: NextRequest) {
  const response = successResponse(request, { loggedOut: true }, 200, 'Logged out successfully.');
  clearAuthCookie(response);
  return response;
}
