import { connection } from 'next/server';
import { ensureDbReady, getSql } from '@/lib/db';

export async function GET() {
  await connection();
  try {
    await ensureDbReady();
    const sql = getSql();
    const rows = await sql`
      SELECT
        current_database() AS database_name,
        (SELECT COUNT(*)::int FROM students) AS students_count,
        (SELECT COUNT(*)::int FROM attendance_records WHERE attendance_date = CURRENT_DATE) AS today_attendance_count
    `;
    const row = rows[0];
    return Response.json({
      ok: true,
      service: 'neon-postgres',
      database: row?.database_name,
      studentsCount: Number(row?.students_count ?? 0),
      todayAttendanceCount: Number(row?.today_attendance_count ?? 0),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Database health check failed';
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
