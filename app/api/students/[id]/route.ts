import type { NextRequest } from 'next/server';
import { Prisma } from '@/lib/generated/prisma/client';
import { getPrisma, toStudentDto } from '@/lib/prisma';

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<'/api/students/[id]'>
) {
  try {
    const { id } = await ctx.params;
    const body = await request.json();
    const prisma = getPrisma();

    const existing = await prisma.student.findUnique({
      where: { id },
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

    if (!existing) {
      return Response.json({ error: 'Student not found.' }, { status: 404 });
    }

    const updated = await prisma.student.update({
      where: { id },
      data: {
        admissionNumber:
          body.admissionNumber !== undefined
            ? String(body.admissionNumber).trim().toUpperCase()
            : existing.admissionNumber,
        fullName:
          body.fullName !== undefined
            ? String(body.fullName).trim()
            : existing.fullName,
        className:
          body.className !== undefined
            ? String(body.className).trim()
            : existing.className,
        parentName:
          body.parentName !== undefined
            ? String(body.parentName).trim()
            : existing.parentName,
        parentPhone:
          body.parentPhone !== undefined
            ? String(body.parentPhone).trim()
            : existing.parentPhone,
        nfcCardUid:
          body.nfcCardUid !== undefined
            ? String(body.nfcCardUid || '').trim().toUpperCase() || null
            : existing.nfcCardUid,
        gender:
          body.gender !== undefined
            ? body.gender === 'F'
              ? 'F'
              : 'M'
            : existing.gender,
      },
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

    return Response.json({ student: toStudentDto(updated) });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return Response.json(
        { error: 'Admission Number or NFC Card UID already belongs to another student.' },
        { status: 409 }
      );
    }
    const message =
      error instanceof Error ? error.message : 'Failed to update student';
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<'/api/students/[id]'>
) {
  try {
    const { id } = await ctx.params;
    const prisma = getPrisma();

    await prisma.student.delete({
      where: { id },
    });

    return Response.json({ ok: true, id });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2025'
    ) {
      return Response.json({ error: 'Student not found.' }, { status: 404 });
    }
    const message =
      error instanceof Error ? error.message : 'Failed to delete student';
    return Response.json({ error: message }, { status: 500 });
  }
}
