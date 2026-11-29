import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { handleApiError } from '@/lib/errors';
import { createdResponse, successResponse } from '@/lib/response';
import { authenticateRequest, getRequestMeta, requireRole } from '@/middleware/auth';
import { createEprRuleSchema } from '@/validations/epr';
import { auditRepository } from '@/repositories/audit.repository';

export async function GET(request: NextRequest) {
  try {
    await authenticateRequest(request);
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get('includeInactive') === 'true';

    const rules = await prisma.ePRCreditRule.findMany({
      where: includeInactive ? {} : { isActive: true },
      include: {
        category: { select: { id: true, code: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return successResponse(request, rules);
  } catch (error) {
    return handleApiError(error, request);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.ADMIN]);

    const body = await request.json();
    const input = createEprRuleSchema.parse(body);
    const meta = getRequestMeta(request);

    const rule = await prisma.$transaction(async (tx) => {
      const created = await tx.ePRCreditRule.create({
        data: {
          name: input.name,
          categoryId: input.categoryId,
          creditsPerKg: input.creditsPerKg,
          minVerifiedWeightKg: input.minVerifiedWeightKg,
          recoveryBonusFactor: input.recoveryBonusFactor,
          description: input.description,
          isActive: input.isActive,
          effectiveFrom: input.effectiveFrom ? new Date(input.effectiveFrom) : new Date(),
          effectiveTo: input.effectiveTo ? new Date(input.effectiveTo) : null,
          createdById: user.id,
        },
        include: { category: { select: { id: true, code: true, name: true } } },
      });

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'EPR_RULE_CREATED',
          entityType: 'EPRCreditRule',
          entityId: created.id,
          details: { name: created.name, creditsPerKg: Number(created.creditsPerKg) },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return created;
    });

    return createdResponse(request, rule, 'EPR credit rule created.');
  } catch (error) {
    return handleApiError(error, request);
  }
}
