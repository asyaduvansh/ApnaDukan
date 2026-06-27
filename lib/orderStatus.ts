/**
 * lib/orderStatus.ts
 *
 * The order fulfilment lifecycle, kept in a CLIENT-SAFE module (no database
 * imports) so both server code and client components (e.g. the tracking
 * timeline) can share the same status list and labels — one source of truth.
 *
 * Flow the shop owner moves an order through:
 *   placed → packed → out_for_delivery → delivered
 *
 * Two statuses live outside that forward flow:
 *   - 'awaiting_payment' — an online order created but not yet paid/verified.
 *   - 'cancelled'        — the owner cancelled the order.
 */

// The ordered forward lifecycle. Index = how far along the order is.
export const ORDER_STATUS_FLOW = [
  'placed',
  'packed',
  'out_for_delivery',
  'delivered',
] as const;

export type OrderStatus =
  | (typeof ORDER_STATUS_FLOW)[number]
  | 'awaiting_payment'
  | 'cancelled';

// Human-friendly labels for every status (used in admin + customer screens).
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_payment: 'Awaiting payment',
  placed: 'Placed',
  packed: 'Packed',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

// Statuses the admin can SET an order to (the forward flow plus cancel). We don't
// allow moving back to 'awaiting_payment' — that's set only by the payment flow.
export const ADMIN_SETTABLE_STATUSES: OrderStatus[] = [
  ...ORDER_STATUS_FLOW,
  'cancelled',
];

// Is this string one the admin is allowed to set? Guards the status-change action.
export function isAdminSettableStatus(value: string): value is OrderStatus {
  return (ADMIN_SETTABLE_STATUSES as string[]).includes(value);
}

// How far along the forward flow a status is (-1 if it's not a flow status).
// The customer timeline uses this to light up completed steps.
export function statusFlowIndex(status: string): number {
  return (ORDER_STATUS_FLOW as readonly string[]).indexOf(status);
}
