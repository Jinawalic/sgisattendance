import type { Prisma } from '@/lib/generated/prisma/client';

export function formatAdmissionNumber(year: number, seq: number): string {
  return `SGIS/${year}/${String(seq).padStart(4, '0')}`;
}

/**
 * Extracts the trailing numeric serial from an admission number like
 * "SGIS/2024/0001" -> 1 or "SGIS/2026/0002" -> 2.
 */
export function extractSerialSuffix(admissionNumber: string): number | null {
  const match = admissionNumber.trim().match(/(\d+)$/);
  if (!match) return null;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export interface AdmissionTracker {
  year: number;
  nextSeq: number;
  existingAdmissions: Set<string>;
  existingSerials: Set<number>;
}

/**
 * Loads all existing admission numbers from the database across all years
 * so serial numbers never reuse an existing serial (e.g. 0001) or admission no.
 */
export async function loadAdmissionTracker(
  db: { student: Prisma.TransactionClient['student'] },
  year: number = new Date().getFullYear()
): Promise<AdmissionTracker> {
  const existing = await db.student.findMany({
    select: {
      admissionNumber: true,
    },
  });

  const existingAdmissions = new Set<string>();
  const existingSerials = new Set<number>();
  let maxSeq = 0;

  for (const row of existing) {
    const normalized = row.admissionNumber.trim().toUpperCase();
    existingAdmissions.add(normalized);

    const serial = extractSerialSuffix(normalized);
    if (serial !== null) {
      existingSerials.add(serial);
      if (serial > maxSeq) {
        maxSeq = serial;
      }
    }
  }

  return {
    year,
    nextSeq: maxSeq + 1,
    existingAdmissions,
    existingSerials,
  };
}

/**
 * Returns the next available admission number, avoiding any collision with
 * existing admission numbers or serial suffixes in the tracker, and reserves it.
 */
export function allocateNextAdmissionNumber(tracker: AdmissionTracker): string {
  while (
    tracker.existingSerials.has(tracker.nextSeq) ||
    tracker.existingAdmissions.has(
      formatAdmissionNumber(tracker.year, tracker.nextSeq)
    )
  ) {
    tracker.nextSeq += 1;
  }

  const assigned = formatAdmissionNumber(tracker.year, tracker.nextSeq);
  tracker.existingSerials.add(tracker.nextSeq);
  tracker.existingAdmissions.add(assigned);
  tracker.nextSeq += 1;
  return assigned;
}

/**
 * Resolves the admission number for a newly added student:
 * - If blank, assigns the next serial number from DB.
 * - If the requested admission number (or its serial suffix) already exists in DB,
 *   automatically assigns the next available serial number instead of duplicating/overwriting.
 */
export function resolveUniqueAdmissionNumber(
  requestedRaw: string,
  tracker: AdmissionTracker
): string {
  const requested = requestedRaw.trim().toUpperCase();
  if (!requested) {
    return allocateNextAdmissionNumber(tracker);
  }

  const requestedSerial = extractSerialSuffix(requested);
  const alreadyExists =
    tracker.existingAdmissions.has(requested) ||
    (requestedSerial !== null && tracker.existingSerials.has(requestedSerial));

  if (alreadyExists) {
    return allocateNextAdmissionNumber(tracker);
  }

  tracker.existingAdmissions.add(requested);
  if (requestedSerial !== null) {
    tracker.existingSerials.add(requestedSerial);
  }
  return requested;
}

/**
 * Convenience helper for single next-admission lookup (GET /api/students/next-admission).
 */
export async function getNextAdmissionSequence(
  db: { student: Prisma.TransactionClient['student'] },
  year: number = new Date().getFullYear()
): Promise<{ year: number; nextSeq: number; nextAdmissionNumber: string }> {
  const tracker = await loadAdmissionTracker(db, year);
  const nextSeq = tracker.nextSeq;
  const nextAdmissionNumber = allocateNextAdmissionNumber(tracker);
  return {
    year,
    nextSeq,
    nextAdmissionNumber,
  };
}
