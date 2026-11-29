import { NextRequest } from 'next/server';
import { CreditTransactionStatus, CreditTransactionType, UserRole } from '@prisma/client';
import { handleApiError } from '@/lib/errors';
import { paginatedResponse } from '@/lib/response';
import { authenticateRequest, requireRole } from '@/middleware/auth';
import { eprService } from '@/services/epr.service';
import { parsePagination } from '@/utils/codes';

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.ORGANIZATION, UserRole.RECYCLER, UserRole.ADMIN]);

    const { searchParams } = new URL(request.url);
    const organizationId = searchParams.get('organizationId') || undefined;
    const statusParam = searchParams.get('status');
    const typeParam = searchParams.get('transactionType');
    const pagination = parsePagination(request);

    const status =
      statusParam && Object.values(CreditTransactionStatus).includes(statusParam as CreditTransactionStatus)
        ? (statusParam as CreditTransactionStatus)
        : undefined;

    const transactionType =
      typeParam && Object.values(CreditTransactionType).includes(typeParam as CreditTransactionType)
        ? (typeParam as CreditTransactionType)
        : undefined;

    const { items, total } = await eprService.listTransactions(
      user,
      { organizationId, status, transactionType },
      { skip: pagination.skip, take: pagination.limit }
    );

    return paginatedResponse(request, items, {
      page: pagination.page,
      limit: pagination.limit,
      total,
    });
  } catch (error) {
    return handleApiError(error, request);
  }
}
