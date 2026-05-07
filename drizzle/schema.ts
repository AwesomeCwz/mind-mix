import { sql } from 'drizzle-orm';
import {
  sqliteTable,
  text,
  integer,
} from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: text('id').primaryKey().default(sql`(lower(hex(randomblob(16))))`),
  username: text('username').notNull().unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  avatarUrl: text('avatar_url'),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
});

export const roles = sqliteTable('roles', {
  id: text('id').primaryKey().default(sql`(lower(hex(randomblob(16))))`),
  name: text('name').notNull(),
  avatarUrl: text('avatar_url'),
  bio: text('bio'),
  skillFile: text('skill_file').notNull(),
  tags: text('tags'), // JSON string
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
});

export const conversations = sqliteTable('conversations', {
  id: text('id').primaryKey().default(sql`(lower(hex(randomblob(16))))`),
  userId: text('user_id').references(() => users.id).notNull(),
  title: text('title').notNull(),
  mode: text('mode', { enum: ['single', 'roundtable', 'forum', 'debate'] }).notNull(),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
});

export const roleConversation = sqliteTable('role_conversation', {
  id: text('id').primaryKey().default(sql`(lower(hex(randomblob(16))))`),
  conversationId: text('conversation_id').references(() => conversations.id).notNull(),
  roleId: text('role_id').references(() => roles.id).notNull(),
  orderIndex: integer('order_index').notNull(),
});

export const messages = sqliteTable('messages', {
  id: text('id').primaryKey().default(sql`(lower(hex(randomblob(16))))`),
  conversationId: text('conversation_id').references(() => conversations.id).notNull(),
  roleId: text('role_id').references(() => roles.id), // null = user
  content: text('content').notNull(),
  messageOrder: integer('message_order').notNull(),
  stage: text('stage'), // 立论/驳论/自由辩/总结
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
});

export const shares = sqliteTable('shares', {
  id: text('id').primaryKey().default(sql`(lower(hex(randomblob(16))))`),
  conversationId: text('conversation_id').references(() => conversations.id).notNull(),
  userId: text('user_id').references(() => users.id).notNull(),
  title: text('title').notNull(),
  likesCount: integer('likes_count').notNull().default(0),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
});

export const comments = sqliteTable('comments', {
  id: text('id').primaryKey().default(sql`(lower(hex(randomblob(16))))`),
  shareId: text('share_id').references(() => shares.id).notNull(),
  userId: text('user_id').references(() => users.id).notNull(),
  content: text('content').notNull(),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
});

export const likes = sqliteTable('likes', {
  id: text('id').primaryKey().default(sql`(lower(hex(randomblob(16))))`),
  shareId: text('share_id').references(() => shares.id).notNull(),
  userId: text('user_id').references(() => users.id).notNull(),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
});
