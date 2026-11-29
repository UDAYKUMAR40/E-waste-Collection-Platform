import { NextRequest } from 'next/server';
import { handleApiError } from '@/lib/errors';
import { createdResponse } from '@/lib/response';
import { setAuthCookie } from '@/lib/cookies';
import { getRequestMeta } from '@/middleware/auth';
import { registerSchema } from '@/validations/auth';
import { authService } from '@/services/auth.service';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = registerSchema.parse(body);
    const meta = getRequestMeta(request);

    const { user, token } = await authService.register(input, meta);

    const response = createdResponse(request, { user }, 'Registration successful.');
    setAuthCookie(response, token);
    return response;
  } catch (error) {
    return handleApiError(error, request);
  }
}
