import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { handleApiError } from '@/lib/errors';
import { successResponse } from '@/lib/response';
import { authenticateRequest, getRequestMeta, requireRole } from '@/middleware/auth';
import { approveCreditTransactionSchema } from '@/validations/epr';
import { eprService } from '@/services/epr.service';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.ADMIN]);

    const { id } = await context.params;
    const body = await request.json();
    const input = approveCreditTransactionSchema.parse(body);
    const meta = getRequestMeta(request);

    const updated = await eprService.approveOrRejectTransaction(user, id, input, meta);
    return successResponse(request, updated, 200, 'EPR credit transaction updated.');
  } catch (error) {
    return handleApiError(error, request);
  }
}
