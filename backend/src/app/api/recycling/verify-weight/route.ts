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
import { verifyWeightSchema } from '@/validations/recycling';
import { recyclingService } from '@/services/recycling.service';

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.RECYCLER, UserRole.ADMIN]);
    if (user.role === UserRole.RECYCLER) {
      requireApprovedEntity(user);
    }

    const body = await request.json();
    const input = verifyWeightSchema.parse(body);
    const meta = getRequestMeta(request);

    const updated = await recyclingService.verifyWeight(user, input, meta);
    return successResponse(request, updated, 200, 'Weight verification recorded.');
  } catch (error) {
    return handleApiError(error, request);
  }
}
