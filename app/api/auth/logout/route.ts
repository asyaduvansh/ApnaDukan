/**
 * app/api/auth/logout/route.ts
 *
 * Logs the user out: deletes their session row, clears the cookie, and sends them
 * back to the home page. Implemented as a route so a simple link/button can hit it.
 */

import { NextResponse, type NextRequest } from 'next/server';
import { destroySession } from '@/lib/session';

export async function GET(request: NextRequest) {
  await destroySession();
  return NextResponse.redirect(new URL('/', request.url));
}
