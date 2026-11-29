import jwt, { SignOptions } from 'jsonwebtoken';
import { UserRole } from '@prisma/client';
import { env } from './env';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export function signJwt(payload: JwtPayload): string {
  const options: SignOptions = {
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.jwtSecret, options);
}

export function verifyJwt(token: string): JwtPayload {
  const decoded = jwt.verify(token, env.jwtSecret);
  if (typeof decoded === 'string' || !decoded.sub || !decoded.role || !decoded.email) {
    throw new Error('Invalid token payload');
  }
  return {
    sub: decoded.sub,
    email: String(decoded.email),
    role: decoded.role as UserRole,
  };
}
