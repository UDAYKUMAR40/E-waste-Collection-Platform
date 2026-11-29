import { NextRequest } from 'next/server';
import { handleApiError } from '@/lib/errors';
import { successResponse } from '@/lib/response';
import { getRequestMeta } from '@/middleware/auth';
import { forgotPasswordSchema } from '@/validations/auth';
import { authService } from '@/services/auth.service';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = forgotPasswordSchema.parse(body);
    const meta = getRequestMeta(request);

    const result = await authService.forgotPassword(input.email, meta);
    return successResponse(request, result);
  } catch (error) {
    return handleApiError(error, request);
  }
}
