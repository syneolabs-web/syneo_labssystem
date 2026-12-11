import { NextResponse } from 'next/server';
import { api, clientKey, OPTIONS, sessionCookie } from '@/lib/auth';
import { assertNotThrottled, createSession, HttpError, recordFailedLogin, verifyCredentials } from '@/lib/db';

export { OPTIONS };

export const POST = api(async ({ body, isNativeClient }) => {
  // Per IP + account, so colleagues behind one office IP don't lock each other out.
  const key = `${await clientKey()}|${String(body.email || '').trim().toLowerCase().slice(0, 254)}`;
  await assertNotThrottled(key);
  const user = await verifyCredentials(body.email, body.password);
  if (!user) {
    await recordFailedLogin(key);
    throw new HttpError(401, 'Incorrect email or password');
  }
  const token = await createSession(user.id);
  const payload = isNativeClient ? { user, token } : { user };
  return sessionCookie(NextResponse.json(payload), token);
}, { auth: 'none' });
