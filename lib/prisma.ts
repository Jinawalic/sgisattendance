import { PrismaNeon } from '@prisma/adapter-neon';
import { parseEnv } from '@neon/env';
import neonConfig from '@/neon';
import { PrismaClient } from '@/lib/generated/prisma/client';
import type { Student, AttendanceRecord } from '@/types/attendance';

const PRISMA_CLIENT_VERSION = '2026-12-16-admin-auth';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaVersion: string | undefined;
};

function createPrismaClient(): PrismaClient {
  const { postgres } = parseEnv(neonConfig, ['DATABASE_URL']);
  const adapter = new PrismaNeon({
    connectionString: postgres.databaseUrl,
  });
  return new PrismaClient({ adapter });
}

export function getPrisma(): PrismaClient {
  if (
    !globalForPrisma.prisma ||
    globalForPrisma.prismaVersion !== PRISMA_CLIENT_VERSION
  ) {
    if (globalForPrisma.prisma) {
      void globalForPrisma.prisma.$disconnect().catch(() => {});
    }
    globalForPrisma.prisma = createPrismaClient();
    globalForPrisma.prismaVersion = PRISMA_CLIENT_VERSION;
  }
  return globalForPrisma.prisma;
}

export function toStudentDto(row: {
  id: string;
  admissionNumber: string;
  fullName: string;
  className: string;
  parentName: string;
  parentPhone: string;
  nfcCardUid: string | null;
  gender: string;
}): Student {
  return {
    id: row.id,
    admissionNumber: row.admissionNumber,
    fullName: row.fullName,
    className: row.className as Student['className'],
    parentName: row.parentName,
    parentPhone: row.parentPhone,
    nfcCardUid: row.nfcCardUid ?? '',
    gender: row.gender === 'F' ? 'F' : 'M',
  };
}

export function toAttendanceDto(row: {
  id: string;
  studentId: string;
  attendanceDate: Date;
  timeIn: string | null;
  timeInRaw: string | null;
  signInStatus: string;
  timeOut: string | null;
  timeOutRaw: string | null;
  campusStatus: string;
  whatsAppStatus: string;
  lastMessagePreview: string | null;
}): AttendanceRecord {
  return {
    id: row.id,
    studentId: row.studentId,
    date: row.attendanceDate.toISOString().split('T')[0],
    timeIn: row.timeIn,
    timeInRaw: row.timeInRaw ?? undefined,
    signInStatus: row.signInStatus as AttendanceRecord['signInStatus'],
    timeOut: row.timeOut,
    timeOutRaw: row.timeOutRaw ?? undefined,
    campusStatus: row.campusStatus as AttendanceRecord['campusStatus'],
    whatsAppStatus: row.whatsAppStatus as AttendanceRecord['whatsAppStatus'],
    lastMessagePreview: row.lastMessagePreview ?? undefined,
  };
}
