import { NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  AdminRole,
  checkLoginRateLimit,
  clearLoginRateLimit,
  createAdminSessionToken,
  getAdminCookieOptions,
  getClientIp,
  getVerifiedAdminSession,
  isAdminConfigured,
  recordFailedLogin,
  verifyAdminPassword
} from '@/utils/adminAuth';

export async function GET() {
  const session = await getVerifiedAdminSession();
  if (!session) {
    return NextResponse.json(
      { authenticated: false, user: null },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    {
      authenticated: true,
      role: session.role,
      user: {
        name: session.name,
        email: session.email,
        role: session.role,
        avatar: session.avatar
      }
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: Request) {
  try {
    if (!isAdminConfigured()) {
      return NextResponse.json(
        { success: false, error: 'Admin authentication is not configured on the server.' },
        { status: 500 }
      );
    }

    const ip = getClientIp(request);
    const rateCheck = checkLoginRateLimit(ip);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Too many failed login attempts. Please wait ${Math.ceil((rateCheck.retryAfterSeconds || 60) / 60)} minute(s) before trying again.`
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rateCheck.retryAfterSeconds || 900) }
        }
      );
    }

    const body = await request.json();
    const password = typeof body?.password === 'string' ? body.password : '';
    const requestedRole = (typeof body?.role === 'string' ? body.role : 'Super Admin') as AdminRole;

    if (!verifyAdminPassword(password)) {
      const attemptInfo = recordFailedLogin(ip);
      return NextResponse.json(
        {
          success: false,
          error: attemptInfo.locked
            ? 'Too many failed attempts. Access temporarily locked for 15 minutes.'
            : 'Incorrect security password. Access denied.'
        },
        { status: attemptInfo.locked ? 429 : 401 }
      );
    }

    clearLoginRateLimit(ip);
    const { token, session } = createAdminSessionToken(requestedRole);

    const response = NextResponse.json(
      {
        success: true,
        role: session.role,
        user: {
          name: session.name,
          email: session.email,
          role: session.role,
          avatar: session.avatar
        }
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );

    response.cookies.set(ADMIN_SESSION_COOKIE, token, getAdminCookieOptions());
    return response;
  } catch {
    return NextResponse.json(
      { success: false, error: 'Authentication request failed.' },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json(
    { success: true },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
  response.cookies.set(ADMIN_SESSION_COOKIE, '', getAdminCookieOptions(0));
  return response;
}
