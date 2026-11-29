import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { handleApiError } from '@/lib/errors';
import { successResponse } from '@/lib/response';
import {
  authenticateRequest,
  getRequestMeta,
  requireApprovedEntity,
  requireRole,
} from '@/middleware/auth';
import { acceptPickupSchema } from '@/validations/pickup';
import { pickupService } from '@/services/pickup.service';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.COLLECTION_CENTER]);
    requireApprovedEntity(user);

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const input = acceptPickupSchema.parse(body);
    const meta = getRequestMeta(request);

    const updated = await pickupService.acceptPickupRequest(user, id, input, meta);
    return successResponse(request, updated, 200, 'Pickup request accepted.');
  } catch (error) {
    return handleApiError(error, request);
  }
}
