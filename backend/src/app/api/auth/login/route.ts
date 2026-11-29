import { NextRequest } from 'next/server';
import { handleApiError } from '@/lib/errors';
import { successResponse } from '@/lib/response';
import { setAuthCookie } from '@/lib/cookies';
import { getRequestMeta } from '@/middleware/auth';
import { loginSchema } from '@/validations/auth';
import { authService } from '@/services/auth.service';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = loginSchema.parse(body);
    const meta = getRequestMeta(request);

    const { user, token } = await authService.login(input, meta);

    const response = successResponse(request, { user }, 200, 'Login successful.');
    setAuthCookie(response, token);
    return response;
  } catch (error) {
    return handleApiError(error, request);
  }
}
