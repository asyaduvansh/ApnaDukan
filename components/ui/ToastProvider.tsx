'use client';

/**
 * components/ui/ToastProvider.tsx
 *
 * A tiny toast system for quick, non-blocking feedback ("Added to cart",
 * error messages, etc.). Any client component can call useToast().push(...).
 *
 * It's deliberately dependency-free: an array of toasts in context, rendered in
 * a fixed container, each auto-dismissing after a few seconds.
 */

import { createContext, useCallback, useContext, useState } from 'react';

type ToastType = 'success' | 'error' | 'info';
interface Toast {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  // Show a toast. Defaults to an "info" style.
  push: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

// Auto-dismiss delay (ms).
const TOAST_TTL = 2800;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Add a toast and schedule its removal.
  const push = useCallback((message: string, type: ToastType = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), TOAST_TTL);
  }, []);

  return (
    <ToastContext.Provider value={{ push }}>
      {children}

      {/* The toast stack, pinned near the bottom (above the cart bar). */}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto max-w-sm rounded-lg px-4 py-2 text-sm font-medium text-white shadow-lg ${
              t.type === 'error'
                ? 'bg-red-600'
                : t.type === 'success'
                  ? 'bg-emerald-600'
                  : 'bg-gray-900'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// Hook to show toasts. Safe no-op shape if used outside the provider would throw,
// so we surface a clear error during development.
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>.');
  return ctx;
}
