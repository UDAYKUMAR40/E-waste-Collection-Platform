import { NextRequest } from 'next/server';
import { handleApiError } from '@/lib/errors';
import { successResponse } from '@/lib/response';
import { authenticateRequest, getRequestMeta } from '@/middleware/auth';
import { updateProfileSchema } from '@/validations/auth';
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

export async function PATCH(request: NextRequest) {
  try {
    const authUser = await authenticateRequest(request);
    const body = await request.json();
    const input = updateProfileSchema.parse(body);
    const meta = getRequestMeta(request);

    const user = await authService.updateProfile(authUser.id, input, meta);
    return successResponse(request, { user }, 200, 'Profile updated.');
  } catch (error) {
    return handleApiError(error, request);
  }
}
