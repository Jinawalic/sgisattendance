import { getPrisma } from '@/lib/prisma';
import { ensureAdminSeeded, verifyPassword } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = String(body.username || '').trim();
    const password = String(body.password || '');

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
