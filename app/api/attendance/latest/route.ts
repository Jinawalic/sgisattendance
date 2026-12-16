import { connection, NextRequest } from 'next/server';
import { getPrisma, toAttendanceDto, toStudentDto } from '@/lib/prisma';
import {
  buildCustomWhatsAppMessage,
  buildWhatsAppForwardUrl,
  normalizeWhatsAppPhone,
} from '@/lib/whatsapp';
import type { WhatsAppDeliveryInfo } from '@/types/attendance';

const SCHOOL_TIMEZONE = 'Africa/Lagos';

function formatLagosTime(dateObj: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: SCHOOL_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(dateObj);

  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }

  const hour24 = Number(map.hour === '24' ? '0' : map.hour || '0');
  const minute = map.minute || '00';
  const suffix = hour24 >= 12 ? 'pm' : 'am';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minute}${suffix}`;
}

function formatLagosDate(dateObj: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: SCHOOL_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dateObj);

  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }

  return `${map.day || '01'}/${map.month || '01'}/${map.year || dateObj.getUTCFullYear()}`;
}

export async function GET(request: NextRequest) {
  await connection();
  try {
    const { searchParams } = new URL(request.url);
    const studentId = searchParams.get('studentId')?.trim();
    const uid = searchParams.get('uid')?.trim().toUpperCase();
    const admission = searchParams.get('admission')?.trim();

    const prisma = getPrisma();

    const row = await prisma.attendanceRecord.findFirst({
      where: {
        timeIn: { not: null },
        ...(studentId ? { studentId } : {}),
        ...(uid
          ? { student: { nfcCardUid: { equals: uid, mode: 'insensitive' } } }
          : {}),
        ...(admission
          ? {
              student: {
                admissionNumber: { equals: admission, mode: 'insensitive' },
              },
            }
          : {}),
      },
      orderBy: [{ updatedAt: 'desc' }],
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
        student: {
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
        },
      },
    });

    if (!row) {
      return Response.json({ found: false, attendance: null, student: null });
    }

    const student = toStudentDto(row.student);
    const record = toAttendanceDto(row);
    const action = record.timeOut ? 'sign_out' : 'sign_in';
    const rawTimestamp =
      action === 'sign_out'
        ? record.timeOutRaw || record.timeInRaw
        : record.timeInRaw;
    const timestampDate = rawTimestamp
      ? new Date(rawTimestamp)
      : row.attendanceDate;

    const timeDisplay = rawTimestamp
      ? formatLagosTime(timestampDate)
      : (action === 'sign_out' ? record.timeOut : record.timeIn)
          ?.toLowerCase()
          .replace(/\s+/g, '') || '—';

    const dateDisplay = rawTimestamp
      ? formatLagosDate(timestampDate)
      : formatLagosDate(row.attendanceDate);

    const timeForMessage =
      (action === 'sign_out' ? record.timeOut : record.timeIn) || timeDisplay;

    const messageText =
      record.lastMessagePreview && record.lastMessagePreview.includes('*Seed of Glory')
        ? record.lastMessagePreview
        : buildCustomWhatsAppMessage({
            type: action,
            student,
            timeFormatted: timeForMessage,
            dateFormatted: dateDisplay,
            punctualityStatus:
              record.signInStatus === 'late' ? 'late' : 'on_time',
          });

    const normalizedPhone = normalizeWhatsAppPhone(student.parentPhone);
    const whatsappUrl = buildWhatsAppForwardUrl(student.parentPhone, messageText);
    const delivered =
      (action === 'sign_in' && record.whatsAppStatus === 'in_sent') ||
      (action === 'sign_out' && record.whatsAppStatus === 'out_sent');

    const whatsappDelivery: WhatsAppDeliveryInfo = {
      delivered,
      mode: !normalizedPhone
        ? 'no_phone'
        : delivered
          ? 'cloud_api'
          : record.whatsAppStatus === 'failed'
            ? 'failed'
            : 'wa_link',
      recipientName: student.parentName,
      recipientPhone: normalizedPhone?.e164 || student.parentPhone,
      messageText,
      whatsappUrl,
    };

    return Response.json({
      found: true,
      action,
      student,
      record,
      timeDisplay,
      dateDisplay,
      whatsappDelivery,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Failed to load latest attendance';
    return Response.json({ error: message }, { status: 500 });
  }
}
