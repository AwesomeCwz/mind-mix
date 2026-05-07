import { NextRequest, NextResponse } from 'next/server';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import { conversations, messages, roles, roleConversation } from '@drizzle/schema';
import { runSession } from '@/lib/session';
import type { DiscussionMode } from '@/types';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { userId, roleIds, content, mode, sides } = body as {
    userId: string;
    roleIds: string[];
    content: string;
    mode: DiscussionMode;
    sides?: { pro: string; con: string; moderator?: string };
  };

  // Create conversation
  const [conv] = await db.insert(conversations).values({
    userId,
    title: content.substring(0, 50),
    mode,
  }).returning();

  // Link roles
  for (let i = 0; i < roleIds.length; i++) {
    await db.insert(roleConversation).values({
      conversationId: conv.id,
      roleId: roleIds[i],
      orderIndex: i,
    });
  }

  // Save user message
  await db.insert(messages).values({
    conversationId: conv.id,
    roleId: null,
    content,
    messageOrder: 0,
  });

  // Get roles
  const allRoles = await db.query.roles.findMany({
    where: inArray(roles.id, roleIds),
  });

  const sessionConfig: Parameters<typeof runSession>[1] = {
    mode,
    roles: allRoles,
  };

  if (mode === 'debate' && sides) {
    const pro = allRoles.find(r => r.id === sides.pro);
    const con = allRoles.find(r => r.id === sides.con);
    const moderator = sides.moderator ? allRoles.find(r => r.id === sides.moderator) : undefined;
    if (pro && con) {
      sessionConfig.sides = { pro, con, moderator };
    }
  }

  // Stream responses
  const encoder = new TextEncoder();
  let savedContent = '';

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const session = runSession(content, sessionConfig);
        let msgOrder = 1;

        for await (const event of session) {
          const data = JSON.stringify(event);
          controller.enqueue(encoder.encode(`event: ${event.type}\ndata: ${data}\n\n`));

          if (event.type === 'reply' && event.content) {
            const role = allRoles.find(r => r.name === event.role);
            await db.insert(messages).values({
              conversationId: conv.id,
              roleId: role?.id || null,
              content: event.content,
              messageOrder: msgOrder++,
              stage: event.stage,
            });
            savedContent = event.content;
          }
        }

        await db.update(conversations)
          .set({ updatedAt: new Date().toISOString() })
          .where(eq(conversations.id, conv.id));

        controller.close();
      } catch (err) {
        controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({ error: String(err) })}\n\n`));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
