import { z } from 'zod';
import { ApprovalStatus } from '@prisma/client';

export const approvalDecisionSchema = z
  .object({
    entityType: z.enum(['COLLECTION_CENTER', 'RECYCLER', 'ORGANIZATION']),
    entityId: z.string().uuid('Valid entityId is required'),
    decision: z.enum([ApprovalStatus.APPROVED, ApprovalStatus.REJECTED, ApprovalStatus.SUSPENDED]),
    rejectionReason: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (
      (data.decision === ApprovalStatus.REJECTED || data.decision === ApprovalStatus.SUSPENDED) &&
      !data.rejectionReason
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'rejectionReason is required when rejecting or suspending an entity',
        path: ['rejectionReason'],
      });
    }
  });

export const updateUserStatusSchema = z.object({
  userId: z.string().uuid('Valid userId is required'),
  isActive: z.boolean(),
});

export const markNotificationReadSchema = z.object({
  notificationIds: z.array(z.string().uuid()).optional(),
  markAll: z.boolean().optional(),
});
