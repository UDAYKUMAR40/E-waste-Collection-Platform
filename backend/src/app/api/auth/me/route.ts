import { NextRequest } from 'next/server';
import { handleApiError } from '@/lib/errors';
import { successResponse } from '@/lib/response';
import { authenticateRequest } from '@/middleware/auth';
import { authService } from '@/services/auth.service';

export async function GET(request: NextRequest) {
  try {
    const authUser = await authenticateRequest(request);
    const user = await authService.getMe(authUser.id);
    return successResponse(request, { user });
  } catch (error) {
    return handleApiError(error, request);
  }
}
