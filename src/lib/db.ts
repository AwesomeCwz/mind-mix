import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from '@drizzle/schema';

const sqlite = new Database('data/mind-mix.db');
export const db = drizzle(sqlite, { schema });
