import { neon, NeonQueryFunction } from '@neondatabase/serverless';
import { parseEnv } from '@neon/env';
import neonConfig from '@/neon';
import { AttendanceRecord, Student } from '@/types/attendance';

let cachedSql: NeonQueryFunction<false, false> | null = null;
let schemaInitialized = false;

/**
 * Returns a Neon serverless SQL client backed by the pooled DATABASE_URL
 * parsed and validated via @neon/env and neon.ts.
 */
export function getSql(): NeonQueryFunction<false, false> {
  if (!cachedSql) {
    const { postgres } = parseEnv(neonConfig, ['DATABASE_URL']);
    cachedSql = neon(postgres.databaseUrl);
  }
  return cachedSql;
}

/**
 * Ensures tables exist in Neon Postgres without inserting mock student data.
 */
export async function ensureDbReady(): Promise<void> {
  const sql = getSql();

  if (!schemaInitialized) {
    await sql`
      CREATE TABLE IF NOT EXISTS students (
        id TEXT PRIMARY KEY,
        admission_number TEXT NOT NULL UNIQUE,
        full_name TEXT NOT NULL,
        class_name TEXT NOT NULL,
        parent_name TEXT NOT NULL,
        parent_phone TEXT NOT NULL,
        nfc_card_uid TEXT UNIQUE,
        gender TEXT NOT NULL DEFAULT 'M',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      ALTER TABLE students
      ALTER COLUMN nfc_card_uid DROP NOT NULL
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS attendance_records (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        attendance_date DATE NOT NULL DEFAULT CURRENT_DATE,
        time_in TEXT,
        time_in_raw TEXT,
        sign_in_status TEXT NOT NULL DEFAULT 'not_scanned',
        time_out TEXT,
        time_out_raw TEXT,
        campus_status TEXT NOT NULL DEFAULT 'absent',
        whatsapp_status TEXT NOT NULL DEFAULT 'pending',
        last_message_preview TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE(student_id, attendance_date)
      )
    `;

    await sql`
      CREATE INDEX IF NOT EXISTS idx_attendance_date
      ON attendance_records (attendance_date)
    `;

    schemaInitialized = true;
  }
}

export function mapStudentRow(row: Record<string, unknown>): Student {
  return {
    id: String(row.id),
    admissionNumber: String(row.admission_number),
    fullName: String(row.full_name),
    className: row.class_name as Student['className'],
    parentName: String(row.parent_name),
    parentPhone: String(row.parent_phone),
    nfcCardUid: row.nfc_card_uid ? String(row.nfc_card_uid) : '',
    gender: (row.gender === 'F' ? 'F' : 'M') as 'M' | 'F',
  };
}

export function mapAttendanceRow(row: Record<string, unknown>): AttendanceRecord {
  const rawDate = row.attendance_date;
  const dateStr =
    rawDate instanceof Date
      ? rawDate.toISOString().split('T')[0]
      : String(rawDate).split('T')[0];

  return {
    id: String(row.id),
    studentId: String(row.student_id),
    date: dateStr,
    timeIn: row.time_in ? String(row.time_in) : null,
    timeInRaw: row.time_in_raw ? String(row.time_in_raw) : undefined,
    signInStatus: row.sign_in_status as AttendanceRecord['signInStatus'],
    timeOut: row.time_out ? String(row.time_out) : null,
    timeOutRaw: row.time_out_raw ? String(row.time_out_raw) : undefined,
    campusStatus: row.campus_status as AttendanceRecord['campusStatus'],
    whatsAppStatus: row.whatsapp_status as AttendanceRecord['whatsAppStatus'],
    lastMessagePreview: row.last_message_preview
      ? String(row.last_message_preview)
      : undefined,
  };
}
