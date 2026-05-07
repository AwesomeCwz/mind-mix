import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from './auth';

export function requireAuth(request: NextRequest): { userId: string } | NextResponse {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');

  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const payload = verifyToken(token);
  if (!payload) {
    return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
  }

  return payload;
}
