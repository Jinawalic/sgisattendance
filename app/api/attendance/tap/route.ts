import crypto from 'node:crypto';
import { after } from 'next/server';
import { getPrisma, toAttendanceDto, toStudentDto } from '@/lib/prisma';
import {
  buildCustomWhatsAppMessage,
  dispatchAttendanceWhatsAppEvent,
} from '@/lib/whatsapp';
import { ScanResult, Student } from '@/types/attendance';

const SCHOOL_TIMEZONE = 'Africa/Lagos';
const SIGNOUT_COOLDOWN_MINUTES = 30;
const SIGNOUT_COOLDOWN_MS = SIGNOUT_COOLDOWN_MINUTES * 60 * 1000;

function getLagosParts(dateObj: Date) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: SCHOOL_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(dateObj);
  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }

  const year = map.year || String(dateObj.getUTCFullYear());
  const month = map.month || String(dateObj.getUTCMonth() + 1).padStart(2, '0');
  const day = map.day || String(dateObj.getUTCDate()).padStart(2, '0');
  const hour24 = Number(map.hour === '24' ? '0' : map.hour || '0');
  const minute = Number(map.minute || '0');

  return { year, month, day, hour24, minute };
}

function formatTableTime(dateObj: Date): string {
  const { hour24, minute } = getLagosParts(dateObj);
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${suffix}`;
}

function formatSuccessTime(dateObj: Date): string {
  const { hour24, minute } = getLagosParts(dateObj);
  const suffix = hour24 >= 12 ? 'pm' : 'am';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, '0')}${suffix}`;
}

function formatSuccessDate(dateObj: Date): string {
  const { year, month, day } = getLagosParts(dateObj);
  return `${day}/${month}/${year}`;
}

function getTodayDateUtc(dateObj: Date): { todayStr: string; todayDate: Date } {
  const { year, month, day } = getLagosParts(dateObj);
  const todayStr = `${year}-${month}-${day}`;
  return {
    todayStr,
    todayDate: new Date(`${todayStr}T00:00:00.000Z`),
  };
}

function evaluateLagosPunctuality(dateObj: Date): 'on_time' | 'late' {
  const { hour24, minute } = getLagosParts(dateObj);
  if (hour24 < 8 || (hour24 === 8 && minute === 0)) {
    return 'on_time';
  }
  return 'late';
}

const STUDENT_SELECT = {
  id: true,
  admissionNumber: true,
  fullName: true,
  className: true,
  parentName: true,
  parentPhone: true,
  nfcCardUid: true,
  gender: true,
} as const;

const ATTENDANCE_SELECT = {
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
} as const;

