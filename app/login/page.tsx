/**
 * app/login/page.tsx
 *
 * Login route. A thin server component that reads whether Google is configured
 * (a server-only secret check) and the `next` URL to return to after login, then
 * hands both to the client <LoginForm>.
 */

import LoginForm from '@/components/auth/LoginForm';
import { features } from '@/lib/config';

export const dynamic = 'force-dynamic';

export default function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string };
}) {
  // Where to send the user after a successful login (defaults to home). We only
  // allow internal paths to avoid open-redirects.
  const rawNext = searchParams.next ?? '/';
  const next = rawNext.startsWith('/') ? rawNext : '/';

  return <LoginForm googleEnabled={features.google} next={next} />;
}
