import { NextResponse } from 'next/server';
import { api, OPTIONS } from '@/lib/auth';
import { deleteChatChannel, listChatChannels, saveChatChannel } from '@/lib/db';

export const dynamic = 'force-dynamic';
export { OPTIONS };

export const GET = api(async ({ user }) => {
  return NextResponse.json(await listChatChannels(user));
});

export const POST = api(
  async ({ user, body }) => {
    return NextResponse.json(await saveChatChannel(user, body));
  },
  { auth: 'admin' }
);

export const DELETE = api(
  async ({ user, request }) => {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id') || '';
    return NextResponse.json(await deleteChatChannel(user, id));
  },
  { auth: 'admin' }
);
