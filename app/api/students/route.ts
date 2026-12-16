import { connection } from 'next/server';
import { Prisma } from '@/lib/generated/prisma/client';
import { getPrisma, toAttendanceDto, toStudentDto } from '@/lib/prisma';
import {
  loadAdmissionTracker,
  resolveUniqueAdmissionNumber,
} from '@/lib/admission';

function getTodayDateUtc(): Date {
  const todayStr = new Date().toISOString().split('T')[0];
  return new Date(`${todayStr}T00:00:00.000Z`);
}

export async function GET() {
  await connection();
  try {
    const prisma = getPrisma();
    const rows = await prisma.student.findMany({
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

    return Response.json({ students: rows.map(toStudentDto) });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to fetch students';
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const id = String(
      body.id || `std-${Date.now()}-${Math.floor(Math.random() * 1000)}`
    );
    const rawAdmission = String(body.admissionNumber || '')
      .trim()
      .toUpperCase();
    const fullName = String(body.fullName || '').trim();
    const className = String(body.className || 'Primary 1').trim();
    const parentName = String(body.parentName || '').trim();
    const parentPhone = String(body.parentPhone || '').trim();
    const rawNfcUid = String(body.nfcCardUid || '')
      .trim()
      .toUpperCase();
    const nfcCardUid = rawNfcUid || null;
    const gender = body.gender === 'F' ? 'F' : 'M';

    if (!fullName) {
      return Response.json(
        { error: 'Full name is required.' },
        { status: 400 }
      );
    }

    const prisma = getPrisma();
    const todayDate = getTodayDateUtc();
    const todayStr = todayDate.toISOString().split('T')[0];

    const result = await prisma.$transaction(async (tx) => {
      const tracker = await loadAdmissionTracker(tx);
      const admissionNumber = resolveUniqueAdmissionNumber(rawAdmission, tracker);

      const student = await tx.student.create({
        data: {
          id,
          admissionNumber,
          fullName,
          className,
          parentName,
          parentPhone,
          ...(nfcCardUid ? { nfcCardUid } : {}),
          gender,
        },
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
      });

      const attendance = await tx.attendanceRecord.upsert({
        where: {
          studentId_attendanceDate: {
            studentId: student.id,
            attendanceDate: todayDate,
          },
        },
        update: {},
        create: {
          id: `att-${student.id}-${todayStr}`,
          studentId: student.id,
          attendanceDate: todayDate,
          signInStatus: 'not_scanned',
          campusStatus: 'absent',
          whatsAppStatus: 'pending',
        },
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
      });

      return { student, attendance };
    });

    return Response.json(
      {
        student: toStudentDto(result.student),
        attendance: toAttendanceDto(result.attendance),
        message: `${result.student.fullName} (${result.student.admissionNumber}) enrolled successfully.`,
      },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return Response.json(
        {
          error:
            'A student with this NFC Card UID already exists.',
        },
        { status: 409 }
      );
    }

    const message =
      error instanceof Error ? error.message : 'Failed to enroll student';
    return Response.json({ error: message }, { status: 500 });
  }
}
