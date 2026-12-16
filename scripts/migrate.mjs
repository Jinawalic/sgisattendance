import fs from 'node:fs';
import path from 'node:path';
import { neon } from '@neondatabase/serverless';

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), '.env'));
loadEnvFile(path.resolve(process.cwd(), '.env.local'));

// Neon best practice: use direct (non-pooled) connection for schema migrations
const migrationUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!migrationUrl) {
  console.error('Missing DATABASE_URL_UNPOOLED or DATABASE_URL in environment.');
  process.exit(1);
}

const sql = neon(migrationUrl);

async function migrate() {
  console.log('Running Neon Postgres schema migration...');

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

  const result = await sql`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name IN ('students', 'attendance_records')
    ORDER BY table_name
  `;

  console.log('Verified tables:', result.map((r) => r.table_name).join(', '));
}

migrate()
  .then(() => {
    console.log('Migration complete.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
