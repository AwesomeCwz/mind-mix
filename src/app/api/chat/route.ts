import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { conversations, messages, roles, roleConversation } from '@drizzle/schema';
import { runSession } from '@/lib/session';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { userId, roleId, content, conversationId } = body;

  let convId = conversationId;

  if (!convId) {
    // Create new conversation
    const role = await db.query.roles.findFirst({
      where: eq(roles.id, roleId),
    });

    if (!role) {
      return NextResponse.json({ error: 'Role not found' }, { status: 404 });
    }

    const [conv] = await db.insert(conversations).values({
      userId,
      title: content.substring(0, 50),
      mode: 'single',
    }).returning();

    convId = conv.id;

    await db.insert(roleConversation).values({
      conversationId: convId,
      roleId,
      orderIndex: 0,
    });
  }

  // Save user message
  const userMsgOrder = await db.query.messages.findMany({
    where: eq(messages.conversationId, convId),
    columns: { messageOrder: true },
    orderBy: (m, { desc }) => [desc(m.messageOrder)],
    limit: 1,
  });
  const nextOrder = (userMsgOrder[0]?.messageOrder || 0) + 1;

  await db.insert(messages).values({
    conversationId: convId,
    roleId: null,
    content,
    messageOrder: nextOrder,
  });

  // Get role info
  const role = await db.query.roles.findFirst({
    where: eq(roles.id, roleId),
  });

  if (!role) {
    return NextResponse.json({ error: 'Role not found' }, { status: 404 });
  }

  // Get conversation history
  const history = await db.query.messages.findMany({
    where: eq(messages.conversationId, convId),
    orderBy: (m, { asc }) => [asc(m.messageOrder)],
  });

  // Run session with streaming
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const session = runSession(content, {
          mode: 'single',
          roles: [role],
        });

        for await (const event of session) {
          const data = JSON.stringify(event);
          controller.enqueue(encoder.encode(`event: ${event.type}\ndata: ${data}\n\n`));

          // Save assistant message
          if (event.type === 'reply' && event.content) {
            await db.insert(messages).values({
              conversationId: convId,
              roleId: role.id,
              content: event.content,
              messageOrder: nextOrder + 1,
            });

            // Update conversation
            await db.update(conversations)
              .set({ updatedAt: new Date().toISOString() })
              .where(eq(conversations.id, convId));
          }
        }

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