function formatUidWithColons(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (!clean) return '';
  const chunks: string[] = [];
  for (let i = 0; i < clean.length; i += 2) {
    chunks.push(clean.slice(i, i + 2));
  }
  return chunks.join(':');
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      cardUid?: string;
    };

    const rawUid = String(body.cardUid || '')
      .trim()
      .toUpperCase();
    const formattedUid = formatUidWithColons(rawUid);

    if (!rawUid) {
      return Response.json(
        { error: 'NFC card UID is required.' },
        { status: 400 }
      );
    }

    const prisma = getPrisma();
    const now = new Date();
    const { todayStr, todayDate } = getTodayDateUtc(now);
    const timeFormatted = formatTableTime(now);
    const timeDisplay = formatSuccessTime(now);
    const dateDisplay = formatSuccessDate(now);
    const punctuality = evaluateLagosPunctuality(now);

    // Match student strictly by assigned NFC Card UID
    const studentRow = await prisma.student.findFirst({
      where: {
        OR: [
          { nfcCardUid: { equals: rawUid, mode: 'insensitive' } },
          ...(formattedUid && formattedUid !== rawUid
            ? [{ nfcCardUid: { equals: formattedUid, mode: 'insensitive' as const } }]
            : []),
        ],
      },
      select: STUDENT_SELECT,
    });

    const identifier = formattedUid || rawUid;

    if (!studentRow) {
      const result: ScanResult = {
        timestamp: timeFormatted,
        cardUid: identifier,
        action: 'unregistered_card',
        statusBadge: {
          label: 'Unregistered Card',
          variant: 'rose',
        },
        headline: 'Card Not Recognized',
        subtext: `NFC Card UID [${identifier}] is not assigned to any student. Link this card to a student first.`,
      };
      return Response.json({
        status: 'warning',
        action: 'unregistered_card',
        identifier,
        dateDisplay,
        result,
        message: result.subtext,
      });
    }

    const student: Student = toStudentDto(studentRow);
    const cardIdentifier = student.nfcCardUid || student.admissionNumber;

    const existingRow = await prisma.attendanceRecord.findUnique({
      where: {
        studentId_attendanceDate: {
          studentId: student.id,
          attendanceDate: todayDate,
        },
      },
      select: ATTENDANCE_SELECT,
    });

    const existing = existingRow ? toAttendanceDto(existingRow) : null;

    // Case 1: First Tap of the Day -> Sign In
    if (!existing || !existing.timeIn) {
      const eventId = crypto.randomUUID();
      const eventTimestampRaw = now.toISOString();
      const customMessage = buildCustomWhatsAppMessage({
        type: 'sign_in',
        student,
        timeFormatted,
        dateFormatted: dateDisplay,
        punctualityStatus: punctuality,
      });

      const savedRow = await prisma.attendanceRecord.upsert({
        where: {
          studentId_attendanceDate: {
            studentId: student.id,
            attendanceDate: todayDate,
          },
        },
        update: {
          timeIn: timeFormatted,
          timeInRaw: eventTimestampRaw,
          signInStatus: punctuality,
          timeOut: null,
          timeOutRaw: null,
          campusStatus: 'in_school',
          whatsAppStatus: 'pending',
          lastMessagePreview: customMessage,
        },
        create: {
          id: existing ? existing.id : `att-${student.id}-${todayStr}-${eventId.slice(0, 8)}`,
          studentId: student.id,
          attendanceDate: todayDate,
          timeIn: timeFormatted,
          timeInRaw: eventTimestampRaw,
          signInStatus: punctuality,
          timeOut: null,
          timeOutRaw: null,
          campusStatus: 'in_school',
          whatsAppStatus: 'pending',
          lastMessagePreview: customMessage,
        },
        select: ATTENDANCE_SELECT,
      });

      const record = toAttendanceDto(savedRow);

      // Dispatch WhatsApp alert automatically in the background after sending response
      after(async () => {
        try {
            await dispatchAttendanceWhatsAppEvent({
              prisma,
              recordId: record.id,
              eventId,
              eventTimestampRaw,
              type: 'sign_in',
              student,
              timeFormatted,
              dateFormatted: dateDisplay,
              punctualityStatus: punctuality,
            });
          } catch (err) {
            console.error(`[WhatsApp][${eventId}] Background sign-in dispatch failed:`, err);
          }
        });

      const isLate = punctuality === 'late';
      const result: ScanResult = {
        timestamp: timeFormatted,
        cardUid: cardIdentifier,
        action: 'sign_in',
        student,
        record,
        statusBadge: {
          label: isLate ? 'Verified (Late Arrival)' : 'Verified (On-Time)',
          variant: isLate ? 'amber' : 'emerald',
        },
        headline: `Welcome, ${student.fullName.split(' ')[0]}!`,
        subtext: `Signed in at ${timeDisplay} • Class: ${student.className}`,
        whatsAppPreview: {
          recipient: student.parentName,
          phoneNumber: student.parentPhone,
          timestamp: timeFormatted,
          messageText: customMessage,
        },
      };

      return Response.json({
        status: 'success',
        action: 'sign_in',
        student,
        record,
        timeDisplay,
        dateDisplay,
        result,
      });
    }

    // Case 2: Signed In, Not Signed Out Yet -> Enforce 30-Minute Minimum Cooldown Before Sign Out
    if (existing.timeIn && !existing.timeOut) {
      const signInTimestamp = existing.timeInRaw
        ? new Date(existing.timeInRaw).getTime()
        : now.getTime();
      const elapsedMs = Math.max(0, now.getTime() - signInTimestamp);

      if (elapsedMs < SIGNOUT_COOLDOWN_MS) {
        const elapsedMinutes = Math.floor(elapsedMs / 60000);
        const remainingMinutes = Math.max(
          1,
          Math.ceil((SIGNOUT_COOLDOWN_MS - elapsedMs) / 60000)
        );
        const signInTimeDisplay = existing.timeInRaw
          ? formatSuccessTime(new Date(existing.timeInRaw))
          : existing.timeIn;

        const warningMessage = `Sign-out is not allowed yet, ${student.fullName}. Your attendance was marked at ${signInTimeDisplay}. Please wait ${remainingMinutes} more minute${remainingMinutes === 1 ? '' : 's'
          } before signing out.`;

        const result: ScanResult = {
          timestamp: timeFormatted,
          cardUid: cardIdentifier,
          action: 'early_signout_warning',
          student,
          record: existing,
          elapsedMinutes,
          remainingMinutes,
          statusBadge: {
            label: `Cooldown Active (${remainingMinutes}m left)`,
            variant: 'amber',
          },
          headline: 'Early Sign-Out Blocked',
          subtext: warningMessage,
        };

        return Response.json({
          status: 'warning',
          action: 'early_signout_warning',
          student,
          record: existing,
          elapsedMinutes,
          remainingMinutes,
          timeIn: signInTimeDisplay,
          dateDisplay,
          result,
          message: warningMessage,
        });
      }

      // 30+ minutes elapsed -> Sign Out Allowed
      const eventId = crypto.randomUUID();
      const eventTimestampRaw = now.toISOString();
      const customMessage = buildCustomWhatsAppMessage({
        type: 'sign_out',
        student,
        timeFormatted,
        dateFormatted: dateDisplay,
      });

      const savedRow = await prisma.attendanceRecord.update({
        where: { id: existing.id },
        data: {
          timeOut: timeFormatted,
          timeOutRaw: eventTimestampRaw,
          campusStatus: 'checked_out',
          whatsAppStatus: 'pending',
          lastMessagePreview: customMessage,
        },
        select: ATTENDANCE_SELECT,
      });

      const record = toAttendanceDto(savedRow);

      // Dispatch WhatsApp alert automatically in the background after sending response
      after(async () => {
        try {
            await dispatchAttendanceWhatsAppEvent({
              prisma,
              recordId: record.id,
              eventId,
              eventTimestampRaw,
              type: 'sign_out',
              student,
              timeFormatted,
              dateFormatted: dateDisplay,
            });
          } catch (err) {
            console.error(`[WhatsApp][${eventId}] Background sign-out dispatch failed:`, err);
          }
        });

      const result: ScanResult = {
        timestamp: timeFormatted,
        cardUid: cardIdentifier,
        action: 'sign_out',
        student,
        record,
        statusBadge: {
          label: 'Checked Out of Campus',
          variant: 'blue',
        },
        headline: `Goodbye, ${student.fullName.split(' ')[0]}!`,
        subtext: `Signed out at ${timeDisplay} • Safe journey home`,
        whatsAppPreview: {
          recipient: student.parentName,
          phoneNumber: student.parentPhone,
          timestamp: timeFormatted,
          messageText: customMessage,
        },
      };

      return Response.json({
        status: 'success',
        action: 'sign_out',
        student,
        record,
        timeDisplay,
        dateDisplay,
        result,
      });
    }

    // Case 3: Already Checked Out Today
    const signOutTimeDisplay = existing.timeOutRaw
      ? formatSuccessTime(new Date(existing.timeOutRaw))
      : existing.timeOut || timeDisplay;

    const alreadyMessage = `${student.fullName}, your attendance and sign-out for today were already completed at ${signOutTimeDisplay}.`;

    const result: ScanResult = {
      timestamp: timeFormatted,
      cardUid: cardIdentifier,
      action: 'already_checked_out',
      student,
      record: existing,
      statusBadge: {
        label: 'Already Checked Out',
        variant: 'amber',
      },
      headline: 'Student Already Departed',
      subtext: alreadyMessage,
      whatsAppPreview: {
        recipient: student.parentName,
        phoneNumber: student.parentPhone,
        timestamp: timeFormatted,
        messageText: `ℹ️ Notice: Card tapped again for ${student.fullName}, who checked out today at ${existing.timeOut}.`,
      },
    };

    return Response.json({
      status: 'warning',
      action: 'already_checked_out',
      student,
      record: existing,
      timeOut: signOutTimeDisplay,
      dateDisplay,
      result,
      message: alreadyMessage,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to process NFC tap';
    return Response.json({ error: message }, { status: 500 });
  }
}
