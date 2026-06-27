'use client';

/**
 * components/auth/LoginForm.tsx
 *
 * The login screen UI. Two ways in:
 *   - Phone OTP: enter number → get a code → enter code → logged in.
 *   - Google:   a button linking to the server OAuth flow (shown disabled when
 *               Google isn't configured, so the page still works).
 *
 * After a successful login we send the customer to `next` (e.g. back to checkout).
 * No passwords or codes are kept here beyond what's needed for the two steps.
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { requestOtpAction, verifyOtpAction } from '@/app/login/actions';

export default function LoginForm({
  googleEnabled,
  next,
}: {
  googleEnabled: boolean;
  next: string;
}) {
  const router = useRouter();

  // Which step we're on, plus the field values and UI state.
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Step 1 → ask the server to send an OTP, then move to the code step.
  async function handleRequest() {
    setError(null);
    setBusy(true);
    const result = await requestOtpAction(phone);
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not send code.');
      return;
    }
    setDevCode(result.devCode ?? null); // shown only in dev mode
    setStep('code');
  }

  // Step 2 → verify the code; on success continue to `next`.
  async function handleVerify() {
    setError(null);
    setBusy(true);
    const result = await verifyOtpAction(phone, code);
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not verify code.');
      return;
    }
    // Refresh so server components see the new session, then go to `next`.
    router.replace(next || '/');
    router.refresh();
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <h1 className="mb-1 text-2xl font-bold">Login</h1>
      <p className="mb-6 text-sm text-gray-500">Log in to place your order.</p>

      {/* --- Phone OTP --- */}
      {step === 'phone' ? (
        <div className="space-y-3">
          <input
            type="tel"
            inputMode="numeric"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone number"
            className={inputClass}
          />
          <button onClick={handleRequest} disabled={busy} className={primaryBtn}>
            {busy ? 'Sending…' : 'Send OTP'}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {/* In dev mode the code is shown here so testing needs no SMS. */}
          {devCode && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-center text-sm text-amber-800">
              Dev mode — your code is <span className="font-bold">{devCode}</span>
            </p>
          )}
          <input
            type="text"
            inputMode="numeric"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Enter 6-digit code"
            className={inputClass}
          />
          <button onClick={handleVerify} disabled={busy} className={primaryBtn}>
            {busy ? 'Verifying…' : 'Verify & continue'}
          </button>
          <button
            onClick={() => {
              setStep('phone');
              setCode('');
              setError(null);
            }}
            className="w-full text-center text-sm text-gray-500"
          >
            ← Change number
          </button>
        </div>
      )}

      {error && <p className="mt-3 text-center text-sm text-red-600">{error}</p>}

      {/* --- Divider --- */}
      <div className="my-6 flex items-center gap-3 text-xs text-gray-400">
        <span className="h-px flex-1 bg-gray-200" />
        OR
        <span className="h-px flex-1 bg-gray-200" />
      </div>

      {/* --- Google --- */}
      {googleEnabled ? (
        <a
          href={`/api/auth/google/start?next=${encodeURIComponent(next)}`}
          className="block rounded-lg border border-gray-300 bg-white py-2.5 text-center text-sm font-semibold"
        >
          Continue with Google
        </a>
      ) : (
        <button
          disabled
          title="Set GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET to enable"
          className="block w-full cursor-not-allowed rounded-lg border border-gray-200 bg-gray-50 py-2.5 text-center text-sm font-semibold text-gray-400"
        >
          Continue with Google (not configured)
        </button>
      )}
    </main>
  );
}

const inputClass =
  'w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-emerald-500';
const primaryBtn =
  'w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50';
