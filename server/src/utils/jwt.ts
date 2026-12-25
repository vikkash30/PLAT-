import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import type { Role } from '../domain/constants';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: Role;
}

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  return jwt.verify(token, env.jwtSecret) as AuthTokenPayload;
}

/** Extracts a bearer token from an Authorization header value. */
export function extractBearer(header?: string | null): string | null {
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token;
}
