import { NextRequest, NextResponse } from 'next/server';
import { eq, and, asc, count } from 'drizzle-orm';
import { db } from '@/lib/db';
import { shares, comments, likes, messages, roles, users } from '@drizzle/schema';
import { requireAuth } from '@/lib/middleware';

// GET /api/square/[id]
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const shareList = await db.select()
    .from(shares)
    .innerJoin(users, eq(shares.userId, users.id))
    .where(eq(shares.id, id));

  if (shareList.length === 0) {
    return NextResponse.json({ error: 'Share not found' }, { status: 404 });
  }

  const shareRow = shareList[0];

  const msgs = await db.select()
    .from(messages)
    .leftJoin(roles, eq(messages.roleId, roles.id))
    .where(eq(messages.conversationId, shareRow.shares.conversationId))
    .orderBy(asc(messages.messageOrder));

  const allComments = await db.select()
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id))
    .where(eq(comments.shareId, id))
    .orderBy(asc(comments.createdAt));

  return NextResponse.json({
    share: shareRow.shares,
    user: shareRow.users,
    messages: msgs.map(m => ({ ...m.messages, role: m.roles })),
    comments: allComments.map(c => ({ ...c.comments, user: c.users })),
  });
}

// POST /api/square/[id]/comment
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAuth(request);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  const body = await request.json();
  const { content } = body;

  const [comment] = await db.insert(comments).values({
    shareId: id,
    userId: auth.userId,
    content,
  }).returning();

  return NextResponse.json(comment);
}

// POST /api/square/[id]/like
export async function POST_LIKE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireAuth(request);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;

  const existing = await db.select().from(likes)
    .where(and(eq(likes.shareId, id), eq(likes.userId, auth.userId)))
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json({ error: 'Already liked' }, { status: 409 });
  }

  await db.insert(likes).values({
    shareId: id,
    userId: auth.userId,
  });

  const likeCount = await db.select({ count: count() }).from(likes)
    .where(eq(likes.shareId, id));

  await db.update(shares)
    .set({ likesCount: likeCount[0]?.count || 0 })
    .where(eq(shares.id, id));

  return NextResponse.json({ success: true });
}
