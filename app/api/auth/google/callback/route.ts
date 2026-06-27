/**
 * app/api/auth/google/callback/route.ts
 *
 * Step 2 of Google login: Google redirects back here with a one-time `code`.
 * We verify the anti-CSRF `state`, exchange the code for an access token, fetch
 * the user's profile, find/create their account, start a session, and send them
 * on to wherever they were headed.
 *
 * The token exchange happens server-to-server with our client secret — the
 * browser never sees it.
 */

import { NextResponse, type NextRequest } from 'next/server';
import { config, features } from '@/lib/config';
import { findOrCreateByGoogle } from '@/lib/users';
import { createSession } from '@/lib/session';

export async function GET(request: NextRequest) {
  if (!features.google) {
    return NextResponse.redirect(new URL('/login?error=google_not_configured', request.url));
  }

  const url = request.nextUrl;
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');

  // Compare the returned state against the cookie we set in /start (CSRF guard).
  const expectedState = request.cookies.get('g_oauth_state')?.value;
  const next = request.cookies.get('g_oauth_next')?.value ?? '/';

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL('/login?error=google_failed', request.url));
  }

  try {
    // Exchange the authorization code for an access token (server-to-server).
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: config.google.clientId,
        client_secret: config.google.clientSecret,
        redirect_uri: `${config.appUrl}/api/auth/google/callback`,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) throw new Error('Token exchange failed');
    const { access_token } = (await tokenRes.json()) as { access_token: string };

    // Use the token to read the verified profile (stable id, email, name).
    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    if (!profileRes.ok) throw new Error('Userinfo fetch failed');
    const profile = (await profileRes.json()) as {
      sub: string;
      email?: string;
      name?: string;
    };

    // Map the Google identity to one of our accounts and log them in.
    const user = await findOrCreateByGoogle({
      sub: profile.sub,
      email: profile.email ?? null,
      name: profile.name ?? null,
    });
    await createSession(user.id);

    // Clean up the temporary OAuth cookies and continue.
    const response = NextResponse.redirect(new URL(next.startsWith('/') ? next : '/', request.url));
    response.cookies.delete('g_oauth_state');
    response.cookies.delete('g_oauth_next');
    return response;
  } catch {
    return NextResponse.redirect(new URL('/login?error=google_failed', request.url));
  }
}
