import { z } from 'zod';
import { CreditTransactionStatus, CreditTransactionType } from '@prisma/client';

export const calculateEprSchema = z.object({
  recyclingRecordId: z.string().uuid('Valid recyclingRecordId is required'),
  organizationId: z.string().uuid('Valid organizationId is required').optional(),
  ruleId: z.string().uuid().optional(),
  mode: z.enum([CreditTransactionType.ESTIMATED, CreditTransactionType.VERIFIED]).default(CreditTransactionType.ESTIMATED),
  calculationNotes: z.string().trim().max(500).optional(),
});

export const createEprRuleSchema = z.object({
  name: z.string().trim().min(3).max(150),
  categoryId: z.string().uuid('Valid categoryId is required'),
  creditsPerKg: z.number().positive('creditsPerKg must be positive').max(10000),
  minVerifiedWeightKg: z.number().nonnegative().max(10000).default(0.1),
  recoveryBonusFactor: z.number().positive().max(10).default(1.0),
  description: z.string().trim().max(500).optional(),
  isActive: z.boolean().default(true),
  effectiveFrom: z.string().datetime().optional(),
  effectiveTo: z.string().datetime().optional(),
});

export const updateEprRuleSchema = z.object({
  name: z.string().trim().min(3).max(150).optional(),
  creditsPerKg: z.number().positive().max(10000).optional(),
  minVerifiedWeightKg: z.number().nonnegative().max(10000).optional(),
  recoveryBonusFactor: z.number().positive().max(10).optional(),
  description: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional(),
  effectiveTo: z.string().datetime().nullable().optional(),
});

export const approveCreditTransactionSchema = z.object({
  status: z.enum([CreditTransactionStatus.APPROVED, CreditTransactionStatus.REJECTED, CreditTransactionStatus.REVOKED]),
  rejectionReason: z.string().trim().max(500).optional(),
});
