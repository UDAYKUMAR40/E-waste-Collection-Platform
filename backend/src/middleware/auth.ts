import { NextRequest } from 'next/server';
import { ApprovalStatus, UserRole } from '@prisma/client';
import { extractAuthToken } from '@/lib/cookies';
import { verifyJwt } from '@/lib/jwt';
import { ForbiddenError, UnauthorizedError } from '@/lib/errors';
import { prisma } from '@/lib/prisma';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  organizationId?: string;
  organizationApproval?: ApprovalStatus;
  collectionCenterId?: string;
  collectionCenterApproval?: ApprovalStatus;
  recyclerId?: string;
  recyclerApproval?: ApprovalStatus;
}

export interface RequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
}

export function getRequestMeta(request: NextRequest): RequestMeta {
  const forwarded = request.headers.get('x-forwarded-for');
  const ipAddress = forwarded ? forwarded.split(',')[0].trim() : null;
  const userAgent = request.headers.get('user-agent');
  return { ipAddress, userAgent };
}

export async function authenticateRequest(request: NextRequest): Promise<AuthenticatedUser> {
  const token = extractAuthToken(request);
  if (!token) {
    throw new UnauthorizedError('Authentication token is missing.');
  }

  let payload;
  try {
    payload = verifyJwt(token);
  } catch {
    throw new UnauthorizedError('Invalid or expired authentication token.');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      isActive: true,
      organization: { select: { id: true, approvalStatus: true } },
      collectionCenter: { select: { id: true, approvalStatus: true } },
      recycler: { select: { id: true, approvalStatus: true } },
    },
  });

  if (!user) {
    throw new UnauthorizedError('User account no longer exists.');
  }

  if (!user.isActive) {
    throw new ForbiddenError('Your account has been deactivated. Contact an administrator.');
  }

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    isActive: user.isActive,
    organizationId: user.organization?.id,
    organizationApproval: user.organization?.approvalStatus,
    collectionCenterId: user.collectionCenter?.id,
    collectionCenterApproval: user.collectionCenter?.approvalStatus,
    recyclerId: user.recycler?.id,
    recyclerApproval: user.recycler?.approvalStatus,
  };
}

export function requireRole(user: AuthenticatedUser, allowedRoles: UserRole[]): void {
  if (!allowedRoles.includes(user.role)) {
    throw new ForbiddenError(
      `Access denied. Required role: ${allowedRoles.join(' or ')}.`
    );
  }
}

export function requireApprovedEntity(user: AuthenticatedUser): void {
  if (user.role === UserRole.COLLECTION_CENTER) {
    if (!user.collectionCenterId || user.collectionCenterApproval !== ApprovalStatus.APPROVED) {
      throw new ForbiddenError('Your collection center account is pending admin approval.');
    }
  } else if (user.role === UserRole.RECYCLER) {
    if (!user.recyclerId || user.recyclerApproval !== ApprovalStatus.APPROVED) {
      throw new ForbiddenError('Your recycler account is pending admin approval.');
    }
  } else if (user.role === UserRole.ORGANIZATION) {
    if (!user.organizationId || user.organizationApproval !== ApprovalStatus.APPROVED) {
      throw new ForbiddenError('Your organization account is pending admin approval.');
    }
  }
}
