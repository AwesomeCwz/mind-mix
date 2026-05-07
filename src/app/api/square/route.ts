import { NextRequest, NextResponse } from 'next/server';
import { eq, desc } from 'drizzle-orm';
import { db } from '@/lib/db';
import { shares, users } from '@drizzle/schema';
import { requireAuth } from '@/lib/middleware';

// GET /api/square - list shares
export async function GET() {
  const allShares = await db.select()
    .from(shares)
    .innerJoin(users, eq(shares.userId, users.id))
    .orderBy(desc(shares.createdAt));

  return NextResponse.json(allShares);
}

// POST /api/square - create share
export async function POST(request: NextRequest) {
  const auth = requireAuth(request);
  if (auth instanceof NextResponse) return auth;

  const body = await request.json();
  const { conversationId, title } = body;

  const [newShare] = await db.insert(shares).values({
    conversationId,
    userId: auth.userId,
    title,
  }).returning();

  return NextResponse.json(newShare);
}
