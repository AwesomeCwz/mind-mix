#!/usr/bin/env tsx
import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from '@drizzle/schema';
import fs from 'fs';

// Ensure data directory exists
if (!fs.existsSync('data')) {
  fs.mkdirSync('data');
}

const sqlite = new Database('data/mind-mix.db');
const db = drizzle(sqlite, { schema });

const defaultRoles = [
  {
    name: '费曼',
    bio: '物理学家，以通俗易懂的方式解释复杂概念',
    skillFile: 'feynman.md',
    tags: JSON.stringify(['科学家', '物理学家', '教育家']),
  },
  {
    name: '马斯克',
    bio: '企业家，特斯拉、SpaceX CEO，思考第一性原理',
    skillFile: 'musk.md',
    tags: JSON.stringify(['企业家', '科技', '创新']),
  },
  {
    name: '纳瓦尔',
    bio: '硅谷投资人，擅长思考财富、幸福和杠杆',
    skillFile: 'naval.md',
    tags: JSON.stringify(['投资人', '哲学家', '创业']),
  },
];

async function main() {
  console.log('Seeding database...');

  for (const role of defaultRoles) {
    const existing = await db.query.roles.findFirst({
      where: (r, { eq }) => eq(r.name, role.name),
    });

    if (!existing) {
      await db.insert(schema.roles).values(role);
      console.log(`  ✓ ${role.name}`);
    } else {
      console.log(`  - ${role.name} (already exists)`);
    }
  }

  console.log('Done!');
  sqlite.close();
}

main().catch(console.error);
