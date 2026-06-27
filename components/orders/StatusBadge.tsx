/**
 * components/orders/StatusBadge.tsx
 *
 * A small coloured pill showing an order's status, with a friendly label. Shared
 * by the admin lists and the customer screens so a status always looks the same.
 * Presentational only (no hooks), so it works in server or client components.
 */

import { ORDER_STATUS_LABELS, type OrderStatus } from '@/lib/orderStatus';

// Colour per status so the owner can scan a list at a glance.
const STATUS_CLASSES: Record<string, string> = {
  awaiting_payment: 'bg-amber-100 text-amber-800',
  placed: 'bg-blue-100 text-blue-800',
  packed: 'bg-indigo-100 text-indigo-800',
  out_for_delivery: 'bg-purple-100 text-purple-800',
  delivered: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-red-100 text-red-700',
};

export default function StatusBadge({ status }: { status: string }) {
  const label = ORDER_STATUS_LABELS[status as OrderStatus] ?? status;
  const cls = STATUS_CLASSES[status] ?? 'bg-gray-100 text-gray-700';
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{label}</span>;
}
