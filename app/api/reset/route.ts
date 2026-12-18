import { getPrisma } from '@/lib/prisma';
import { clearAllRecentScanDedupe } from '@/lib/whatsapp';

export async function POST() {
  try {
    const prisma = getPrisma();
    await prisma.attendanceRecord.deleteMany();
    clearAllRecentScanDedupe();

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
