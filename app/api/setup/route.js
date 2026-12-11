import { NextResponse } from 'next/server';
import { api, clientKey, OPTIONS, sessionCookie } from '@/lib/auth';
import { assertNotThrottled, createSession, recordFailedLogin, setupWorkspace } from '@/lib/db';

export { OPTIONS };

export const POST = api(async ({ body, isNativeClient }) => {
  const key = `${await clientKey()}|setup`;
  await assertNotThrottled(key);
  await recordFailedLogin(key); // counts toward the limit so setup cannot be hammered
  const user = await setupWorkspace(body);
  const token = await createSession(user.id);
  const payload = isNativeClient ? { user, token } : { user };
  return sessionCookie(NextResponse.json(payload), token);
}, { auth: 'none' });
