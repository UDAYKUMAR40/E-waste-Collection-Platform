import { NextRequest } from 'next/server';
import { handleApiError } from '@/lib/errors';
import { successResponse } from '@/lib/response';
import { authenticateRequest } from '@/middleware/auth';
import { pickupService } from '@/services/pickup.service';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    const { id } = await context.params;

    const pickup = await pickupService.getPickupById(user, id);
    return successResponse(request, pickup);
  } catch (error) {
    return handleApiError(error, request);
  }
}
