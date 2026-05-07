import { NextRequest, NextResponse } from 'next/server';
import { eq, or } from 'drizzle-orm';
import { db } from '@/lib/db';
import { users } from '@drizzle/schema';
import { hashPassword, signToken } from '@/lib/auth';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { username, email, password } = body;

  if (!username || !email || !password) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  // Check if user exists
  const existing = await db.query.users.findFirst({
    where: or(eq(users.username, username), eq(users.email, email)),
  });

  if (existing) {
    return NextResponse.json({ error: 'Username or email already exists' }, { status: 409 });
  }

  const passwordHash = await hashPassword(password);

  const [user] = await db.insert(users).values({
    username,
    email,
    passwordHash,
  }).returning();

  const token = signToken(user.id);

  return NextResponse.json({ token, user: { id: user.id, username: user.username, email: user.email } });
}
