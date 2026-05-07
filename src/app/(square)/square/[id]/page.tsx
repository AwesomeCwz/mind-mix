'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { Message } from '@/types';

interface ShareDetail {
  share: {
    id: string;
    title: string;
    likesCount: number;
    createdAt: string;
    user: { username: string } | null;
  };
  messages: (Message & { role?: { name: string } | null })[];
  comments: { id: string; content: string; createdAt: string; user: { username: string } }[];
}

export default function SquareDetailPage() {
  const params = useParams();
  const [detail, setDetail] = useState<ShareDetail | null>(null);

  useEffect(() => {
    fetch(`/api/square/${params.id}`)
      .then(r => r.json())
      .then(setDetail)
      .catch(() => setDetail(null));
  }, [params.id]);

  if (!detail) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <div className="text-center text-gray-400">加载中...</div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">{detail.share.title}</h1>
        <div className="mt-1 text-sm text-gray-500">
          {detail.share.user?.username || '匿名用户'} &middot;{' '}
          {new Date(detail.share.createdAt).toLocaleDateString()} &middot;{' '}
          ❤️ {detail.share.likesCount}
        </div>
      </div>

      <div className="space-y-3 rounded-xl border bg-white p-4">
        {detail.messages.map((msg, i) => {
          const isUser = msg.roleId === null;
          return (
            <div key={i} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[80%] rounded-lg px-4 py-2 text-sm ${
                  isUser ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-900'
                }`}
              >
                {!isUser && msg.role && (
                  <div className="mb-1 text-xs font-medium text-gray-500">
                    {msg.role.name}
                    {msg.stage && (
                      <span className="ml-1 text-blue-600">[{msg.stage}]</span>
                    )}
                  </div>
                )}
                {msg.content}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6">
        <h2 className="text-lg font-semibold">评论 ({detail.comments.length})</h2>
        {detail.comments.length === 0 ? (
          <p className="mt-2 text-sm text-gray-400">暂无评论</p>
        ) : (
          <div className="mt-3 space-y-2">
            {detail.comments.map(c => (
              <div key={c.id} className="rounded-lg bg-white p-3 text-sm">
                <span className="font-medium">{c.user?.username}</span>
                <span className="text-gray-600 ml-2">{c.content}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
