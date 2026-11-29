import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { handleApiError } from '@/lib/errors';
import { successResponse } from '@/lib/response';
import { authenticateRequest, requireRole } from '@/middleware/auth';
import { eprService } from '@/services/epr.service';

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.ORGANIZATION, UserRole.ADMIN]);

    const { searchParams } = new URL(request.url);
    const organizationId = searchParams.get('organizationId') || undefined;

    const reports = await eprService.getOrganizationReports(user, organizationId);
    return successResponse(request, {
      generatedAt: new Date().toISOString(),
      disclaimer:
        'Reports reflect configurable platform EPR credit rules and verified recycling weights.',
      organizations: reports,
    });
  } catch (error) {
    return handleApiError(error, request);
  }
}
