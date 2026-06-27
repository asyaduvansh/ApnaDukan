/**
 * components/orders/StatusTimeline.tsx
 *
 * The customer's order-tracking timeline: Placed → Packed → Out for delivery →
 * Delivered, with completed steps filled in and the current step highlighted.
 *
 * It reads the shared flow from lib/orderStatus (client-safe), so it can't drift
 * from what the admin sets. Cancelled / awaiting-payment orders show a clear
 * one-line state instead of the timeline.
 */

import {
  ORDER_STATUS_FLOW,
  ORDER_STATUS_LABELS,
  statusFlowIndex,
  type OrderStatus,
} from '@/lib/orderStatus';

export default function StatusTimeline({ status }: { status: string }) {
  // Special cases that aren't part of the forward flow.
  if (status === 'cancelled') {
    return (
      <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
        This order was cancelled.
      </p>
    );
  }
  if (status === 'awaiting_payment') {
    return (
      <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">
        Waiting for payment to be confirmed.
      </p>
    );
  }

  // How far along we are; everything up to and including this index is "done".
  const currentIndex = statusFlowIndex(status);

  return (
    <ol className="space-y-3">
      {ORDER_STATUS_FLOW.map((step, index) => {
        const done = index <= currentIndex; // reached this step
        const isCurrent = index === currentIndex; // the live step
        return (
          <li key={step} className="flex items-center gap-3">
            {/* Dot: filled when reached, ring when current. */}
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${
                done ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-400'
              } ${isCurrent ? 'ring-2 ring-emerald-300' : ''}`}
            >
              {done ? '✓' : index + 1}
            </span>
            <span className={`text-sm ${done ? 'font-semibold text-gray-900' : 'text-gray-400'}`}>
              {ORDER_STATUS_LABELS[step as OrderStatus]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
