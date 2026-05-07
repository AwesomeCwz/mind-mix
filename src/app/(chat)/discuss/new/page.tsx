'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Role } from '@/types';

export default function NewDiscussPage() {
  const router = useRouter();
  const [roles, setRoles] = useState<Role[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [mode, setMode] = useState<'roundtable' | 'forum' | 'debate'>('roundtable');
  const [topic, setTopic] = useState('');

  useEffect(() => {
    fetch('/api/roles')
      .then(r => r.json())
      .then(setRoles);
  }, []);

  function toggle(id: string) {
    setSelected(prev =>
      prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
    );
  }

  function startDiscuss() {
    if (selected.length < 2 || !topic.trim()) return;

    // Navigate to discuss room with params
    const params = new URLSearchParams({
      roles: selected.join(','),
      mode,
      topic: topic.trim(),
    });
    router.push(`/discuss/session?${params.toString()}`);
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-bold">发起多人讨论</h1>

      <div className="mt-6 space-y-4">
        <div>
          <label className="mb-2 block text-sm font-medium">选择角色（至少2个）</label>
          <div className="grid gap-2 sm:grid-cols-2">
            {roles.map(role => (
              <button
                key={role.id}
                onClick={() => toggle(role.id)}
                className={`flex items-center gap-3 rounded-lg border p-3 text-left transition ${
                  selected.includes(role.id)
                    ? 'border-blue-500 bg-blue-50'
                    : 'hover:border-gray-300'
                }`}
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-sm font-bold">
                  {role.name[0]}
                </div>
                <div>
                  <div className="text-sm font-medium">{role.name}</div>
                  <div className="text-xs text-gray-500">{role.bio}</div>
                </div>
                {selected.includes(role.id) && (
                  <span className="ml-auto text-blue-600 text-xs">✓</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium">讨论模式</label>
          <div className="flex gap-2">
            {(['roundtable', 'forum', 'debate'] as const).map(m => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  mode === m
                    ? 'bg-blue-600 text-white'
                    : 'border bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                {m === 'roundtable' ? '圆桌' : m === 'forum' ? '论坛' : '辩论'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium">话题</label>
          <input
            type="text"
            value={topic}
            onChange={e => setTopic(e.target.value)}
            placeholder="AI会取代人类吗？"
            className="w-full rounded-lg border px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <button
          onClick={startDiscuss}
          disabled={selected.length < 2 || !topic.trim()}
          className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          开始讨论
        </button>
      </div>
    </div>
  );
}
