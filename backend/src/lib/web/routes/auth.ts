import { z } from 'zod';
import { ApprovalStatus, UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { authService } from '@/services/auth.service';
import { auditRepository } from '@/repositories/audit.repository';
import { AppError } from '@/lib/errors';
import { hashPassword, verifyPassword } from '@/lib/password';
import { web, ok, parseBody } from '../http';
import { ROLE_FROM_WEB, loadUser, webUser, webUserStatus } from '../mappers';
import { getSettings } from '../settings';

const loginBody = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

// POST /auth/login -> { token, user }. The token is sent back by the frontend as "Authorization: Bearer".
web.public('POST', '/auth/login', async (ctx) => {
  const input = await parseBody(ctx, loginBody);
  const { user, token } = await authService.login(input, ctx.meta);
  const full = await loadUser(user.id);
  const status = webUserStatus(full);
  if (status === 'Pending') {
    throw new AppError('Your account is awaiting administrator approval.', 403, 'ACCOUNT_PENDING');
  }
  if (status === 'Suspended') {
    throw new AppError('Your account is suspended or was rejected. Please contact support.', 403, 'ACCOUNT_SUSPENDED');
  }
  return ok(ctx.request, { token, user: webUser(full) });
});

const registerBody = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name').max(120),
    email: z.string().trim().email('Enter a valid email address').toLowerCase(),
    phone: z.string().trim().min(7, 'Enter a valid phone number').max(20).optional(),
    role: z.enum(['citizen', 'center', 'recycler', 'organization']).default('citizen'),
    password: z.string().min(8, 'Use at least 8 characters').max(128),
    confirmPassword: z.string().optional(),
    // Extra details required for centers, recyclers and organizations
    registrationId: z.string().trim().min(2).max(100).optional(),
    address: z.string().trim().min(3).max(255).optional(),
    city: z.string().trim().min(2).max(100).optional(),
    state: z.string().trim().min(2).max(100).optional(),
    postalCode: z.string().trim().min(3).max(20).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.confirmPassword !== undefined && v.confirmPassword !== v.password) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['confirmPassword'], message: 'Passwords do not match' });
    }
    if (v.role !== 'citizen') {
      for (const f of ['registrationId', 'address', 'city', 'state', 'postalCode', 'phone'] as const) {
        if (!v[f]) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [f], message: `${f} is required for this role` });
      }
    }
  });

// POST /auth/register -> { user }. No token: the user logs in afterwards.
web.public('POST', '/auth/register', async (ctx) => {
  const settings = await getSettings();
  if (!settings.allowRegistrations) {
    throw new AppError('New registrations are currently disabled.', 403, 'REGISTRATIONS_CLOSED');
  }
  const v = await parseBody(ctx, registerBody);
  const role = ROLE_FROM_WEB[v.role];
  const common = {
    address: v.address ?? '',
    city: v.city ?? '',
    state: v.state ?? '',
    postalCode: v.postalCode ?? '',
  };

  const created = await authService.register(
    {
      email: v.email,
      password: v.password,
      fullName: v.name,
      phone: v.phone,
      address: v.address,
      city: v.city,
      state: v.state,
      postalCode: v.postalCode,
      role,
      ...(role === UserRole.ORGANIZATION
        ? {
            organizationProfile: {
              companyName: v.name,
              registrationNumber: v.registrationId!,
              contactEmail: v.email,
              contactPhone: v.phone,
              ...common,
            },
          }
        : {}),
      ...(role === UserRole.COLLECTION_CENTER
        ? {
            collectionCenterProfile: {
              name: v.name,
              licenseNumber: v.registrationId!,
              contactPhone: v.phone!,
              contactEmail: v.email,
              ...common,
            },
          }
        : {}),
      ...(role === UserRole.RECYCLER
        ? {
            recyclerProfile: {
              facilityName: v.name,
              certificationNumber: v.registrationId!,
              contactPhone: v.phone!,
              contactEmail: v.email,
              ...common,
            },
          }
        : {}),
    },
    ctx.meta
  );

  if (role === UserRole.COLLECTION_CENTER && settings.autoApproveCenters) {
    await prisma.collectionCenter.updateMany({
      where: { userId: created.user.id },
      data: { approvalStatus: ApprovalStatus.APPROVED, approvedAt: new Date() },
    });
  }

  const full = await loadUser(created.user.id);
  return ok(ctx.request, { user: webUser(full) }, 201);
});

const forgotBody = z.object({ email: z.string().trim().email('Enter a valid email address').toLowerCase() });

web.public('POST', '/auth/forgot-password', async (ctx) => {
  const { email } = await parseBody(ctx, forgotBody);
  await authService.forgotPassword(email, ctx.meta);
  return ok(ctx.request, { message: 'If this email is registered, a reset link has been sent.' });
});

web.any('GET', '/auth/me', async (ctx) => {
  return ok(ctx.request, { user: webUser(await loadUser(ctx.user.id)) });
});

// Tokens are stateless (Bearer), so logging out only needs the frontend to drop its token.
web.any('POST', '/auth/logout', async (ctx) => {
  await auditRepository.create({
    actorId: ctx.user.id,
    actorRole: ctx.user.role,
    action: 'USER_LOGOUT',
    entityType: 'User',
    entityId: ctx.user.id,
    ipAddress: ctx.meta.ipAddress,
    userAgent: ctx.meta.userAgent,
  });
  return ok(ctx.request, {});
});

// ---------------------------------------------------------------- profile
web.any('GET', '/users/profile', async (ctx) => {
  return ok(ctx.request, webUser(await loadUser(ctx.user.id)));
});

const profileBody = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(120),
  phone: z.string().trim().min(7, 'Enter a valid phone number').max(20).optional().or(z.literal('')),
  address: z.string().trim().max(255).optional(),
});

web.any('PUT', '/users/profile', async (ctx) => {
  const v = await parseBody(ctx, profileBody);
  await prisma.user.update({
    where: { id: ctx.user.id },
    data: {
      fullName: v.name,
      ...(v.phone !== undefined ? { phone: v.phone || null } : {}),
      ...(v.address !== undefined ? { address: v.address || null } : {}),
    },
  });
  await auditRepository.create({
    actorId: ctx.user.id,
    actorRole: ctx.user.role,
    action: 'PROFILE_UPDATED',
    entityType: 'User',
    entityId: ctx.user.id,
    ipAddress: ctx.meta.ipAddress,
    userAgent: ctx.meta.userAgent,
  });
  return ok(ctx.request, webUser(await loadUser(ctx.user.id)));
});

const passwordBody = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: z.string().min(8, 'Use at least 8 characters').max(128),
});

web.any('PUT', '/users/change-password', async (ctx) => {
  const v = await parseBody(ctx, passwordBody);
  const row = await prisma.user.findUniqueOrThrow({ where: { id: ctx.user.id } });
  if (!(await verifyPassword(v.currentPassword, row.passwordHash))) {
    throw new AppError('Your current password is incorrect.', 400, 'INVALID_CREDENTIALS');
  }
  await prisma.user.update({
    where: { id: ctx.user.id },
    data: { passwordHash: await hashPassword(v.newPassword) },
  });
  await auditRepository.create({
    actorId: ctx.user.id,
    actorRole: ctx.user.role,
    action: 'PASSWORD_CHANGED',
    entityType: 'User',
    entityId: ctx.user.id,
    ipAddress: ctx.meta.ipAddress,
    userAgent: ctx.meta.userAgent,
  });
  return ok(ctx.request, { message: 'Password updated.' });
});
