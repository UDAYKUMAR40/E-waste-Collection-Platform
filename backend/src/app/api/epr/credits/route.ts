import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { handleApiError } from '@/lib/errors';
import { successResponse } from '@/lib/response';
import { authenticateRequest, requireRole } from '@/middleware/auth';
import { eprService } from '@/services/epr.service';

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.ORGANIZATION, UserRole.ADMIN, UserRole.RECYCLER]);

    const { searchParams } = new URL(request.url);
    const organizationId = searchParams.get('organizationId') || undefined;

    const summary = await eprService.getCreditsSummary(user, organizationId);
    return successResponse(request, summary);
  } catch (error) {
    return handleApiError(error, request);
  }
}
