import { cookies } from 'next/headers';
import { getPrisma } from '@/lib/prisma';
import {
  ADMIN_SESSION_COOKIE,
  ensureAdminSeeded,
  signAdminSession,
  verifyPassword,
} from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = String(body.username || '').trim();
    const password = String(body.password || '');
    const rememberMe = body.rememberMe !== false;

    if (!username || !password) {
      return Response.json(
        { error: 'Username and password are required.' },
        { status: 400 }
      );
    }

    const prisma = getPrisma();
    await ensureAdminSeeded(prisma);

    const admin = await prisma.adminUser.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        passwordHash: true,
        role: true,
      },
    });

    if (!admin || !verifyPassword(password, admin.passwordHash)) {
      return Response.json(
        { error: 'Invalid username or password.' },
        { status: 401 }
      );
    }

    const maxAgeSeconds = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
    const token = signAdminSession(
      {
        id: admin.id,
        username: admin.username,
        role: admin.role,
      },
      maxAgeSeconds
    );

    const cookieStore = await cookies();
    cookieStore.set(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      maxAge: maxAgeSeconds,
    });

    return Response.json({
      ok: true,
      user: {
        id: admin.id,
        username: admin.username,
        role: admin.role,
      },
      message: `Welcome back, ${admin.username}! Opening Seed of Glory Attendance Dashboard...`,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to sign in.';
    return Response.json({ error: message }, { status: 500 });
  }
}
