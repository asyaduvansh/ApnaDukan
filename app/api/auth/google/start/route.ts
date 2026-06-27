/**
 * app/api/auth/google/start/route.ts
 *
 * Step 1 of Google login: send the user to Google's consent screen.
 *
 * We generate a random `state` value (stored in a short-lived cookie) to protect
 * against CSRF, remember where to return (`next`), and redirect to Google with
 * our client id + the callback URL. All credentials come from env via config.
 */

import { NextResponse, type NextRequest } from 'next/server';
import { randomBytes } from 'node:crypto';
import { config, features } from '@/lib/config';

export async function GET(request: NextRequest) {
  // If Google isn't configured, don't pretend — bounce back to the login page.
  if (!features.google) {
    return NextResponse.redirect(new URL('/login?error=google_not_configured', request.url));
  }

  // Keep the post-login destination, but only allow internal paths.
  const rawNext = request.nextUrl.searchParams.get('next') ?? '/';
  const next = rawNext.startsWith('/') ? rawNext : '/';

  // Random anti-CSRF token echoed back by Google and checked in the callback.
  const state = randomBytes(16).toString('hex');

  // Build Google's OAuth 2.0 authorization URL.
  const params = new URLSearchParams({
    client_id: config.google.clientId,
    redirect_uri: `${config.appUrl}/api/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

  // Redirect, stashing state + next in httpOnly cookies for the callback to read.
  const response = NextResponse.redirect(authUrl);
  const cookieOpts = { httpOnly: true, sameSite: 'lax' as const, maxAge: 600, path: '/' };
  response.cookies.set('g_oauth_state', state, cookieOpts);
  response.cookies.set('g_oauth_next', next, cookieOpts);
  return response;
}
