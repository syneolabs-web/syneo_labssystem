import { NextResponse } from 'next/server';
import { api } from '@/lib/auth';
import { listChatMessages, sendChatMessage } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const GET = api(async ({ user, request }) => {
  const { searchParams } = new URL(request.url);
  const channel = searchParams.get('channel') || 'general';
  const q = searchParams.get('q') || '';
  return NextResponse.json(await listChatMessages(user, channel, q));
});

export const POST = api(async ({ user, body }) => {
  return NextResponse.json(await sendChatMessage(user, body));
});
