import { connection } from 'next/server';
import { getPrisma } from '@/lib/prisma';
import { getNextAdmissionSequence } from '@/lib/admission';

export async function GET() {
  await connection();
  try {
    const prisma = getPrisma();
    const { year, nextSeq, nextAdmissionNumber } =
      await getNextAdmissionSequence(prisma);

    return Response.json({
      year,
      nextSeq,
      admissionNumber: nextAdmissionNumber,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Failed to generate admission number';
    return Response.json({ error: message }, { status: 500 });
  }
}
