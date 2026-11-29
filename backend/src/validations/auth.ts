import { z } from 'zod';
import { UserRole } from '@prisma/client';

const publicRoleEnum = z.enum([
  UserRole.CITIZEN,
  UserRole.COLLECTION_CENTER,
  UserRole.RECYCLER,
  UserRole.ORGANIZATION,
]);

export const registerSchema = z
  .object({
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password cannot exceed 128 characters'),
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
    phone: z.string().trim().min(7).max(20).optional(),
    address: z.string().trim().max(255).optional(),
    city: z.string().trim().max(100).optional(),
    state: z.string().trim().max(100).optional(),
    postalCode: z.string().trim().max(20).optional(),
    role: publicRoleEnum.default(UserRole.CITIZEN),
    organizationProfile: z
      .object({
        companyName: z.string().trim().min(2).max(150),
        registrationNumber: z.string().trim().min(2).max(100),
        taxId: z.string().trim().max(100).optional(),
        industryType: z.string().trim().max(100).optional(),
        eprTargetKg: z.number().nonnegative().optional(),
        contactEmail: z.string().trim().email().optional(),
        contactPhone: z.string().trim().max(20).optional(),
        address: z.string().trim().min(3).max(255),
        city: z.string().trim().min(2).max(100),
        state: z.string().trim().min(2).max(100),
        postalCode: z.string().trim().min(3).max(20),
      })
      .optional(),
    collectionCenterProfile: z
      .object({
        name: z.string().trim().min(2).max(150),
        licenseNumber: z.string().trim().min(2).max(100),
        address: z.string().trim().min(3).max(255),
        city: z.string().trim().min(2).max(100),
        state: z.string().trim().min(2).max(100),
        postalCode: z.string().trim().min(3).max(20),
        capacityKg: z.number().positive().optional(),
        operatingHours: z.string().trim().max(120).optional(),
        contactPhone: z.string().trim().min(7).max(20),
        contactEmail: z.string().trim().email().optional(),
      })
      .optional(),
    recyclerProfile: z
      .object({
        facilityName: z.string().trim().min(2).max(150),
        certificationNumber: z.string().trim().min(2).max(100),
        address: z.string().trim().min(3).max(255),
        city: z.string().trim().min(2).max(100),
        state: z.string().trim().min(2).max(100),
        postalCode: z.string().trim().min(3).max(20),
        processingCapacityKg: z.number().positive().optional(),
        acceptedCategories: z.array(z.string().trim().min(1)).optional(),
        contactPhone: z.string().trim().min(7).max(20),
        contactEmail: z.string().trim().email().optional(),
      })
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role === UserRole.ORGANIZATION && !data.organizationProfile) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'organizationProfile is required when registering as ORGANIZATION',
        path: ['organizationProfile'],
      });
    }
    if (data.role === UserRole.COLLECTION_CENTER && !data.collectionCenterProfile) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'collectionCenterProfile is required when registering as COLLECTION_CENTER',
        path: ['collectionCenterProfile'],
      });
    }
    if (data.role === UserRole.RECYCLER && !data.recyclerProfile) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'recyclerProfile is required when registering as RECYCLER',
        path: ['recyclerProfile'],
      });
    }
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'Reset token is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password cannot exceed 128 characters'),
});

export const createAdminSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z
    .string()
    .min(12, 'Admin password must be at least 12 characters')
    .max(128),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(20).optional(),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  address: z.string().trim().max(255).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(20).optional(),
});
