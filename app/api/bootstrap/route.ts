import { connection } from 'next/server';
import { ensureDbReady } from '@/lib/db';
import { getPrisma, toAttendanceDto, toStudentDto } from '@/lib/prisma';

export async function GET() {
  await connection();
  try {
    await ensureDbReady();
    const prisma = getPrisma();
    const todayStr = new Date().toISOString().split('T')[0];
    const todayDate = new Date(`${todayStr}T00:00:00.000Z`);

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

    if (studentRows.length > 0) {
      await prisma.attendanceRecord.createMany({
        data: studentRows.map((s) => ({
          id: `att-${s.id}-${todayStr}`,
          studentId: s.id,
          attendanceDate: todayDate,
          signInStatus: 'not_scanned',
          campusStatus: 'absent',
          whatsAppStatus: 'pending',
        })),
        skipDuplicates: true,
      });
    }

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
