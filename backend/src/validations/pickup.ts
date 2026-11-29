import { z } from 'zod';
import { PickupStatus } from '@prisma/client';

export const createPickupSchema = z.object({
  categoryId: z.string().uuid('Valid categoryId is required'),
  collectionCenterId: z.string().uuid().optional(),
  organizationId: z.string().uuid().optional(),
  itemDescription: z.string().trim().min(3, 'Item description is required').max(500),
  estimatedWeightKg: z.number().positive('Estimated weight must be greater than 0').max(100000),
  quantity: z.number().int().positive().max(10000).default(1),
  pickupAddress: z.string().trim().min(5, 'Pickup address is required').max(300),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(3).max(20),
  preferredDate: z.string().datetime().optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const updatePickupStatusSchema = z.object({
  status: z.nativeEnum(PickupStatus),
  actualWeightKg: z.number().positive().max(100000).optional(),
  reason: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const acceptPickupSchema = z.object({
  notes: z.string().trim().max(500).optional(),
  scheduledDate: z.string().datetime().optional(),
});

export const rejectPickupSchema = z.object({
  reason: z.string().trim().min(3, 'Rejection reason is required').max(500),
});

export const schedulePickupSchema = z.object({
  scheduledDate: z.string().datetime('Valid ISO datetime is required for scheduledDate'),
  staffName: z.string().trim().min(2).max(120).optional(),
  staffPhone: z.string().trim().min(7).max(20).optional(),
  vehicleNumber: z.string().trim().max(50).optional(),
  staffUserId: z.string().uuid().optional(),
  notes: z.string().trim().max(500).optional(),
});
