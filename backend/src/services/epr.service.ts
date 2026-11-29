import {
  CreditTransactionStatus,
  CreditTransactionType,
  NotificationType,
  Prisma,
  RecyclingStatus,
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '@/lib/errors';
import { AuthenticatedUser, RequestMeta } from '@/middleware/auth';
import { auditRepository } from '@/repositories/audit.repository';
import { notificationRepository } from '@/repositories/notification.repository';
import { generateCode } from '@/utils/codes';

export const eprService = {
  async getCreditsSummary(user: AuthenticatedUser, organizationIdFilter?: string) {
    const targetOrgId =
      user.role === UserRole.ORGANIZATION
        ? user.organizationId
        : organizationIdFilter;

    const where: Prisma.EPRCreditTransactionWhereInput = targetOrgId
      ? { organizationId: targetOrgId }
      : {};

    const [transactions, activeRules] = await Promise.all([
      prisma.ePRCreditTransaction.findMany({
        where,
        select: {
          transactionType: true,
          status: true,
          eligibleWeightKg: true,
          creditsEarned: true,
        },
      }),
      prisma.ePRCreditRule.findMany({
        where: { isActive: true },
        include: {
          category: { select: { id: true, code: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    let estimatedCredits = 0;
    let pendingApprovalCredits = 0;
    let approvedCredits = 0;
    let rejectedCredits = 0;
    let verifiedWeightKg = 0;

    for (const tx of transactions) {
      const credits = Number(tx.creditsEarned);
      const weight = Number(tx.eligibleWeightKg);

      if (tx.transactionType === CreditTransactionType.ESTIMATED) {
        estimatedCredits += credits;
      } else if (tx.status === CreditTransactionStatus.APPROVED) {
        approvedCredits += credits;
        verifiedWeightKg += weight;
      } else if (tx.status === CreditTransactionStatus.PENDING_APPROVAL) {
        pendingApprovalCredits += credits;
      } else if (
        tx.status === CreditTransactionStatus.REJECTED ||
        tx.status === CreditTransactionStatus.REVOKED
      ) {
        rejectedCredits += credits;
      }
    }

    return {
      disclaimer:
        'Credits are computed using configurable platform EPR rules and do not represent official government regulatory mandates.',
      summary: {
        estimatedCredits: Number(estimatedCredits.toFixed(4)),
        pendingApprovalCredits: Number(pendingApprovalCredits.toFixed(4)),
        approvedCredits: Number(approvedCredits.toFixed(4)),
        rejectedCredits: Number(rejectedCredits.toFixed(4)),
        verifiedWeightKg: Number(verifiedWeightKg.toFixed(3)),
      },
      activeRules,
    };
  },

  async listTransactions(
    user: AuthenticatedUser,
    filters: {
      organizationId?: string;
      status?: CreditTransactionStatus;
      transactionType?: CreditTransactionType;
    },
    pagination: { skip: number; take: number }
  ) {
    const where: Prisma.EPRCreditTransactionWhereInput = {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.transactionType ? { transactionType: filters.transactionType } : {}),
    };

    if (user.role === UserRole.ORGANIZATION) {
      where.organizationId = user.organizationId ?? '__none__';
    } else if (user.role === UserRole.RECYCLER) {
      where.recyclingRecord = { recyclerId: user.recyclerId ?? '__none__' };
    } else if (filters.organizationId) {
      where.organizationId = filters.organizationId;
    }

    const [items, total] = await Promise.all([
      prisma.ePRCreditTransaction.findMany({
        where,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: { createdAt: 'desc' },
        include: {
          organization: {
            select: { id: true, companyName: true, registrationNumber: true },
          },
          rule: {
            select: { id: true, name: true, creditsPerKg: true, recoveryBonusFactor: true },
          },
          recyclingRecord: {
            select: {
              id: true,
              batchCode: true,
              status: true,
              isEligibleForEPR: true,
              category: { select: { id: true, code: true, name: true } },
            },
          },
        },
      }),
      prisma.ePRCreditTransaction.count({ where }),
    ]);

    return { items, total };
  },

  async calculateCredits(
    user: AuthenticatedUser,
    input: {
      recyclingRecordId: string;
      organizationId?: string;
      ruleId?: string;
      mode: CreditTransactionType;
      calculationNotes?: string;
    },
    meta: RequestMeta
  ) {
    const record = await prisma.recyclingRecord.findUnique({
      where: { id: input.recyclingRecordId },
      include: {
        pickupRequest: true,
        weightVerification: true,
      },
    });

    if (!record) {
      throw new NotFoundError('Recycling record not found.');
    }

    const targetOrgId =
      input.organizationId ??
      record.pickupRequest.organizationId ??
      (user.role === UserRole.ORGANIZATION ? user.organizationId : undefined);

    if (!targetOrgId) {
      throw new BadRequestError(
        'An organizationId is required (either linked to the pickup request or provided in the request).'
      );
    }

    if (user.role === UserRole.ORGANIZATION && targetOrgId !== user.organizationId) {
      throw new ForbiddenError('You can only calculate credits for your own organization.');
    }

    const now = new Date();
    const rule = input.ruleId
      ? await prisma.ePRCreditRule.findUnique({ where: { id: input.ruleId } })
      : await prisma.ePRCreditRule.findFirst({
          where: {
            categoryId: record.categoryId,
            isActive: true,
            effectiveFrom: { lte: now },
            OR: [{ effectiveTo: null }, { effectiveTo: { gte: now } }],
          },
          orderBy: { effectiveFrom: 'desc' },
        });

    if (!rule || !rule.isActive) {
      throw new BadRequestError('No active EPR credit rule found for this e-waste category.');
    }

    if (rule.categoryId !== record.categoryId) {
      throw new BadRequestError('Selected EPR credit rule does not match the recycling record category.');
    }

    if (input.mode === CreditTransactionType.VERIFIED) {
      if (user.role !== UserRole.ADMIN && user.role !== UserRole.RECYCLER) {
        throw new ForbiddenError('Only recyclers or admins can generate verified EPR credit transactions.');
      }

      if (
        !record.isEligibleForEPR ||
        !record.weightVerification ||
        record.weightVerification.verificationStatus !== VerificationStatus.VERIFIED
      ) {
        throw new BadRequestError(
          'Only recycling records with VERIFIED weight verification are eligible for verified EPR credits.'
        );
      }

      if (
        record.status !== RecyclingStatus.VERIFIED &&
        record.status !== RecyclingStatus.COMPLETED
      ) {
        throw new BadRequestError(
          'Recycling record must be VERIFIED or COMPLETED before generating verified credits.'
        );
      }
    }

    const weightKg =
      input.mode === CreditTransactionType.VERIFIED && record.weightVerification
        ? Number(record.weightVerification.verifiedWeightKg)
        : Number(record.receivedWeightKg);

    if (weightKg < Number(rule.minVerifiedWeightKg)) {
      throw new BadRequestError(
        `Weight (${weightKg} kg) is below the rule minimum threshold (${rule.minVerifiedWeightKg} kg).`
      );
    }

    const creditsEarned = Number(
      (weightKg * Number(rule.creditsPerKg) * Number(rule.recoveryBonusFactor)).toFixed(4)
    );

    const transaction = await prisma.$transaction(async (tx) => {
      const existing = await tx.ePRCreditTransaction.findUnique({
        where: {
          recyclingRecordId_transactionType: {
            recyclingRecordId: record.id,
            transactionType: input.mode,
          },
        },
      });

      if (existing) {
        if (input.mode === CreditTransactionType.VERIFIED) {
          throw new ConflictError(
            'Verified EPR credits have already been generated for this recycling record.'
          );
        }

        // For ESTIMATED mode, update the existing estimate cleanly
        return tx.ePRCreditTransaction.update({
          where: { id: existing.id },
          data: {
            organizationId: targetOrgId,
            ruleId: rule.id,
            eligibleWeightKg: weightKg,
            creditsEarned,
            calculationNotes:
              input.calculationNotes ??
              `Estimated using rule "${rule.name}" (${rule.creditsPerKg}/kg x ${rule.recoveryBonusFactor}).`,
          },
        });
      }

      const txStatus =
        input.mode === CreditTransactionType.ESTIMATED
          ? CreditTransactionStatus.ESTIMATED
          : user.role === UserRole.ADMIN
            ? CreditTransactionStatus.APPROVED
            : CreditTransactionStatus.PENDING_APPROVAL;

      const created = await tx.ePRCreditTransaction.create({
        data: {
          transactionCode: generateCode('EPR'),
          recyclingRecordId: record.id,
          organizationId: targetOrgId,
          ruleId: rule.id,
          transactionType: input.mode,
          status: txStatus,
          eligibleWeightKg: weightKg,
          creditsEarned,
          calculationNotes:
            input.calculationNotes ??
            `${input.mode === CreditTransactionType.ESTIMATED ? 'Estimated' : 'Verified'} using rule "${rule.name}".`,
          ...(txStatus === CreditTransactionStatus.APPROVED
            ? { approvedById: user.id, approvedAt: new Date() }
            : {}),
        },
      });

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action:
            input.mode === CreditTransactionType.VERIFIED
              ? 'EPR_VERIFIED_CREDITS_GENERATED'
              : 'EPR_ESTIMATED_CREDITS_CALCULATED',
          entityType: 'EPRCreditTransaction',
          entityId: created.id,
          details: {
            recyclingRecordId: record.id,
            organizationId: targetOrgId,
            creditsEarned,
            status: txStatus,
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return created;
    });

    return transaction;
  },

  async getOrganizationReports(user: AuthenticatedUser, organizationIdFilter?: string) {
    const orgWhere: Prisma.OrganizationWhereInput =
      user.role === UserRole.ORGANIZATION
        ? { id: user.organizationId ?? '__none__' }
        : organizationIdFilter
          ? { id: organizationIdFilter }
          : {};

    const organizations = await prisma.organization.findMany({
      where: orgWhere,
      include: {
        creditTransactions: {
          select: {
            transactionType: true,
            status: true,
            eligibleWeightKg: true,
            creditsEarned: true,
          },
        },
      },
      orderBy: { companyName: 'asc' },
    });

    return organizations.map((org) => {
      let estimatedCredits = 0;
      let pendingApprovalCredits = 0;
      let approvedCredits = 0;
      let verifiedWeightKg = 0;

      for (const tx of org.creditTransactions) {
        if (tx.transactionType === CreditTransactionType.ESTIMATED) {
          estimatedCredits += Number(tx.creditsEarned);
        } else if (tx.status === CreditTransactionStatus.APPROVED) {
          approvedCredits += Number(tx.creditsEarned);
          verifiedWeightKg += Number(tx.eligibleWeightKg);
        } else if (tx.status === CreditTransactionStatus.PENDING_APPROVAL) {
          pendingApprovalCredits += Number(tx.creditsEarned);
        }
      }

      const targetKg = Number(org.eprTargetKg);
      const fulfillmentPercent =
        targetKg > 0 ? Number(((verifiedWeightKg / targetKg) * 100).toFixed(2)) : 0;

      return {
        organizationId: org.id,
        companyName: org.companyName,
        registrationNumber: org.registrationNumber,
        approvalStatus: org.approvalStatus,
        eprTargetKg: targetKg,
        verifiedWeightKg: Number(verifiedWeightKg.toFixed(3)),
        fulfillmentPercent,
        estimatedCredits: Number(estimatedCredits.toFixed(4)),
        pendingApprovalCredits: Number(pendingApprovalCredits.toFixed(4)),
        approvedCredits: Number(approvedCredits.toFixed(4)),
      };
    });
  },

  async approveOrRejectTransaction(
    user: AuthenticatedUser,
    transactionId: string,
    input: { status: CreditTransactionStatus; rejectionReason?: string },
    meta: RequestMeta
  ) {
    const existing = await prisma.ePRCreditTransaction.findUnique({
      where: { id: transactionId },
      include: { organization: true },
    });

    if (!existing) {
      throw new NotFoundError('EPR credit transaction not found.');
    }

    if (existing.transactionType === CreditTransactionType.ESTIMATED) {
      throw new BadRequestError('Estimated credit previews cannot be approved. Generate a VERIFIED credit transaction first.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.ePRCreditTransaction.update({
        where: { id: existing.id },
        data: {
          status: input.status,
          approvedById: input.status === CreditTransactionStatus.APPROVED ? user.id : existing.approvedById,
          approvedAt: input.status === CreditTransactionStatus.APPROVED ? new Date() : existing.approvedAt,
          rejectionReason: input.rejectionReason ?? null,
        },
      });

      await notificationRepository.create(
        {
          userId: existing.organization.userId,
          type: NotificationType.CREDIT_UPDATE,
          title: `EPR Credit ${existing.transactionCode} ${input.status}`,
          message: `Your EPR credit transaction (${existing.creditsEarned} credits) is now ${input.status}.`,
          link: `/epr/transactions/${existing.id}`,
        },
        tx
      );

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'EPR_CREDIT_STATUS_UPDATED',
          entityType: 'EPRCreditTransaction',
          entityId: existing.id,
          details: { status: input.status, rejectionReason: input.rejectionReason ?? null },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return res;
    });

    return updated;
  },
};
