import { NextResponse } from 'next/server';
import { api, getSessionToken, OPTIONS, sessionCookie } from '@/lib/auth';
import { deleteSession } from '@/lib/db';

export { OPTIONS };

export const POST = api(async ({ request }) => {
  const token = await getSessionToken(request);
  if (token) await deleteSession(token);
  return sessionCookie(NextResponse.json({ ok: true }), '');
}, { auth: 'none' });
