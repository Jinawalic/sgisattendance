import type { NextRequest } from 'next/server';
import { ensureDbReady, getSql, mapAttendanceRow, mapStudentRow } from '@/lib/db';
import { displayFormattedPhone, getCurrentTimeFormatted } from '@/lib/mock-data';

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<'/api/attendance/[studentId]'>
) {
  try {
    await ensureDbReady();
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

    const sql = getSql();
    const studentRows = await sql`
      SELECT
        id, admission_number, full_name, class_name,
        parent_name, parent_phone, nfc_card_uid, gender
      FROM students
      WHERE id = ${studentId}
      LIMIT 1
    `;

    if (studentRows.length === 0) {
      return Response.json({ error: 'Student not found.' }, { status: 404 });
    }

    const student = mapStudentRow(studentRows[0]);
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const timeFormatted = getCurrentTimeFormatted(now);

    const existingRows = await sql`
      SELECT
        id, student_id, attendance_date, time_in, time_in_raw,
        sign_in_status, time_out, time_out_raw, campus_status,
        whatsapp_status, last_message_preview
      FROM attendance_records
      WHERE student_id = ${studentId} AND attendance_date = ${today}
      LIMIT 1
    `;
    const existing =
      existingRows.length > 0 ? mapAttendanceRow(existingRows[0]) : null;
    const attId = existing ? existing.id : `att-${studentId}-${today}`;

    let timeIn: string | null = null;
    let timeInRaw: string | null = null;
    let signInStatus = 'not_scanned';
    let timeOut: string | null = null;
    let timeOutRaw: string | null = null;
    let campusStatus = 'absent';
    let whatsappStatus = 'pending';
    let preview: string | null = null;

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
      whatsappStatus = 'out_sent';
      preview = `Departure alert dispatched to ${student.parentName} (${displayFormattedPhone(student.parentPhone)}).`;
    } else if (status === 'on_time' || status === 'late') {
      timeIn = existing?.timeIn || timeFormatted;
      timeInRaw = existing?.timeInRaw || now.toISOString();
      signInStatus = status;
      campusStatus = 'in_school';
      whatsappStatus = 'in_sent';
      preview = `Arrival alert dispatched to ${student.parentName} (${displayFormattedPhone(student.parentPhone)}).`;
    }

    const savedRows = await sql`
      INSERT INTO attendance_records (
        id, student_id, attendance_date, time_in, time_in_raw,
        sign_in_status, time_out, time_out_raw, campus_status,
        whatsapp_status, last_message_preview, updated_at
      ) VALUES (
        ${attId}, ${studentId}, ${today}, ${timeIn}, ${timeInRaw},
        ${signInStatus}, ${timeOut}, ${timeOutRaw}, ${campusStatus},
        ${whatsappStatus}, ${preview}, NOW()
      )
      ON CONFLICT (student_id, attendance_date) DO UPDATE SET
        time_in = EXCLUDED.time_in,
        time_in_raw = EXCLUDED.time_in_raw,
        sign_in_status = EXCLUDED.sign_in_status,
        time_out = EXCLUDED.time_out,
        time_out_raw = EXCLUDED.time_out_raw,
        campus_status = EXCLUDED.campus_status,
        whatsapp_status = EXCLUDED.whatsapp_status,
        last_message_preview = EXCLUDED.last_message_preview,
        updated_at = NOW()
      RETURNING
        id, student_id, attendance_date, time_in, time_in_raw,
        sign_in_status, time_out, time_out_raw, campus_status,
        whatsapp_status, last_message_preview
    `;

    return Response.json({ record: mapAttendanceRow(savedRows[0]) });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to update attendance status';
    return Response.json({ error: message }, { status: 500 });
  }
}
