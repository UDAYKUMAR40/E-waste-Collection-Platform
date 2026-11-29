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
import { completeRecyclingRecordSchema } from '@/validations/recycling';
import { recyclingService } from '@/services/recycling.service';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.RECYCLER, UserRole.ADMIN]);
    if (user.role === UserRole.RECYCLER) {
      requireApprovedEntity(user);
    }

    const { id } = await context.params;
    const body = await request.json();
    const input = completeRecyclingRecordSchema.parse(body);
    const meta = getRequestMeta(request);

    const updated = await recyclingService.completeRecord(user, id, input, meta);
    return successResponse(request, updated, 200, 'Recycling record completed.');
  } catch (error) {
    return handleApiError(error, request);
  }
}
