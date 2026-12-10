import type { Request, Response } from 'express';
import { signPayload, verifySignedPayload } from './security';

const SESSION_COOKIE = 'iutirla_suite_session';
const SESSION_LIFETIME_SECONDS = 12 * 60 * 60;

export function getSessionSecret(): string | null {
  const secret = process.env.AUTH_SESSION_SECRET?.trim() ?? '';
  return secret.length >= 32 ? secret : null;
}

export function setAuthenticatedSession(res: Response, email: string): boolean {
  const secret = getSessionSecret();
  if (!secret) return false;
  const token = signPayload(
    { email: email.toLowerCase(), exp: Date.now() + SESSION_LIFETIME_SECONDS * 1000 },
    secret,
  );
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_LIFETIME_SECONDS}${secure}`,
  );
  return true;
}

export function clearAuthenticatedSession(res: Response): void {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`,
  );
}

export function getAuthenticatedEmail(req: Request): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  const cookieHeader = req.headers.cookie ?? '';
  const rawCookie = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  if (!rawCookie) return null;

  const token = rawCookie.slice(SESSION_COOKIE.length + 1);
  const claims = verifySignedPayload(token, secret);
  if (
    !claims ||
    typeof claims.email !== 'string' ||
    typeof claims.exp !== 'number' ||
    claims.exp <= Date.now()
  ) {
    return null;
  }
  return claims.email.trim().toLowerCase() || null;
}
