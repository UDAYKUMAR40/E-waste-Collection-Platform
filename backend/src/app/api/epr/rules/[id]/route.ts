import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { handleApiError } from '@/lib/errors';
import { successResponse } from '@/lib/response';
import { authenticateRequest, getRequestMeta, requireRole } from '@/middleware/auth';
import { updateEprRuleSchema } from '@/validations/epr';
import { auditRepository } from '@/repositories/audit.repository';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.ADMIN]);

    const { id } = await context.params;
    const body = await request.json();
    const input = updateEprRuleSchema.parse(body);
    const meta = getRequestMeta(request);

    const updated = await prisma.$transaction(async (tx) => {
      const rule = await tx.ePRCreditRule.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.creditsPerKg !== undefined ? { creditsPerKg: input.creditsPerKg } : {}),
          ...(input.minVerifiedWeightKg !== undefined
            ? { minVerifiedWeightKg: input.minVerifiedWeightKg }
            : {}),
          ...(input.recoveryBonusFactor !== undefined
            ? { recoveryBonusFactor: input.recoveryBonusFactor }
            : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.effectiveTo !== undefined
            ? { effectiveTo: input.effectiveTo ? new Date(input.effectiveTo) : null }
            : {}),
        },
        include: { category: { select: { id: true, code: true, name: true } } },
      });

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'EPR_RULE_UPDATED',
          entityType: 'EPRCreditRule',
          entityId: rule.id,
          details: input,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return rule;
    });

    return successResponse(request, updated, 200, 'EPR credit rule updated.');
  } catch (error) {
    return handleApiError(error, request);
  }
}
