import crypto from 'node:crypto';
import type { PrismaClient } from '@/lib/generated/prisma/client';

export const ADMIN_SESSION_COOKIE = 'smartgate_session';

export interface AdminSessionPayload {
  id: string;
  username: string;
  role: string;
  exp: number;
}

function getSessionSecret(): string {
  return (
    process.env.AUTH_SECRET?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    'smartgate-default-session-secret'
  );
}

export function signAdminSession(payload: Omit<AdminSessionPayload, 'exp'>, maxAgeSeconds = 60 * 60 * 24 * 7): string {
  const fullPayload: AdminSessionPayload = {
    ...payload,
    exp: Date.now() + maxAgeSeconds * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminSession(token: string | undefined): AdminSessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as AdminSessionPayload;
    if (!parsed.id || !parsed.username || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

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
  const totalAdmins = await prisma.adminUser.count();
  if (totalAdmins === 0) {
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
