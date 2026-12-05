import type { VercelRequest } from '@vercel/node';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const DEFAULT_FIREBASE_WEB_API_KEY =
  process.env.VITE_FIREBASE_API_KEY?.trim() || 'AIzaSyD5uzbhpcINOZpH4w_aRBzitlKW7DErEI0';

export const DEFAULT_FIREBASE_PROJECT_ID =
  process.env.FIREBASE_PROJECT_ID?.trim() ||
  process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
  'painel-estudante-8b2c';

export interface OAuthTokenPayload {
  sub: string; // Firebase UID
  email: string;
  type: 'code' | 'access' | 'refresh';
  iat: number;
  exp: number;
  client_id?: string;
  redirect_uri?: string;
  code_challenge?: string;
  code_challenge_method?: string;
  scope?: string;
}

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  displayName?: string;
}

export function getRequestOrigin(req: VercelRequest): string {
  const rawProto = req.headers['x-forwarded-proto'];
  const proto = (Array.isArray(rawProto) ? rawProto[0] : rawProto)?.split(',')[0]?.trim() || 'https';
  const rawHost = req.headers['x-forwarded-host'] || req.headers.host;
  const host =
    (Array.isArray(rawHost) ? rawHost[0] : rawHost)?.split(',')[0]?.trim() ||
    'painel-de-estudo-sage.vercel.app';
  return `${proto}://${host}`;
}

export function getOAuthSigningSecret(): Buffer | null {
  const explicit =
    process.env.MCP_OAUTH_SECRET?.trim() ||
    process.env.MCP_API_KEY?.trim() ||
    process.env.MCP_SECRET?.trim();
  if (explicit) {
    return createHash('sha256').update(`painel-mcp-oauth-v1:${explicit}`).digest();
  }

  const serviceSeed =
    process.env.FIREBASE_SERVICE_ACCOUNT?.trim() || process.env.FIREBASE_PRIVATE_KEY?.trim();
  if (serviceSeed) {
    return createHash('sha256').update(`painel-mcp-oauth-sa-v1:${serviceSeed}`).digest();
  }

  return null;
}

export function signOAuthPayload(payload: OAuthTokenPayload): string {
  const secret = getOAuthSigningSecret();
  if (!secret) {
    throw new Error(
      'Segredo OAuth indisponível. Configure FIREBASE_SERVICE_ACCOUNT ou MCP_OAUTH_SECRET na Vercel.'
    );
  }
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signingInput = `${header}.${body}`;
  const sig = createHmac('sha256', secret).update(signingInput).digest('base64url');
  return `${signingInput}.${sig}`;
}

export function verifyOAuthPayload(
  token: string,
  expectedType: OAuthTokenPayload['type']
): OAuthTokenPayload | null {
  const secret = getOAuthSigningSecret();
  if (!secret || !token) return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, body, sig] = parts;
  const signingInput = `${header}.${body}`;
  const expectedSig = createHmac('sha256', secret).update(signingInput).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as OAuthTokenPayload;
    if (!payload || payload.type !== expectedType) return null;
    if (typeof payload.exp !== 'number' || Math.floor(Date.now() / 1000) >= payload.exp) {
      return null;
    }
    if (!payload.sub || !payload.email) return null;
    return payload;
  } catch {
    return null;
  }
}

export function verifyPkceS256(codeVerifier: string, codeChallenge: string): boolean {
  if (!codeVerifier || !codeChallenge) return false;
  const computed = createHash('sha256').update(codeVerifier).digest('base64url');
  const a = Buffer.from(computed);
  const b = Buffer.from(codeChallenge);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function getAllowedMcpEmails(): string[] {
  if (process.env.MCP_ALLOW_ANY_USER === 'true') {
    return [];
  }
  const raw =
    process.env.MCP_ALLOWED_EMAILS?.trim() ||
    process.env.VITE_ALLOWED_EMAILS?.trim() ||
    process.env.DEFAULT_USER_EMAIL?.trim() ||
    process.env.NOTIFICATION_EMAIL?.trim() ||
    'nicolasplcoelho@gmail.com';

  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailAllowedForMcp(email: string): boolean {
  if (process.env.MCP_ALLOW_ANY_USER === 'true') return true;
  const allowed = getAllowedMcpEmails();
  if (allowed.length === 0) return true;
  return allowed.includes(email.trim().toLowerCase());
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser | null> {
  if (!idToken || typeof idToken !== 'string') return null;

  const url = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
    DEFAULT_FIREBASE_WEB_API_KEY
  )}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as {
    users?: Array<{ localId?: string; email?: string; displayName?: string }>;
  };

  const user = data?.users?.[0];
  if (!user?.localId || !user?.email) return null;

  return {
    uid: user.localId,
    email: user.email,
    displayName: user.displayName,
  };
}
