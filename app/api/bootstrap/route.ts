import { connection } from 'next/server';
import { ensureDbReady } from '@/lib/db';
import { getPrisma, toAttendanceDto, toStudentDto } from '@/lib/prisma';
import { getLagosTodayUtc } from '@/lib/whatsapp';

export async function GET() {
  await connection();
  try {
    await ensureDbReady();
    const prisma = getPrisma();
    const { todayDate } = getLagosTodayUtc();

    const studentRows = await prisma.student.findMany({
      select: {
        id: true,
        admissionNumber: true,
        fullName: true,
        className: true,
        parentName: true,
        parentPhone: true,
        nfcCardUid: true,
        gender: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });

    const attendanceRows = await prisma.attendanceRecord.findMany({
      where: { attendanceDate: todayDate },
      select: {
        id: true,
        studentId: true,
        attendanceDate: true,
        timeIn: true,
        timeInRaw: true,
        signInStatus: true,
        timeOut: true,
        timeOutRaw: true,
        campusStatus: true,
        whatsAppStatus: true,
        lastMessagePreview: true,
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
    });

    return Response.json({
      students: studentRows.map(toStudentDto),
      attendance: attendanceRows.map(toAttendanceDto),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load attendance data';
    return Response.json({ error: message }, { status: 500 });
  }
}
