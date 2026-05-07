'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Share {
  id: string;
  title: string;
  likesCount: number;
  createdAt: string;
  user: { username: string } | null;
}

export default function SquarePage() {
  const [shares, setShares] = useState<Share[]>([]);

  useEffect(() => {
    fetch('/api/square')
      .then(r => r.json())
      .then(setShares)
      .catch(() => setShares([]));
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">广场</h1>
      <p className="mt-1 text-gray-500">浏览其他人分享的讨论</p>

      {shares.length === 0 ? (
        <div className="mt-8 rounded-xl border bg-white p-8 text-center text-gray-400">
          暂无分享，快来发起第一个讨论吧！
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {shares.map(share => (
            <Link
              key={share.id}
              href={`/square/${share.id}`}
              className="block rounded-xl border bg-white p-4 transition hover:border-blue-300 hover:shadow-sm"
            >
              <h2 className="font-medium">{share.title}</h2>
              <div className="mt-1 flex items-center gap-3 text-xs text-gray-500">
                <span>{share.user?.username || '匿名用户'}</span>
                <span>❤️ {share.likesCount}</span>
                <span>{new Date(share.createdAt).toLocaleDateString()}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
