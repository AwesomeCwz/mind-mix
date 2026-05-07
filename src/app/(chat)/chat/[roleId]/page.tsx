'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import type { Role, Message } from '@/types';

export default function ChatPage() {
  const params = useParams();
  const roleId = params.roleId as string;
  const [role, setRole] = useState<Role | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/roles')
      .then(r => r.json())
      .then((roles: Role[]) => setRole(roles.find(r => r.id === roleId) || null));
  }, [roleId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function sendMessage() {
    if (!input.trim() || !role || streaming) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      conversationId: conversationId || '',
      roleId: null,
      content: input.trim(),
      messageOrder: messages.length,
      createdAt: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMsg]);
    const userInput = input.trim();
    setInput('');
    setStreaming(true);

    // Placeholder for assistant
    const assistantIdx = messages.length + 1;
    setMessages(prev => [
      ...prev,
      {
        id: 'streaming',
        conversationId: '',
        roleId: role.id,
        content: '',
        messageOrder: assistantIdx,
        createdAt: new Date().toISOString(),
      },
    ]);

    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'anonymous', // TODO: real auth
        roleId,
        content: userInput,
        conversationId,
      }),
    });

    const reader = res.body?.getReader();
    if (!reader) return;

    const decoder = new TextDecoder();
    let fullContent = '';
    let newConvId = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const text = decoder.decode(value);
      const lines = text.split('\n');

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const event = JSON.parse(line.slice(6));
            if (event.type === 'reply' && event.content) {
              fullContent = event.content;
              setMessages(prev =>
                prev.map((m, i) =>
                  i === assistantIdx ? { ...m, content: fullContent } : m
                )
              );
            }
            if (event.sessionId && !newConvId) {
              newConvId = event.sessionId;
            }
          } catch {}
        }
      }
    }

    setStreaming(false);
    if (newConvId) setConversationId(newConvId);

    // Replace streaming placeholder
    setMessages(prev =>
      prev.map((m, i) =>
        i === assistantIdx
          ? { ...m, id: Date.now().toString(), content: fullContent }
          : m
      )
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col" style={{ height: 'calc(100vh - 120px)' }}>
      <div className="border-b bg-white px-4 py-3">
        <h1 className="text-lg font-semibold">{role?.name || '...'}</h1>
        <p className="text-sm text-gray-500">{role?.bio}</p>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.roleId === null ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[80%] rounded-lg px-4 py-2 text-sm ${
                msg.roleId === null
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-900'
              }`}
            >
              {msg.roleId !== null && (
                <div className="mb-1 text-xs font-medium text-gray-500">
                  {role?.name}
                </div>
              )}
              {msg.content || (msg.id === 'streaming' ? '...' : '')}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="border-t bg-white p-4">
        <form
          onSubmit={e => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="输入你的消息..."
            className="flex-1 rounded-lg border px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            disabled={streaming}
          />
          <button
            type="submit"
            disabled={streaming || !input.trim()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {streaming ? '思考中...' : '发送'}
          </button>
        </form>
      </div>
    </div>
  );
}
