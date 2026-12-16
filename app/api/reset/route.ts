import { getPrisma } from '@/lib/prisma';

export async function POST() {
  try {
    const prisma = getPrisma();
    await prisma.attendanceRecord.deleteMany();

    return Response.json({
      students: [],
      attendance: [],
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to reset attendance';
    return Response.json({ error: message }, { status: 500 });
  }
}
