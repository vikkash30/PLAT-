import { prisma } from '../db/prisma';
import type { Role } from '../domain/constants';
import type { StaffUser, StaffUserWithSecret } from '../domain/types';

/** Data-access for staff accounts. The only module that reads password hashes. */

type UserRecord = {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  passwordHash: string;
};

const toUser = (r: UserRecord): StaffUser => ({
  id: r.id,
  email: r.email,
  name: r.name,
  role: r.role as Role,
  isActive: r.isActive,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});

export interface CreateUserInput {
  email: string;
  name: string;
  passwordHash: string;
  role: Role;
}

export const userRepository = {
  async findByEmail(email: string): Promise<StaffUserWithSecret | null> {
    const r = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!r) return null;
    return { ...toUser(r), passwordHash: r.passwordHash };
  },

  async findById(id: string): Promise<StaffUser | null> {
    const r = await prisma.user.findUnique({ where: { id } });
    return r ? toUser(r) : null;
  },

  async create(input: CreateUserInput): Promise<StaffUser> {
    const r = await prisma.user.create({
      data: { ...input, email: input.email.toLowerCase() },
    });
    return toUser(r);
  },

  async update(
    id: string,
    data: Partial<{ name: string; role: Role; isActive: boolean; passwordHash: string }>,
  ): Promise<StaffUser> {
    const r = await prisma.user.update({ where: { id }, data });
    return toUser(r);
  },

  async list(): Promise<StaffUser[]> {
    const rows = await prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
    return rows.map(toUser);
  },
};
