/**
 * Application-level error with an HTTP status code.
 * Thrown by services/middleware and translated to a JSON response in one place.
 */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (msg: string, code?: string) => new AppError(400, msg, code);
export const unauthorized = (msg = 'Authentication required', code?: string) =>
  new AppError(401, msg, code);
export const forbidden = (msg = 'You do not have access to this resource', code?: string) =>
  new AppError(403, msg, code);
export const notFound = (msg = 'Resource not found', code?: string) => new AppError(404, msg, code);
export const conflict = (msg: string, code?: string) => new AppError(409, msg, code);
