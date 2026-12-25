import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';

/**
 * Single shared PrismaClient instance.
 *
 * All database access flows through the repository layer, which imports this
 * client. Business logic never talks to Prisma directly — this is what keeps
 * the codebase portable when swapping SQLite for PostgreSQL/Supabase.
 */
export const prisma = new PrismaClient({
  log: env.isProd ? ['error'] : ['warn', 'error'],
});

export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
}
