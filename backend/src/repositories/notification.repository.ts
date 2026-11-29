import { NotificationType, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  metadata?: Prisma.InputJsonValue;
}

export const notificationRepository = {
  async create(input: CreateNotificationInput, tx?: Prisma.TransactionClient) {
    const client = tx ?? prisma;
    return client.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        link: input.link,
        metadata: input.metadata,
      },
    });
  },

  async findForUser(params: {
    userId: string;
    unreadOnly?: boolean;
    skip: number;
    take: number;
  }) {
    const where: Prisma.NotificationWhereInput = {
      userId: params.userId,
      ...(params.unreadOnly ? { isRead: false } : {}),
    };

    const [items, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId: params.userId, isRead: false } }),
    ]);

    return { items, total, unreadCount };
  },

  async markRead(userId: string, notificationIds?: string[], markAll?: boolean) {
    const where: Prisma.NotificationWhereInput = {
      userId,
      isRead: false,
      ...(!markAll && notificationIds && notificationIds.length > 0
        ? { id: { in: notificationIds } }
        : {}),
    };

    return prisma.notification.updateMany({
      where,
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
  },
};
