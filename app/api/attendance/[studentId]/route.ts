import { after, type NextRequest } from 'next/server';
import { getPrisma, toAttendanceDto, toStudentDto } from '@/lib/prisma';
import {
  buildCustomWhatsAppMessage,
  forwardWhatsAppNotification,
} from '@/lib/whatsapp';

const SCHOOL_TIMEZONE = 'Africa/Lagos';

function getLagosParts(dateObj: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: SCHOOL_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(dateObj);

  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }

  return {
    year: map.year || String(dateObj.getUTCFullYear()),
    month: map.month || String(dateObj.getUTCMonth() + 1).padStart(2, '0'),
    day: map.day || String(dateObj.getUTCDate()).padStart(2, '0'),
    hour24: Number(map.hour === '24' ? '0' : map.hour || '0'),
    minute: Number(map.minute || '0'),
  };
}

function formatTableTime(dateObj: Date): string {
  const { hour24, minute } = getLagosParts(dateObj);
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${suffix}`;
}

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<'/api/attendance/[studentId]'>
) {
  try {
    const { studentId } = await ctx.params;
    const body = await request.json();
    const status = body.status as
      | 'on_time'
      | 'late'
      | 'checked_out'
      | 'not_scanned';

    if (!['on_time', 'late', 'checked_out', 'not_scanned'].includes(status)) {
      return Response.json({ error: 'Invalid status value.' }, { status: 400 });
    }

    const prisma = getPrisma();
    const studentRow = await prisma.student.findUnique({
      where: { id: studentId },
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

    if (!studentRow) {
      return Response.json({ error: 'Student not found.' }, { status: 404 });
    }

    const student = toStudentDto(studentRow);
    const now = new Date();
    const { year, month, day } = getLagosParts(now);
    const todayStr = `${year}-${month}-${day}`;
    const todayDate = new Date(`${todayStr}T00:00:00.000Z`);
    const dateFormatted = `${day}/${month}/${year}`;
    const timeFormatted = formatTableTime(now);

    const existingRow = await prisma.attendanceRecord.findUnique({
      where: {
        studentId_attendanceDate: {
          studentId,
          attendanceDate: todayDate,
        },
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

    const existing = existingRow ? toAttendanceDto(existingRow) : null;

    let timeIn: string | null = null;
    let timeInRaw: string | null = null;
    let signInStatus = 'not_scanned';
    let timeOut: string | null = null;
    let timeOutRaw: string | null = null;
    let campusStatus = 'absent';
    let whatsappStatus = 'pending';
    let preview: string | null = null;
    let backgroundDispatch:
      | {
          type: 'sign_in' | 'sign_out';
          timeFormatted: string;
          punctualityStatus?: 'on_time' | 'late';
        }
      | null = null;

    if (status === 'checked_out') {
      timeIn = existing?.timeIn || timeFormatted;
      timeInRaw = existing?.timeInRaw || now.toISOString();
      signInStatus =
        existing?.signInStatus && existing.signInStatus !== 'not_scanned'
          ? existing.signInStatus
          : 'on_time';
      timeOut = existing?.timeOut || timeFormatted;
      timeOutRaw = existing?.timeOutRaw || now.toISOString();
      campusStatus = 'checked_out';

      preview = buildCustomWhatsAppMessage({
        type: 'sign_out',
        student,
        timeFormatted: timeOut,
        dateFormatted,
      });
      backgroundDispatch = {
        type: 'sign_out',
        timeFormatted: timeOut,
      };
    } else if (status === 'on_time' || status === 'late') {
      timeIn = existing?.timeIn || timeFormatted;
      timeInRaw = existing?.timeInRaw || now.toISOString();
      signInStatus = status;
      campusStatus = 'in_school';

      preview = buildCustomWhatsAppMessage({
        type: 'sign_in',
        student,
        timeFormatted: timeIn,
        dateFormatted,
        punctualityStatus: status,
      });
      backgroundDispatch = {
        type: 'sign_in',
        timeFormatted: timeIn,
        punctualityStatus: status,
      };
    }

    const savedRow = await prisma.attendanceRecord.upsert({
      where: {
        studentId_attendanceDate: {
          studentId,
          attendanceDate: todayDate,
        },
      },
      update: {
        timeIn,
        timeInRaw,
        signInStatus,
        timeOut,
        timeOutRaw,
        campusStatus,
        whatsAppStatus: whatsappStatus,
        lastMessagePreview: preview,
      },
      create: {
        id: existing ? existing.id : `att-${studentId}-${todayStr}`,
        studentId,
        attendanceDate: todayDate,
        timeIn,
        timeInRaw,
        signInStatus,
        timeOut,
        timeOutRaw,
        campusStatus,
        whatsAppStatus: whatsappStatus,
        lastMessagePreview: preview,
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

    const savedRecord = toAttendanceDto(savedRow);

    if (backgroundDispatch) {
      const dispatchPayload = backgroundDispatch;
      after(async () => {
        try {
          const { whatsAppStatus } = await forwardWhatsAppNotification({
            type: dispatchPayload.type,
            student,
            timeFormatted: dispatchPayload.timeFormatted,
            dateFormatted,
            punctualityStatus: dispatchPayload.punctualityStatus,
          });
          await prisma.attendanceRecord.update({
            where: { id: savedRecord.id },
            data: { whatsAppStatus },
          });
        } catch (err) {
          console.error('Background WhatsApp manual update dispatch failed:', err);
        }
      });
    }

    return Response.json({
      record: savedRecord,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Failed to update attendance status';
    return Response.json({ error: message }, { status: 500 });
  }
}
