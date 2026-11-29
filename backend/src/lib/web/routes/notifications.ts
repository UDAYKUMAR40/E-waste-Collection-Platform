import { NotificationType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { NotFoundError } from '@/lib/errors';
import { web, ok } from '../http';
import { iso } from '../mappers';

const TYPE_MAP: Record<NotificationType, 'info' | 'success' | 'warning'> = {
  PICKUP_UPDATE: 'info',
  ASSIGNMENT: 'info',
  RECYCLING_UPDATE: 'success',
  CREDIT_UPDATE: 'success',
  APPROVAL_UPDATE: 'warning',
  SYSTEM: 'info',
};

function webNotification(n: {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  createdAt: Date;
}) {
  return {
    id: n.id,
    title: n.title,
    message: n.message,
    type: TYPE_MAP[n.type] ?? 'info',
    read: n.isRead,
    createdAt: iso(n.createdAt),
  };
}

web.any('GET', '/notifications', async (ctx) => {
  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: ctx.user.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.notification.count({ where: { userId: ctx.user.id, isRead: false } }),
  ]);
  return ok(ctx.request, rows.map(webNotification), 200, { total: rows.length, unread });
});

// NOTE: "read-all" is registered before ":id/read" style routes only for clarity; paths differ in length.
web.any('PATCH', '/notifications/read-all', async (ctx) => {
  const res = await prisma.notification.updateMany({
    where: { userId: ctx.user.id, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
  return ok(ctx.request, { updated: res.count });
});

web.any('PATCH', '/notifications/:id/read', async (ctx) => {
  const existing = await prisma.notification.findFirst({ where: { id: ctx.params.id, userId: ctx.user.id } });
  if (!existing) throw new NotFoundError('Notification not found.');
  const updated = await prisma.notification.update({
    where: { id: existing.id },
    data: { isRead: true, readAt: new Date() },
  });
  return ok(ctx.request, webNotification(updated));
});

web.any('DELETE', '/notifications/:id', async (ctx) => {
  const existing = await prisma.notification.findFirst({ where: { id: ctx.params.id, userId: ctx.user.id } });
  if (!existing) throw new NotFoundError('Notification not found.');
  await prisma.notification.delete({ where: { id: existing.id } });
  return ok(ctx.request, { id: existing.id });
});
