import { z } from 'zod';
import { VerificationStatus } from '@prisma/client';

export const createRecyclingRecordSchema = z.object({
  pickupRequestId: z.string().uuid('Valid pickupRequestId is required'),
  categoryId: z.string().uuid('Valid categoryId is required').optional(),
  receivedWeightKg: z.number().positive('Received weight must be positive').max(100000),
  recyclingMethod: z.string().trim().max(200).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const verifyWeightSchema = z.object({
  recyclingRecordId: z.string().uuid('Valid recyclingRecordId is required'),
  verifiedWeightKg: z.number().positive('Verified weight must be positive').max(100000),
  verificationStatus: z
    .enum([
      VerificationStatus.VERIFIED,
      VerificationStatus.DISCREPANCY,
      VerificationStatus.REJECTED,
    ])
    .default(VerificationStatus.VERIFIED),
  weighbridgeRef: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const completeRecyclingRecordSchema = z.object({
  processedWeightKg: z.number().positive('Processed weight must be positive').max(100000),
  recoveredMaterialKg: z.number().nonnegative().max(100000),
  residueWeightKg: z.number().nonnegative().max(100000),
  recyclingMethod: z.string().trim().min(2).max(200).optional(),
  notes: z.string().trim().max(1000).optional(),
});
