import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  const allRoles = await db.query.roles.findMany();
  return NextResponse.json(allRoles);
}

export async function GET_BY_ID(_: Request, { params }: { params: { id: string } }) {
  const role = await db.query.roles.findFirst({
    where: (r, { eq }) => eq(r.id, params.id),
  });

  if (!role) {
    return NextResponse.json({ error: 'Role not found' }, { status: 404 });
  }

  return NextResponse.json(role);
}
