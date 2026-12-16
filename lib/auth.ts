import crypto from 'node:crypto';
import type { PrismaClient } from '@/lib/generated/prisma/client';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;

  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  const keyBuffer = Buffer.from(keyHex, 'hex');
  if (derivedBuffer.length !== keyBuffer.length) return false;

  return crypto.timingSafeEqual(derivedBuffer, keyBuffer);
}

export async function ensureAdminSeeded(prisma: PrismaClient): Promise<void> {
  const existing = await prisma.adminUser.findUnique({
    where: { username: 'admin' },
    select: { id: true },
  });

  if (!existing) {
    await prisma.adminUser.create({
      data: {
        id: 'admin-default',
        username: 'admin',
        passwordHash: hashPassword('12345678'),
        role: 'admin',
      },
    });
  }
}
