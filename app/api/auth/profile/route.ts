import { cookies } from 'next/headers';
import { connection, type NextRequest } from 'next/server';
import { getPrisma } from '@/lib/prisma';
import {
  ADMIN_SESSION_COOKIE,
  ensureAdminSeeded,
  hashPassword,
  signAdminSession,
  verifyAdminSession,
  verifyPassword,
} from '@/lib/auth';

export async function GET(request: NextRequest) {
  await connection();
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    const session = verifyAdminSession(sessionToken);

    const { searchParams } = new URL(request.url);
    const fallbackId = searchParams.get('id')?.trim();
    const fallbackUsername = searchParams.get('username')?.trim();

    const prisma = getPrisma();
    await ensureAdminSeeded(prisma);

    let admin = null;
    if (session?.id) {
      admin = await prisma.adminUser.findUnique({
        where: { id: session.id },
        select: { id: true, username: true, role: true, createdAt: true },
      });
    } else if (fallbackId) {
      admin = await prisma.adminUser.findUnique({
        where: { id: fallbackId },
        select: { id: true, username: true, role: true, createdAt: true },
      });
    } else if (fallbackUsername) {
      admin = await prisma.adminUser.findUnique({
        where: { username: fallbackUsername },
        select: { id: true, username: true, role: true, createdAt: true },
      });
    }

    if (!admin) {
      return Response.json(
        { error: 'Admin profile not found.' },
        { status: 404 }
      );
    }

    return Response.json({
      ok: true,
      user: {
        id: admin.id,
        username: admin.username,
        role: admin.role,
        createdAt: admin.createdAt.toISOString(),
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load profile.';
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      id?: string;
      currentUsername?: string;
      username?: string;
      role?: string;
      currentPassword?: string;
      newPassword?: string;
    };

    const nextUsername = String(body.username || '').trim();
    const nextRole = String(body.role || '').trim();
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');

    if (!nextUsername) {
      return Response.json(
        { error: 'Username cannot be empty.' },
        { status: 400 }
      );
    }

    if (!nextRole) {
      return Response.json(
        { error: 'Role title cannot be empty.' },
        { status: 400 }
      );
    }

    if (newPassword && newPassword.length < 6) {
      return Response.json(
        { error: 'New password must be at least 6 characters.' },
        { status: 400 }
      );
    }

    const cookieStore = await cookies();
    const sessionToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    const session = verifyAdminSession(sessionToken);

    const prisma = getPrisma();
    await ensureAdminSeeded(prisma);

    const lookupId = session?.id || body.id?.trim();
    const lookupUsername = session?.username || body.currentUsername?.trim();

    let existingAdmin = null;
    if (lookupId) {
      existingAdmin = await prisma.adminUser.findUnique({
        where: { id: lookupId },
        select: { id: true, username: true, passwordHash: true, role: true },
      });
    } else if (lookupUsername) {
      existingAdmin = await prisma.adminUser.findUnique({
        where: { username: lookupUsername },
        select: { id: true, username: true, passwordHash: true, role: true },
      });
    }

    if (!existingAdmin) {
      return Response.json(
        { error: 'Admin account not found. Please sign in again.' },
        { status: 404 }
      );
    }

    if (nextUsername !== existingAdmin.username) {
      const conflict = await prisma.adminUser.findUnique({
        where: { username: nextUsername },
        select: { id: true },
      });
      if (conflict && conflict.id !== existingAdmin.id) {
        return Response.json(
          { error: `Username "${nextUsername}" is already taken.` },
          { status: 409 }
        );
      }
    }

    let nextPasswordHash: string | undefined;
    if (newPassword) {
      if (!currentPassword) {
        return Response.json(
          { error: 'Please enter your current password to set a new password.' },
          { status: 400 }
        );
      }
      if (!verifyPassword(currentPassword, existingAdmin.passwordHash)) {
        return Response.json(
          { error: 'Current password is incorrect.' },
          { status: 401 }
        );
      }
      nextPasswordHash = hashPassword(newPassword);
    }

    const updated = await prisma.adminUser.update({
      where: { id: existingAdmin.id },
      data: {
        username: nextUsername,
        role: nextRole,
        ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
      },
      select: {
        id: true,
        username: true,
        role: true,
        createdAt: true,
      },
    });

    const refreshedToken = signAdminSession({
      id: updated.id,
      username: updated.username,
      role: updated.role,
    });

    cookieStore.set(ADMIN_SESSION_COOKIE, refreshedToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 7,
    });

    return Response.json({
      ok: true,
      user: {
        id: updated.id,
        username: updated.username,
        role: updated.role,
        createdAt: updated.createdAt.toISOString(),
      },
      message: newPassword
        ? `Profile and password updated for ${updated.username}.`
        : `Profile settings updated for ${updated.username}.`,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Failed to update profile settings.';
    return Response.json({ error: message }, { status: 500 });
  }
}
