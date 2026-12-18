import crypto from 'node:crypto';
import { after, type NextRequest } from 'next/server';
import { getPrisma, toAttendanceDto, toStudentDto } from '@/lib/prisma';
import {
  buildCustomWhatsAppMessage,
  clearRecentScanDedupeForStudent,
  dispatchAttendanceWhatsAppEvent,
} from '@/lib/whatsapp';
import type { AttendanceRecord } from '@/types/attendance';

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
    const utcTodayStr = now.toISOString().split('T')[0];
    const utcTodayDate = new Date(`${utcTodayStr}T00:00:00.000Z`);
    const dateFormatted = `${day}/${month}/${year}`;
    const timeFormatted = formatTableTime(now);

    // Clear / Reset Today's Attendance: completely delete the DB event & clear double-tap cache
    if (status === 'not_scanned') {
      await prisma.attendanceRecord.deleteMany({
        where: {
          studentId,
          attendanceDate: {
            in:
              todayStr === utcTodayStr
                ? [todayDate]
                : [todayDate, utcTodayDate],
          },
        },
      });

      clearRecentScanDedupeForStudent(studentId);

      const clearedRecord: AttendanceRecord = {
        id: `att-${studentId}-${todayStr}`,
        studentId,
        date: todayStr,
        timeIn: null,
        signInStatus: 'not_scanned',
        timeOut: null,
        campusStatus: 'absent',
        whatsAppStatus: 'pending',
      };

      return Response.json({
        record: clearedRecord,
      });
    }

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
    const eventId = crypto.randomUUID();
    const nowIso = now.toISOString();

    let timeIn: string | null = null;
    let timeInRaw: string | null = null;
    let signInStatus = 'not_scanned';
    let timeOut: string | null = null;
    let timeOutRaw: string | null = null;
    let campusStatus = 'absent';
    let preview: string | null = null;
      let dispatchConfig:
        | {
          type: 'sign_in' | 'sign_out';
          eventTimestampRaw: string;
          timeFormatted: string;
          punctualityStatus?: 'on_time' | 'late';
        }
        | null = null;

    if (status === 'checked_out') {
      timeIn = existing?.timeIn || timeFormatted;
      timeInRaw = existing?.timeInRaw || nowIso;
      signInStatus =
        existing?.signInStatus && existing.signInStatus !== 'not_scanned'
          ? existing.signInStatus
          : 'on_time';
      timeOut = timeFormatted;
      timeOutRaw = nowIso;
      campusStatus = 'checked_out';

      preview = buildCustomWhatsAppMessage({
        type: 'sign_out',
        student,
        timeFormatted: timeOut,
        dateFormatted,
      });
        dispatchConfig = {
          type: 'sign_out',
          eventTimestampRaw: timeOutRaw,
          timeFormatted: timeOut,
        };
      } else {
        // Manual Sign In ('on_time' or 'late') starts a fresh sign-in event
        timeIn = timeFormatted;
        timeInRaw = nowIso;
        signInStatus = status;
        timeOut = null;
        timeOutRaw = null;
        campusStatus = 'in_school';

        preview = buildCustomWhatsAppMessage({
          type: 'sign_in',
          student,
          timeFormatted: timeIn,
          dateFormatted,
          punctualityStatus: status,
        });
          dispatchConfig = {
            type: 'sign_in',
            eventTimestampRaw: timeInRaw,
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
            whatsAppStatus: 'pending',
            lastMessagePreview: preview,
          },
          create: {
            id: existing ? existing.id : `att-${studentId}-${todayStr}-${eventId.slice(0, 8)}`,
            studentId,
            attendanceDate: todayDate,
            timeIn,
            timeInRaw,
            signInStatus,
            timeOut,
            timeOutRaw,
            campusStatus,
            whatsAppStatus: 'pending',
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

          if (dispatchConfig) {
            const cfg = dispatchConfig;
            after(async () => {
              try {
                  await dispatchAttendanceWhatsAppEvent({
                    prisma,
                    recordId: savedRecord.id,
                    eventId,
                    eventTimestampRaw: cfg.eventTimestampRaw,
                    type: cfg.type,
                    student,
                    timeFormatted: cfg.timeFormatted,
                    dateFormatted,
                    punctualityStatus: cfg.punctualityStatus,
                  });
                } catch (err) {
                  console.error(
                    `[WhatsApp][${eventId}] Background manual dispatch failed:`,
                    err
                  );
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
