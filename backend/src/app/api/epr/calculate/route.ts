import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { handleApiError } from '@/lib/errors';
import { createdResponse } from '@/lib/response';
import {
  authenticateRequest,
  getRequestMeta,
  requireApprovedEntity,
  requireRole,
} from '@/middleware/auth';
import { calculateEprSchema } from '@/validations/epr';
import { eprService } from '@/services/epr.service';

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.ORGANIZATION, UserRole.RECYCLER, UserRole.ADMIN]);
    if (user.role === UserRole.ORGANIZATION || user.role === UserRole.RECYCLER) {
      requireApprovedEntity(user);
    }

    const body = await request.json();
    const input = calculateEprSchema.parse(body);
    const meta = getRequestMeta(request);

    const tx = await eprService.calculateCredits(user, input, meta);
    return createdResponse(request, tx, 'EPR credit calculation processed.');
  } catch (error) {
    return handleApiError(error, request);
  }
}
