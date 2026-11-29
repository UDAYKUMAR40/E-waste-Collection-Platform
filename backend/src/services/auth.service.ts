import { ApprovalStatus, Prisma, UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '@/lib/errors';
import { env } from '@/lib/env';
import { signJwt } from '@/lib/jwt';
import {
  generateSecureToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '@/lib/password';
import { auditRepository } from '@/repositories/audit.repository';
import { RequestMeta } from '@/middleware/auth';

export function sanitizeUser<T extends { passwordHash?: unknown; resetTokenHash?: unknown; resetTokenExpiresAt?: unknown }>(
  user: T
) {
  const { passwordHash: _ph, resetTokenHash: _rth, resetTokenExpiresAt: _rtea, ...safe } = user;
  return safe;
}

export const authService = {
  async register(
    input: {
      email: string;
      password: string;
      fullName: string;
      phone?: string;
      address?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      role: UserRole;
      organizationProfile?: {
        companyName: string;
        registrationNumber: string;
        taxId?: string;
        industryType?: string;
        eprTargetKg?: number;
        contactEmail?: string;
        contactPhone?: string;
        address: string;
        city: string;
        state: string;
        postalCode: string;
      };
      collectionCenterProfile?: {
        name: string;
        licenseNumber: string;
        address: string;
        city: string;
        state: string;
        postalCode: string;
        capacityKg?: number;
        operatingHours?: string;
        contactPhone: string;
        contactEmail?: string;
      };
      recyclerProfile?: {
        facilityName: string;
        certificationNumber: string;
        address: string;
        city: string;
        state: string;
        postalCode: string;
        processingCapacityKg?: number;
        acceptedCategories?: string[];
        contactPhone: string;
        contactEmail?: string;
      };
    },
    meta: RequestMeta
  ) {
    if (input.role === UserRole.ADMIN) {
      throw new ForbiddenError('Admin accounts cannot be created via public registration.');
    }

    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      throw new ConflictError('An account with this email already exists.');
    }

    const passwordHash = await hashPassword(input.password);

    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          fullName: input.fullName,
          phone: input.phone,
          address: input.address,
          city: input.city,
          state: input.state,
          postalCode: input.postalCode,
          role: input.role,
          isActive: true,
        },
      });

      if (input.role === UserRole.ORGANIZATION && input.organizationProfile) {
        const p = input.organizationProfile;
        await tx.organization.create({
          data: {
            userId: user.id,
            companyName: p.companyName,
            registrationNumber: p.registrationNumber,
            taxId: p.taxId,
            industryType: p.industryType,
            eprTargetKg: p.eprTargetKg ?? 0,
            contactEmail: p.contactEmail ?? input.email,
            contactPhone: p.contactPhone ?? input.phone,
            address: p.address,
            city: p.city,
            state: p.state,
            postalCode: p.postalCode,
            approvalStatus: ApprovalStatus.PENDING,
          },
        });
      }

      if (input.role === UserRole.COLLECTION_CENTER && input.collectionCenterProfile) {
        const p = input.collectionCenterProfile;
        await tx.collectionCenter.create({
          data: {
            userId: user.id,
            name: p.name,
            licenseNumber: p.licenseNumber,
            address: p.address,
            city: p.city,
            state: p.state,
            postalCode: p.postalCode,
            capacityKg: p.capacityKg ?? 1000,
            operatingHours: p.operatingHours,
            contactPhone: p.contactPhone,
            contactEmail: p.contactEmail ?? input.email,
            approvalStatus: ApprovalStatus.PENDING,
          },
        });
      }

      if (input.role === UserRole.RECYCLER && input.recyclerProfile) {
        const p = input.recyclerProfile;
        await tx.recycler.create({
          data: {
            userId: user.id,
            facilityName: p.facilityName,
            certificationNumber: p.certificationNumber,
            address: p.address,
            city: p.city,
            state: p.state,
            postalCode: p.postalCode,
            processingCapacityKg: p.processingCapacityKg ?? 5000,
            acceptedCategories: p.acceptedCategories ?? [],
            contactPhone: p.contactPhone,
            contactEmail: p.contactEmail ?? input.email,
            approvalStatus: ApprovalStatus.PENDING,
          },
        });
      }

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'USER_REGISTERED',
          entityType: 'User',
          entityId: user.id,
          details: { role: user.role },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return tx.user.findUniqueOrThrow({
        where: { id: user.id },
        include: {
          organization: true,
          collectionCenter: true,
          recycler: true,
        },
      });
    });

    const token = signJwt({
      sub: createdUser.id,
      email: createdUser.email,
      role: createdUser.role,
    });

    return { user: sanitizeUser(createdUser), token };
  },

  async login(input: { email: string; password: string }, meta: RequestMeta) {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      include: {
        organization: true,
        collectionCenter: true,
        recycler: true,
      },
    });

    if (!user) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    if (!user.isActive) {
      throw new ForbiddenError('Account is deactivated. Please contact support.');
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
      prisma.auditLog.create({
        data: {
          actorId: user.id,
          actorRole: user.role,
          action: 'USER_LOGIN',
          entityType: 'User',
          entityId: user.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
      }),
    ]);

    const token = signJwt({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return { user: sanitizeUser(user), token };
  },

  async getMe(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        organization: true,
        collectionCenter: true,
        recycler: true,
      },
    });

    if (!user) {
      throw new NotFoundError('User not found.');
    }

    return sanitizeUser(user);
  },

  async updateProfile(
    userId: string,
    input: Prisma.UserUpdateInput,
    meta: RequestMeta
  ) {
    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: input,
        include: {
          organization: true,
          collectionCenter: true,
          recycler: true,
        },
      });

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'PROFILE_UPDATED',
          entityType: 'User',
          entityId: user.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return user;
    });

    return sanitizeUser(updated);
  },

  async forgotPassword(email: string, meta: RequestMeta) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      // Prevent account enumeration
      return {
        message: 'If an account with that email exists, a password reset link has been generated.',
      };
    }

    const rawToken = generateSecureToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          resetTokenHash: tokenHash,
          resetTokenExpiresAt: expiresAt,
        },
      });

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'PASSWORD_RESET_REQUESTED',
          entityType: 'User',
          entityId: user.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );
    });

    return {
      message: 'If an account with that email exists, a password reset link has been generated.',
      ...(process.env.NODE_ENV === 'development' ? { devResetToken: rawToken } : {}),
    };
  },

  async resetPassword(token: string, newPassword: string, meta: RequestMeta) {
    const tokenHash = hashToken(token);
    const user = await prisma.user.findFirst({
      where: {
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: { gt: new Date() },
      },
    });

    if (!user) {
      throw new BadRequestError('Invalid or expired password reset token.');
    }

    const newHash = await hashPassword(newPassword);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash: newHash,
          resetTokenHash: null,
          resetTokenExpiresAt: null,
        },
      });

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'PASSWORD_RESET_COMPLETED',
          entityType: 'User',
          entityId: user.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );
    });

    return { message: 'Password has been reset successfully.' };
  },

  async createAdmin(
    input: { email: string; password: string; fullName: string; phone?: string },
    bootstrapSecret: string | null,
    meta: RequestMeta
  ) {
    if (!env.adminBootstrapSecret) {
      throw new ForbiddenError('Admin bootstrap is not configured on this server.');
    }
    if (!bootstrapSecret || bootstrapSecret !== env.adminBootstrapSecret) {
      throw new ForbiddenError('Invalid admin bootstrap secret.');
    }

    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      throw new ConflictError('An account with this email already exists.');
    }

    const passwordHash = await hashPassword(input.password);
    const admin = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          fullName: input.fullName,
          phone: input.phone,
          role: UserRole.ADMIN,
          isActive: true,
          emailVerified: true,
        },
      });

      await auditRepository.create(
        {
          actorId: created.id,
          actorRole: UserRole.ADMIN,
          action: 'ADMIN_ACCOUNT_CREATED',
          entityType: 'User',
          entityId: created.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return created;
    });

    return sanitizeUser(admin);
  },
};
