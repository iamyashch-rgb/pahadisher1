import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const ADMIN_ROUTE_PREFIX = '/AdminpanelPS';

function buildSecurityHeaders(isSensitiveRoute: boolean): Record<string, string> {
  const isProd = process.env.NODE_ENV === 'production';

  const cspDirectives = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    // Razorpay checkout SDK + Next.js hydration scripts
    `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"} https://checkout.razorpay.com`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://images.unsplash.com https://plus.unsplash.com https://pahadisher.in https://cdn.shopify.com https://*.razorpay.com",
    "media-src 'self' data: blob:",
    "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com",
    "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com https://checkout.razorpay.com https://*.supabase.co wss://*.supabase.co"
  ];

  if (isProd) {
    cspDirectives.push('upgrade-insecure-requests');
  }

  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-DNS-Prefetch-Control': 'off',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(self)',
    'Content-Security-Policy': cspDirectives.join('; ')
  };

  if (isProd) {
    headers['Strict-Transport-Security'] = 'max-age=63072000; includeSubDomains; preload';
  }

  if (isSensitiveRoute) {
    headers['X-Robots-Tag'] = 'noindex, nofollow, noarchive, nosnippet';
    headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, private';
  }

  return headers;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const lowerPath = pathname.toLowerCase();

  // 1. Block old/common admin paths and hidden dotfiles cleanly with 404 (no info leak)
  if (
    lowerPath === '/admin' ||
    lowerPath.startsWith('/admin/') ||
    lowerPath === '/wp-admin' ||
    lowerPath.startsWith('/wp-admin/') ||
    lowerPath === '/wp-login.php' ||
    lowerPath.startsWith('/.env') ||
    lowerPath.startsWith('/.git')
  ) {
    return new NextResponse('Not Found', {
      status: 404,
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex, nofollow'
      }
    });
  }

  // 2. Basic CSRF Origin validation for state-changing API requests
  // Exempt server-to-server Razorpay webhook (which is protected by HMAC signature verification)
  const isApiMutation =
    pathname.startsWith('/api/') &&
    !pathname.startsWith('/api/razorpay/webhook') &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method.toUpperCase());

  if (isApiMutation) {
    const origin = request.headers.get('origin');
    const host = request.headers.get('host');
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
          return NextResponse.json(
            { success: false, error: 'Forbidden: cross-origin request blocked.' },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json(
          { success: false, error: 'Forbidden: invalid origin.' },
          { status: 403 }
        );
      }
    }
  }

  const isSensitiveRoute =
    pathname.startsWith(ADMIN_ROUTE_PREFIX) ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/account');

  const response = NextResponse.next();
  const securityHeaders = buildSecurityHeaders(isSensitiveRoute);
  for (const [key, value] of Object.entries(securityHeaders)) {
    response.headers.set(key, value);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|assets/).*)']
};
