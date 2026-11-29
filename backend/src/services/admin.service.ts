import { ApprovalStatus, NotificationType, Prisma, UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { NotFoundError } from '@/lib/errors';
import { AuthenticatedUser, RequestMeta } from '@/middleware/auth';
import { auditRepository } from '@/repositories/audit.repository';
import { notificationRepository } from '@/repositories/notification.repository';

export const adminService = {
  async getDashboardStats() {
    const [
      usersCount,
      pendingCenters,
      pendingRecyclers,
      pendingOrgs,
      pickupCounts,
      recyclingCounts,
      approvedCreditsAgg,
      recentAuditLogs,
    ] = await Promise.all([
      prisma.user.groupBy({ by: ['role'], _count: true }),
      prisma.collectionCenter.count({ where: { approvalStatus: ApprovalStatus.PENDING } }),
      prisma.recycler.count({ where: { approvalStatus: ApprovalStatus.PENDING } }),
      prisma.organization.count({ where: { approvalStatus: ApprovalStatus.PENDING } }),
      prisma.pickupRequest.groupBy({ by: ['status'], _count: true }),
      prisma.recyclingRecord.groupBy({ by: ['status'], _count: true }),
      prisma.ePRCreditTransaction.aggregate({
        where: { status: 'APPROVED' },
        _sum: { creditsEarned: true, eligibleWeightKg: true },
      }),
      prisma.auditLog.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: { id: true, fullName: true, email: true, role: true } } },
      }),
    ]);

    return {
      usersByRole: usersCount,
      pendingApprovals: {
        collectionCenters: pendingCenters,
        recyclers: pendingRecyclers,
        organizations: pendingOrgs,
        total: pendingCenters + pendingRecyclers + pendingOrgs,
      },
      pickupsByStatus: pickupCounts,
      recyclingByStatus: recyclingCounts,
      eprTotals: {
        approvedCredits: Number(approvedCreditsAgg._sum.creditsEarned ?? 0),
        verifiedWeightKg: Number(approvedCreditsAgg._sum.eligibleWeightKg ?? 0),
      },
      recentAuditLogs,
    };
  },

  async listUsers(
    filters: { role?: UserRole; isActive?: boolean; search?: string },
    pagination: { skip: number; take: number }
  ) {
    const where: Prisma.UserWhereInput = {
      ...(filters.role ? { role: filters.role } : {}),
      ...(filters.isActive !== undefined ? { isActive: filters.isActive } : {}),
      ...(filters.search
        ? {
            OR: [
              { fullName: { contains: filters.search, mode: 'insensitive' } },
              { email: { contains: filters.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
          organization: { select: { id: true, companyName: true, approvalStatus: true } },
          collectionCenter: { select: { id: true, name: true, approvalStatus: true } },
          recycler: { select: { id: true, facilityName: true, approvalStatus: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return { items, total };
  },

  async updateUserStatus(
    admin: AuthenticatedUser,
    input: { userId: string; isActive: boolean },
    meta: RequestMeta
  ) {
    const user = await prisma.user.findUnique({ where: { id: input.userId } });
    if (!user) {
      throw new NotFoundError('User not found.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.user.update({
        where: { id: user.id },
        data: { isActive: input.isActive },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          isActive: true,
        },
      });

      await auditRepository.create(
        {
          actorId: admin.id,
          actorRole: admin.role,
          action: input.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
          entityType: 'User',
          entityId: user.id,
          details: { isActive: input.isActive },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return res;
    });

    return updated;
  },

  async processApproval(
    admin: AuthenticatedUser,
    input: {
      entityType: 'COLLECTION_CENTER' | 'RECYCLER' | 'ORGANIZATION';
      entityId: string;
      decision: ApprovalStatus;
      rejectionReason?: string;
    },
    meta: RequestMeta
  ) {
    const updateData = {
      approvalStatus: input.decision,
      approvedAt: input.decision === ApprovalStatus.APPROVED ? new Date() : null,
      approvedById: admin.id,
      rejectionReason: input.rejectionReason ?? null,
    };

    const result = await prisma.$transaction(async (tx) => {
      let targetUserId: string;
      let entityRecord: unknown;

      if (input.entityType === 'COLLECTION_CENTER') {
        const updated = await tx.collectionCenter.update({
          where: { id: input.entityId },
          data: updateData,
        });
        targetUserId = updated.userId;
        entityRecord = updated;
      } else if (input.entityType === 'RECYCLER') {
        const updated = await tx.recycler.update({
          where: { id: input.entityId },
          data: updateData,
        });
        targetUserId = updated.userId;
        entityRecord = updated;
      } else {
        const updated = await tx.organization.update({
          where: { id: input.entityId },
          data: updateData,
        });
        targetUserId = updated.userId;
        entityRecord = updated;
      }

      await notificationRepository.create(
        {
          userId: targetUserId,
          type: NotificationType.APPROVAL_UPDATE,
          title: `Account ${input.decision}`,
          message:
            input.decision === ApprovalStatus.APPROVED
              ? `Your ${input.entityType.toLowerCase().replace('_', ' ')} profile has been approved.`
              : `Your ${input.entityType.toLowerCase().replace('_', ' ')} profile status is now ${input.decision}: ${input.rejectionReason ?? ''}`,
        },
        tx
      );

      await auditRepository.create(
        {
          actorId: admin.id,
          actorRole: admin.role,
          action: `${input.entityType}_${input.decision}`,
          entityType: input.entityType,
          entityId: input.entityId,
          details: { decision: input.decision, rejectionReason: input.rejectionReason ?? null },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return entityRecord;
    });

    return result;
  },
};
