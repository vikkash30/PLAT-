import bcrypt from 'bcryptjs';
import { unauthorized } from '../domain/errors';
import type { StaffUser } from '../domain/types';
import { userRepository } from '../repositories/userRepository';
import { signAuthToken } from '../utils/jwt';

export interface LoginResult {
  token: string;
  user: StaffUser;
}

/**
 * Staff authentication. Passwords are verified against bcrypt hashes; the
 * resulting JWT carries the role used for downstream authorisation.
 */
export const authService = {
  async login(email: string, password: string): Promise<LoginResult> {
    const record = await userRepository.findByEmail(email);
    // Same message for "unknown user" and "bad password" to avoid user probing.
    if (!record || !record.isActive) throw unauthorized('Invalid email or password');

    const ok = await bcrypt.compare(password, record.passwordHash);
    if (!ok) throw unauthorized('Invalid email or password');

    const token = signAuthToken({
      sub: record.id,
      email: record.email,
      name: record.name,
      role: record.role,
    });

    const { passwordHash: _ignored, ...user } = record;
    return { token, user };
  },

  async me(userId: string): Promise<StaffUser> {
    const user = await userRepository.findById(userId);
    if (!user || !user.isActive) throw unauthorized('Account no longer active');
    return user;
  },

  async hashPassword(plain: string): Promise<string> {
    return bcrypt.hash(plain, 10);
  },
};
