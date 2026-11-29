import { NotificationType, ApprovalStatus, UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';

/** Notify every approved collection center or recycler (best effort, never throws). */
export async function notifyApproved(
  role: 'COLLECTION_CENTER' | 'RECYCLER',
  input: { title: string; message: string; type?: NotificationType }
): Promise<void> {
  try {
    const users = await prisma.user.findMany({
      where:
        role === 'COLLECTION_CENTER'
          ? { role: UserRole.COLLECTION_CENTER, isActive: true, collectionCenter: { approvalStatus: ApprovalStatus.APPROVED } }
          : { role: UserRole.RECYCLER, isActive: true, recycler: { approvalStatus: ApprovalStatus.APPROVED } },
      select: { id: true },
    });
    if (!users.length) return;
    await prisma.notification.createMany({
      data: users.map((u) => ({
        userId: u.id,
        type: input.type ?? NotificationType.PICKUP_UPDATE,
        title: input.title,
        message: input.message,
      })),
    });
  } catch (error) {
    console.error('[notifyApproved] failed', error);
  }
}

export async function notifyUser(
  userId: string,
  input: { title: string; message: string; type?: NotificationType }
): Promise<void> {
  try {
    await prisma.notification.create({
      data: { userId, type: input.type ?? NotificationType.SYSTEM, title: input.title, message: input.message },
    });
  } catch (error) {
    console.error('[notifyUser] failed', error);
  }
}
