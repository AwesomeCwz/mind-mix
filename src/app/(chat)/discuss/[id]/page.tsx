'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import type { Role, Message } from '@/types';

export default function DiscussSessionPage() {
  const searchParams = useSearchParams();
  const rolesParam = searchParams.get('roles') || '';
  const mode = searchParams.get('mode') as 'roundtable' | 'forum' | 'debate' | null;
  const topic = searchParams.get('topic') || '';

  const [roles, setRoles] = useState<Role[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [running, setRunning] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!rolesParam) return;
    const ids = rolesParam.split(',');
    fetch('/api/roles')
      .then(r => r.json())
      .then((all: Role[]) => setRoles(all.filter(r => ids.includes(r.id))));
  }, [rolesParam]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!topic || !mode || roles.length < 2 || running) return;
    startSession();
  }, [topic, mode, roles.length]);

  async function startSession() {
    setRunning(true);

    const userMsg: Message = {
      id: Date.now().toString(),
      conversationId: '',
      roleId: null,
      content: topic,
      messageOrder: 0,
      createdAt: new Date().toISOString(),
    };
    setMessages([userMsg]);

    const res = await fetch('/api/discuss', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'anonymous',
        roleIds: roles.map(r => r.id),
        content: topic,
        mode,
      }),
    });

    const reader = res.body?.getReader();
    if (!reader) return;

    const decoder = new TextDecoder();
    let order = 1;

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
              const role = roles.find(r => r.name === event.role);
              setMessages(prev => [
                ...prev,
                {
                  id: Date.now().toString() + Math.random(),
                  conversationId: '',
                  roleId: role?.id || null,
                  content: event.content,
                  messageOrder: order++,
                  createdAt: new Date().toISOString(),
                  stage: event.stage,
                },
              ]);
            }

            if (event.type === 'system') {
              setMessages(prev => [
                ...prev,
                {
                  id: Date.now().toString() + Math.random(),
                  conversationId: '',
                  roleId: null,
                  content: event.content || '',
                  messageOrder: order++,
                  createdAt: new Date().toISOString(),
                  stage: 'system',
                },
              ]);
            }

            if (event.type === 'done' || event.type === 'error') {
              setRunning(false);
            }
          } catch {}
        }
      }
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col" style={{ height: 'calc(100vh - 120px)' }}>
      <div className="border-b bg-white px-4 py-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold">
              {mode === 'roundtable' ? '圆桌论坛' : mode === 'forum' ? '自由论坛' : '辩论'}
            </h1>
            <p className="text-sm text-gray-500">{topic}</p>
          </div>
          <div className="flex items-center gap-2">
            {roles.map(r => (
              <span key={r.id} className="rounded-full bg-gray-100 px-2 py-0.5 text-xs">
                {r.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((msg, i) => {
          if (msg.stage === 'system') {
            return (
              <div key={i} className="py-2 text-center text-sm text-gray-400">
                {msg.content}
              </div>
            );
          }

          const isUser = msg.roleId === null;
          const role = roles.find(r => r.id === msg.roleId);

          return (
            <div key={i} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
              <div className="max-w-[80%]">
                {!isUser && role && (
                  <div className="mb-1 flex items-center gap-2 text-xs text-gray-500">
                    <span className="font-medium">{role.name}</span>
                    {msg.stage && (
                      <span className="rounded bg-blue-100 px-1.5 py-0.5 text-blue-600">
                        {msg.stage}
                      </span>
                    )}
                  </div>
                )}
                <div
                  className={`rounded-lg px-4 py-2 text-sm ${
                    isUser
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-900'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            </div>
          );
        })}
        {running && (
          <div className="text-center text-sm text-gray-400">讨论进行中...</div>
        )}
        <div ref={bottomRef} />
      </div>

      {!running && messages.length > 1 && (
        <div className="border-t bg-white p-4 text-center">
          <Link
            href="/discuss/new"
            className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-gray-50"
          >
            发起新讨论
          </Link>
        </div>
      )}
    </div>
  );
}
