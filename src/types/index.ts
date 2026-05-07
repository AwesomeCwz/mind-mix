export interface Role {
  id: string;
  name: string;
  avatarUrl: string | null;
  bio: string | null;
  skillFile: string;
  tags: string | null; // JSON string
}

export interface User {
  id: string;
  username: string;
  email: string;
  avatarUrl: string | null;
}

export interface Message {
  id: string;
  conversationId: string;
  roleId: string | null;
  content: string;
  messageOrder: number;
  stage?: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  mode: 'single' | 'roundtable' | 'forum' | 'debate';
  createdAt: string;
  updatedAt: string;
}

export interface Share {
  id: string;
  conversationId: string;
  userId: string;
  title: string;
  likesCount: number;
  createdAt: string;
}

export interface Comment {
  id: string;
  shareId: string;
  userId: string;
  content: string;
  createdAt: string;
}

export type DiscussionMode = 'roundtable' | 'forum' | 'debate';
