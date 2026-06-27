/**
 * middleware.ts
 *
 * A cheap, edge-level gate for the /admin area: if there's no session cookie at
 * all, redirect to the login page BEFORE any admin page renders. This blocks
 * anonymous visitors early (no admin page code runs, nothing can leak).
 *
 * Middleware can't reach the database, so it only checks that a session cookie
 * EXISTS. The real admin-allowlist check (and validating the session) happens in
 * each admin page via assertAdminAccess() and in each admin action via
 * requireAdmin().
 */

import { NextResponse, type NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  // Our login session cookie (set by lib/session.ts).
  const hasSession = request.cookies.has('ad_session');

  if (!hasSession) {
    // Send them to log in, remembering where they were headed.
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

// Only run this middleware for admin routes.
export const config = {
  matcher: ['/admin/:path*'],
};
