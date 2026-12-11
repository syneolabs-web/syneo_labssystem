import { NextResponse } from 'next/server';
import { OPTIONS, assertSameOrigin, withCors } from '@/lib/auth';
import { HttpError, pingDatabaseBeacon, resetDatabaseCache } from '@/lib/db';

export const dynamic = 'force-dynamic';
export { OPTIONS };

async function handleBeacon(request, defaultSource) {
  const url = new URL(request.url);
  const source = url.searchParams.get('source') || defaultSource;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await pingDatabaseBeacon(source);
      return withCors(
        NextResponse.json(result, {
          headers: { 'Cache-Control': 'no-store, max-age=0' }
        }),
        request
      );
    } catch (e) {
      if (attempt === 0) {
        resetDatabaseCache();
        continue;
      }
      console.error('MongoDB beacon error:', e);
      return withCors(
        NextResponse.json({ ok: false, status: 'reconnecting', error: 'Beacon retry scheduled' }, { status: 503 }),
        request
      );
    }
  }
}

export async function GET(request) {
  const isVercelCron = request.headers.get('user-agent')?.includes('vercel-cron');
  return handleBeacon(request, isVercelCron ? 'vercel-cron' : 'keepalive-get');
}

export async function POST(request) {
  try {
    await assertSameOrigin(request);
  } catch (e) {
    if (e instanceof HttpError) {
      return withCors(NextResponse.json({ error: e.message }, { status: e.status }), request);
    }
    throw e;
  }
  return handleBeacon(request, 'client-beacon');
}
