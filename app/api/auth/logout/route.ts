import { cookies } from 'next/headers';
import { ADMIN_SESSION_COOKIE } from '@/lib/auth';

export async function POST() {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(ADMIN_SESSION_COOKIE);

    return Response.json({
      ok: true,
      message: 'You have been signed out of the admin portal.',
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to sign out.';
    return Response.json({ error: message }, { status: 500 });
  }
}
