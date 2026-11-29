import { NextRequest } from 'next/server';
import { handleApiError } from '@/lib/errors';
import { successResponse } from '@/lib/response';
import { authenticateRequest, getRequestMeta, requireApprovedEntity } from '@/middleware/auth';
import { updatePickupStatusSchema } from '@/validations/pickup';
import { pickupService } from '@/services/pickup.service';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    requireApprovedEntity(user);
    const { id } = await context.params;

    const body = await request.json();
    const input = updatePickupStatusSchema.parse(body);
    const meta = getRequestMeta(request);

    const updated = await pickupService.updatePickupStatus(user, id, input, meta);
    return successResponse(request, updated, 200, 'Pickup status updated.');
  } catch (error) {
    return handleApiError(error, request);
  }
}
