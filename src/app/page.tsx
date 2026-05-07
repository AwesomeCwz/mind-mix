'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Role } from '@/types';

export default function HomePage() {
  const [roles, setRoles] = useState<Role[]>([]);

  useEffect(() => {
    fetch('/api/roles')
      .then(r => r.json())
      .then(data => setRoles(data))
      .catch(() => setRoles([]));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight">选择一位名人开始对话</h1>
        <p className="mt-2 text-gray-500">每个角色都由 AI 蒸馏真实名人的思维方式与表达风格</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {roles.map(role => (
          <Link
            key={role.id}
            href={`/chat/${role.id}`}
            className="group rounded-xl border bg-white p-6 transition hover:border-blue-300 hover:shadow-md"
          >
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 text-2xl font-bold text-gray-500">
              {role.name[0]}
            </div>
            <h2 className="text-lg font-semibold group-hover:text-blue-600">{role.name}</h2>
            <p className="mt-1 text-sm text-gray-500">{role.bio}</p>
            {role.tags && (
              <div className="mt-3 flex flex-wrap gap-1">
                {JSON.parse(role.tags).map((tag: string) => (
                  <span
                    key={tag}
                    className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </Link>
        ))}
      </div>

      {roles.length === 0 && (
        <div className="py-16 text-center text-gray-400">
          暂无角色，请运行 seed 脚本初始化
        </div>
      )}

      <div className="mt-10 rounded-xl border bg-white p-6">
        <h2 className="text-xl font-semibold">多人讨论</h2>
        <p className="mt-1 text-sm text-gray-500">选择多个角色，开启圆桌、论坛或辩论</p>
        <Link
          href="/discuss/new"
          className="mt-4 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          发起讨论
        </Link>
      </div>
    </div>
  );
}
