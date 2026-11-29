import { PickupStatus, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export const pickupInclude = {
  citizen: {
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
    },
  },
  organization: {
    select: {
      id: true,
      companyName: true,
      registrationNumber: true,
    },
  },
  collectionCenter: {
    select: {
      id: true,
      name: true,
      city: true,
      state: true,
      contactPhone: true,
    },
  },
  category: {
    select: {
      id: true,
      code: true,
      name: true,
      hazardousLevel: true,
    },
  },
  assignments: {
    orderBy: { assignedAt: 'desc' as const },
  },
  statusHistory: {
    orderBy: { createdAt: 'desc' as const },
    include: {
      changedBy: {
        select: {
          id: true,
          fullName: true,
          role: true,
        },
      },
    },
  },
  documents: true,
} satisfies Prisma.PickupRequestInclude;

export const pickupRepository = {
  async findById(id: string) {
    return prisma.pickupRequest.findUnique({
      where: { id },
      include: pickupInclude,
    });
  },

  async findMany(params: {
    where: Prisma.PickupRequestWhereInput;
    skip: number;
    take: number;
  }) {
    const [items, total] = await Promise.all([
      prisma.pickupRequest.findMany({
        where: params.where,
        skip: params.skip,
        take: params.take,
        orderBy: { createdAt: 'desc' },
        include: {
          citizen: { select: { id: true, fullName: true, email: true } },
          organization: { select: { id: true, companyName: true } },
          collectionCenter: { select: { id: true, name: true, city: true } },
          category: { select: { id: true, code: true, name: true } },
        },
      }),
      prisma.pickupRequest.count({ where: params.where }),
    ]);

    return { items, total };
  },

  async updateStatusInTx(
    tx: Prisma.TransactionClient,
    params: {
      pickupId: string;
      fromStatus: PickupStatus;
      toStatus: PickupStatus;
      changedById: string;
      reason?: string;
      data?: Prisma.PickupRequestUpdateInput;
    }
  ) {
    const updated = await tx.pickupRequest.update({
      where: { id: params.pickupId },
      data: {
        status: params.toStatus,
        ...params.data,
      },
      include: pickupInclude,
    });

    await tx.pickupStatusHistory.create({
      data: {
        pickupRequestId: params.pickupId,
        fromStatus: params.fromStatus,
        toStatus: params.toStatus,
        changedById: params.changedById,
        reason: params.reason,
      },
    });

    return updated;
  },
};
