import { Prisma } from '@/lib/generated/prisma/client';
import { getPrisma, toAttendanceDto, toStudentDto } from '@/lib/prisma';
import {
  loadAdmissionTracker,
  resolveUniqueAdmissionNumber,
} from '@/lib/admission';
import type { AttendanceRecord, Student } from '@/types/attendance';

function getTodayDateUtc(): Date {
  const todayStr = new Date().toISOString().split('T')[0];
  return new Date(`${todayStr}T00:00:00.000Z`);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rows = Array.isArray(body.students) ? body.students : [];

    if (rows.length === 0) {
      return Response.json(
        { error: 'Please provide at least one student record to upload.' },
        { status: 400 }
      );
    }

    const prisma = getPrisma();
    const todayDate = getTodayDateUtc();
    const todayStr = todayDate.toISOString().split('T')[0];
    const currentYear = new Date().getFullYear();
    const ts = Date.now();

    const sanitized = rows
      .map((item: Record<string, unknown>, i: number) => {
        const rawUid = String(item.nfcCardUid || '')
          .trim()
          .toUpperCase();
        return {
          id: String(item.id || `std-${ts}-${i}`),
          admissionNumber: String(item.admissionNumber || '')
            .trim()
            .toUpperCase(),
          fullName: String(item.fullName || '').trim(),
          className: String(item.className || 'Primary 1').trim(),
          parentName: String(item.parentName || '').trim(),
          parentPhone: String(item.parentPhone || '').trim(),
          nfcCardUid: rawUid || null,
          gender: item.gender === 'F' ? 'F' : 'M',
        };
      })
      .filter((row: { fullName: string }) => Boolean(row.fullName));

    if (sanitized.length === 0) {
      return Response.json(
        {
          error:
            'No valid student rows found. Ensure each row has a Child Name / Full Name.',
        },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const createdStudents: Student[] = [];
      const createdAttendance: AttendanceRecord[] = [];
      const tracker = await loadAdmissionTracker(tx, currentYear);

      for (const row of sanitized) {
        const admissionNumber = resolveUniqueAdmissionNumber(
          row.admissionNumber,
          tracker
        );

        const studentRow = await tx.student.create({
          data: {
            id: row.id,
            admissionNumber,
            fullName: row.fullName,
            className: row.className,
            parentName: row.parentName,
            parentPhone: row.parentPhone,
            ...(row.nfcCardUid ? { nfcCardUid: row.nfcCardUid } : {}),
            gender: row.gender,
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

        createdStudents.push(toStudentDto(studentRow));

        const attendanceRow = await tx.attendanceRecord.upsert({
          where: {
            studentId_attendanceDate: {
              studentId: studentRow.id,
              attendanceDate: todayDate,
            },
          },
          update: {},
          create: {
            id: `att-${studentRow.id}-${todayStr}`,
            studentId: studentRow.id,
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

        createdAttendance.push(toAttendanceDto(attendanceRow));
      }

      return { createdStudents, createdAttendance };
    });

    return Response.json(
      {
        students: result.createdStudents,
        attendance: result.createdAttendance,
        count: result.createdStudents.length,
        message: `${result.createdStudents.length} student${result.createdStudents.length === 1 ? '' : 's'} uploaded successfully.`,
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
            'Duplicate NFC Card UID detected in upload batch. Each assigned NFC Card UID must be unique.',
        },
        { status: 409 }
      );
    }

    const message =
      error instanceof Error ? error.message : 'Failed to bulk upload students';
    return Response.json({ error: message }, { status: 500 });
  }
}
