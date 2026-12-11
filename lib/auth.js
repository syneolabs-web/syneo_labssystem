import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { getSessionUser, HttpError, resetDatabaseCache, isAdminRole } from './db';

export const COOKIE = 'syneolab';

const CAPACITOR_ORIGINS = [
  'https://localhost',
  'http://localhost',
  'capacitor://localhost'
];

function normalizeOrigin(origin) {
  return String(origin || '').trim().replace(/\/+$/, '');
}

function getExtraAllowedOrigins() {
  const raw = process.env.ALLOWED_ORIGINS || '';
  return raw
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);
}

async function buildAllowedOrigins(request) {
  const h = request?.headers || (await headers());
  const host = h.get('host');
  const forwardedHost = h.get('x-forwarded-host') || host;
  const allowed = new Set(CAPACITOR_ORIGINS);
  if (forwardedHost) allowed.add(`https://${forwardedHost}`);
  if (host) allowed.add(`http://${host}`);
  if (process.env.APP_URL) allowed.add(normalizeOrigin(process.env.APP_URL));
  for (const extra of getExtraAllowedOrigins()) {
    allowed.add(extra);
  }
  return allowed;
}

export async function getCorsHeaders(request) {
  const h = request?.headers || (await headers());
  const origin = normalizeOrigin(h.get('origin'));
  const corsHeaders = { Vary: 'Origin' };
  if (!origin) return corsHeaders;
  const allowed = await buildAllowedOrigins(request);
  if (allowed.has(origin)) {
    corsHeaders['Access-Control-Allow-Origin'] = origin;
    corsHeaders['Access-Control-Allow-Credentials'] = 'true';
    corsHeaders['Access-Control-Allow-Headers'] = 'Content-Type, Authorization, X-Native-Client';
    corsHeaders['Access-Control-Allow-Methods'] = 'GET, POST, PUT, PATCH, DELETE, OPTIONS';
  }
  return corsHeaders;
}

export async function withCors(response, request) {
  const corsHeaders = await getCorsHeaders(request);
  for (const [k, v] of Object.entries(corsHeaders)) {
    if (k === 'Vary') {
      const existing = response.headers.get('Vary');
      if (!existing) {
        response.headers.set('Vary', v);
      } else if (!existing.split(',').map(s => s.trim().toLowerCase()).includes('origin')) {
        response.headers.set('Vary', `${existing}, Origin`);
      }
    } else {
      response.headers.set(k, v);
    }
  }
  return response;
}

export async function OPTIONS(request) {
  const corsHeaders = await getCorsHeaders(request);
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders
  });
}

function getBearerTokenFromHeaders(h) {
  const authHeader = h?.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

export async function getSessionToken(request) {
  const cookieToken = (await cookies()).get(COOKIE)?.value;
  if (cookieToken) return cookieToken;
  const h = request?.headers || (await headers());
  return getBearerTokenFromHeaders(h);
}

export async function getAuthUser(request) {
  const cookieToken = (await cookies()).get(COOKIE)?.value;
  if (cookieToken) {
    const user = await getSessionUser(cookieToken);
    if (user) return user;
  }
  const h = request?.headers || (await headers());
  const bearerToken = getBearerTokenFromHeaders(h);
  if (bearerToken && bearerToken !== cookieToken) {
    return getSessionUser(bearerToken);
  }
  return null;
}

export function sessionCookie(response, token) {
  response.cookies.set(COOKIE, token, {
    httpOnly: true,
    // Secure whenever the site is served over HTTPS (Vercel/VPS); plain-HTTP local runs would otherwise drop the cookie.
    secure: (process.env.APP_URL || '').startsWith('https://') || process.env.VERCEL === '1',
    sameSite: 'lax',
    path: '/',
    maxAge: token ? 7 * 86400 : 0
  });
  return response;
}

export async function clientKey() {
  const h = await headers();
  return (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || 'local';
}

/** Rejects cross-site writes: the Origin must match the host serving the app, APP_URL, ALLOWED_ORIGINS, or Capacitor origins. */
export async function assertSameOrigin(request) {
  const h = request?.headers || (await headers());
  const origin = normalizeOrigin(h.get('origin'));
  if (!origin) return;
  const allowed = await buildAllowedOrigins(request);
  if (!allowed.has(origin)) throw new HttpError(403, 'Origin is not allowed');
}

async function readJson(request) {
  const raw = await request.text();
  if (raw.length > 100000) throw new HttpError(413, 'Request too large');
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    throw new HttpError(400, 'Invalid JSON');
  }
}

function isTransientMongoError(err) {
  const name = err?.name || '';
  const msg = err?.message || '';
  return (
    name.includes('MongoServerSelectionError') ||
    name.includes('MongoNetworkError') ||
    msg.includes('ENOTFOUND') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

/**
 * Wraps an API handler with origin checks, CORS headers, JSON parsing, authentication and error mapping.
 * options.auth: 'none' | 'user' | 'admin'
 */
export function api(handler, { auth = 'user' } = {}) {
  return async request => {
    if (request.method === 'OPTIONS') {
      return OPTIONS(request);
    }

    const body =
      request.method === 'GET' || request.method === 'HEAD'
        ? null
        : await readJson(request).catch(err => ({ __parseError: err }));
    if (body?.__parseError) {
      const e = body.__parseError;
      return withCors(
        NextResponse.json({ error: e.message || 'Invalid JSON' }, { status: e.status || 400 }),
        request
      );
    }

    const isNativeClient = request.headers.get('x-native-client') === '1';

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (request.method !== 'GET' && request.method !== 'HEAD') {
          await assertSameOrigin(request);
        }
        let user = null;
        if (auth !== 'none') {
          user = await getAuthUser(request);
          if (!user) throw new HttpError(401, 'Please sign in');
          if (auth === 'admin' && !isAdminRole(user)) throw new HttpError(403, 'Administrator access required');
        }
        const result = await handler({ request, body, user, isNativeClient });
        const response =
          result instanceof Response
            ? result
            : NextResponse.json(result ?? { ok: true }, { headers: { 'Cache-Control': 'no-store' } });
        return withCors(response, request);
      } catch (e) {
        if (e instanceof HttpError) {
          return withCors(NextResponse.json({ error: e.message }, { status: e.status }), request);
        }
        if (isTransientMongoError(e) && attempt === 0) {
          resetDatabaseCache();
          continue;
        }
        console.error(e);
        return withCors(
          NextResponse.json({ error: 'The request could not be completed' }, { status: 500 }),
          request
        );
      }
    }
  };
}
