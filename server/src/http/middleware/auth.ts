import type { NextFunction, Request, Response } from 'express';
import { Role } from '../../domain/constants';
import { forbidden, unauthorized } from '../../domain/errors';
import { extractBearer, verifyAuthToken, type AuthTokenPayload } from '../../utils/jwt';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      staff?: AuthTokenPayload;
    }
  }
}

/** Rejects the request unless a valid staff JWT is present. */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractBearer(req.headers.authorization);
  if (!token) return next(unauthorized());
  try {
    req.staff = verifyAuthToken(token);
    return next();
  } catch {
    return next(unauthorized('Your session has expired. Please sign in again.'));
  }
}

/** Restricts a route to the given roles (used in addition to requireAuth). */
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.staff) return next(unauthorized());
    if (!roles.includes(req.staff.role)) return next(forbidden());
    return next();
  };
}
