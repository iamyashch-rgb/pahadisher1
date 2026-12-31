import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { cookies } from 'next/headers';

export type AdminRole = 'Super Admin' | 'Store Manager' | 'Inventory Admin';

const ADMIN_CONFIG_PATH = path.join(process.cwd(), 'src', 'data', '.admin_config.json');
export const ADMIN_SESSION_COOKIE = 'tps_admin_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const ORDER_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

interface AdminStoredConfig {
  name: string;
  email: string;
  avatar?: string;
  passwordHash: string; // format: salt:hash (hex)
}

export interface AdminSessionPayload {
  sub: string;
  name: string;
  email: string;
  role: AdminRole;
  avatar?: string;
  iat: number;
  exp: number;
}

interface RateLimitEntry {
  attempts: number;
  firstAttemptAt: number;
  lockedUntil: number;
}

// Persist rate-limit map on globalThis so it survives dev hot reloads
const globalForAuth = globalThis as unknown as {
  __tpsLoginAttempts?: Map<string, RateLimitEntry>;
};
const loginAttemptsMap = globalForAuth.__tpsLoginAttempts ?? new Map<string, RateLimitEntry>();
globalForAuth.__tpsLoginAttempts = loginAttemptsMap;

function getSessionSecret(): string {
  const secret = (process.env.ADMIN_SESSION_SECRET || '').trim();
  if (!secret || secret.length < 16) {
    throw new Error('ADMIN_SESSION_SECRET is not configured on the server.');
  }
  return secret;
}

export function hashPassword(password: string, existingSalt?: string): string {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a).digest();
  const bHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

export function readStoredAdminConfig(): AdminStoredConfig | null {
  try {
    if (!fs.existsSync(ADMIN_CONFIG_PATH)) return null;
    const raw = fs.readFileSync(ADMIN_CONFIG_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.passwordHash === 'string') {
      return parsed as AdminStoredConfig;
    }
    return null;
  } catch {
    return null;
  }
}

export function writeStoredAdminConfig(config: AdminStoredConfig): boolean {
  try {
    const dir = path.dirname(ADMIN_CONFIG_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(ADMIN_CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
    return true;
  } catch {
    return false;
  }
}

export function getAdminPublicProfile(): { name: string; email: string; avatar?: string } {
  const stored = readStoredAdminConfig();
  return {
    name: stored?.name || process.env.ADMIN_NAME || 'Store Admin',
    email: stored?.email || process.env.ADMIN_EMAIL || 'admin@thepahadisher.com',
    avatar: stored?.avatar
  };
}

export function isAdminConfigured(): boolean {
  const stored = readStoredAdminConfig();
  const envPwd = (process.env.ADMIN_PASSWORD || '').trim();
  const secret = (process.env.ADMIN_SESSION_SECRET || '').trim();
  return Boolean((stored?.passwordHash || envPwd) && secret.length >= 16);
}

export function verifyAdminPassword(candidate: string): boolean {
  const trimmed = (candidate || '').trim();
  if (!trimmed) return false;

  const stored = readStoredAdminConfig();
  if (stored?.passwordHash) {
    return verifyPasswordHash(trimmed, stored.passwordHash);
  }

  const envPassword = (process.env.ADMIN_PASSWORD || '').trim();
  if (!envPassword) return false;

  return timingSafeStringEqual(trimmed, envPassword);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf-8');
}

function signTokenPayload(payload: object): string {
  const secret = getSessionSecret();
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('hex');
  return `${encodedPayload}.${sig}`;
}

function verifyTokenPayload<T extends { exp?: number }>(token: string): T | null {
  try {
    const secret = getSessionSecret();
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encodedPayload, sigHex] = parts;
    if (!encodedPayload || !sigHex) return null;

    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(encodedPayload)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSig, 'hex');
    const receivedBuf = Buffer.from(sigHex, 'hex');
    if (expectedBuf.length === 0 || expectedBuf.length !== receivedBuf.length) return null;
    if (!crypto.timingSafeEqual(expectedBuf, receivedBuf)) return null;

    const decoded = JSON.parse(base64UrlDecode(encodedPayload)) as T;
    if (typeof decoded.exp !== 'number' || Date.now() > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function createAdminSessionToken(role: AdminRole = 'Super Admin'): {
  token: string;
  session: AdminSessionPayload;
} {
  const profile = getAdminPublicProfile();
  const validRoles: AdminRole[] = ['Super Admin', 'Store Manager', 'Inventory Admin'];
  const safeRole: AdminRole = validRoles.includes(role) ? role : 'Super Admin';
  const now = Date.now();
  const session: AdminSessionPayload = {
    sub: profile.email,
    name: profile.name,
    email: profile.email,
    role: safeRole,
    avatar: profile.avatar,
    iat: now,
    exp: now + SESSION_TTL_MS
  };
  return { token: signTokenPayload(session), session };
}

export async function getVerifiedAdminSession(): Promise<AdminSessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    if (!token) return null;
    return verifyTokenPayload<AdminSessionPayload>(token);
  } catch {
    return null;
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim() || 'unknown';
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSeconds?: number } {
  const now = Date.now();
  const entry = loginAttemptsMap.get(ip);
  if (!entry) return { allowed: true };

  if (entry.lockedUntil && now < entry.lockedUntil) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1000)
    };
  }

  if (now - entry.firstAttemptAt > LOCKOUT_WINDOW_MS) {
    loginAttemptsMap.delete(ip);
    return { allowed: true };
  }

  return { allowed: true };
}

export function recordFailedLogin(ip: string): { locked: boolean; remainingAttempts: number } {
  const now = Date.now();
  const entry = loginAttemptsMap.get(ip);

  if (!entry || now - entry.firstAttemptAt > LOCKOUT_WINDOW_MS) {
    loginAttemptsMap.set(ip, { attempts: 1, firstAttemptAt: now, lockedUntil: 0 });
    return { locked: false, remainingAttempts: MAX_LOGIN_ATTEMPTS - 1 };
  }

  entry.attempts += 1;
  if (entry.attempts >= MAX_LOGIN_ATTEMPTS) {
    entry.lockedUntil = now + LOCKOUT_WINDOW_MS;
    loginAttemptsMap.set(ip, entry);
    return { locked: true, remainingAttempts: 0 };
  }

  loginAttemptsMap.set(ip, entry);
  return { locked: false, remainingAttempts: MAX_LOGIN_ATTEMPTS - entry.attempts };
}

export function clearLoginRateLimit(ip: string): void {
  loginAttemptsMap.delete(ip);
}

// Signed payment verification token issued after valid Razorpay HMAC verification
export interface OrderVerificationPayload {
  orderNumber: string;
  paymentId: string;
  orderId: string;
  exp: number;
}

export function signOrderVerificationToken(data: {
  orderNumber: string;
  paymentId: string;
  orderId: string;
}): string {
  return signTokenPayload({
    orderNumber: data.orderNumber,
    paymentId: data.paymentId,
    orderId: data.orderId,
    exp: Date.now() + ORDER_TOKEN_TTL_MS
  });
}

export function verifyOrderVerificationToken(token: string): OrderVerificationPayload | null {
  return verifyTokenPayload<OrderVerificationPayload>(token);
}

export function getAdminCookieOptions(maxAgeSeconds = Math.floor(SESSION_TTL_MS / 1000)) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds
  };
}
