/**
 * lib/orders.ts
 *
 * Data-access layer for ORDERS. Creating an order is the most important write in
 * the app, so it runs inside a single transaction (all-or-nothing): we insert
 * the order, insert each line item with price/name SNAPSHOTS, and decrement
 * stock — and if anything fails, the whole thing rolls back.
 *
 * The money written here comes from a server-computed CartSummary (lib/cart.ts),
 * never from the client.
 */

import { query, queryOne, withTransaction } from './db';
import type { CartSummary } from './cart';

// The address copied into an order at purchase time (so it never changes later).
export interface AddressSnapshot {
  label: string | null;
  address_text: string;
  lat: number | null;
  lng: number | null;
}

export interface OrderItem {
  id: number;
  product_id: number | null;
  name_snapshot: string;
  price_snapshot: number;
  qty: number;
}

export interface Order {
  id: number;
  user_id: string;
  status: string;
  subtotal: number;
  delivery_charge: number;
  total: number;
  payment_method: string;
  payment_status: string;
  address_snapshot: AddressSnapshot;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  created_at: string;
  items: OrderItem[];
}

/**
 * Create an order from a server-priced cart summary.
 *
 * The initial status depends on how it's paid:
 *   - COD      → status 'placed', payment 'pending' (cash collected on delivery).
 *   - Razorpay → status 'awaiting_payment', payment 'pending' until the SERVER
 *     verifies the payment signature (then markOrderPaid flips it to 'paid').
 *
 * @returns the new order's id.
 * @throws if a product ran out of stock between pricing and purchase — the
 *         transaction rolls back so no partial order is saved.
 */
export async function createOrder(params: {
  userId: string;
  summary: CartSummary;
  address: AddressSnapshot;
  paymentMethod: string; // 'cod' | 'razorpay'
  razorpayOrderId?: string | null; // set for online payments
}): Promise<number> {
  const { userId, summary, address, paymentMethod, razorpayOrderId } = params;

  // COD is confirmed immediately; online orders wait for verified payment.
  const status = paymentMethod === 'cod' ? 'placed' : 'awaiting_payment';

  return withTransaction(async (client) => {
    // 1) Insert the order header using the SERVER-computed totals.
    const orderResult = await client.query<{ id: number }>(
      `INSERT INTO orders
         (user_id, status, subtotal, delivery_charge, total,
          payment_method, payment_status, address_snapshot, razorpay_order_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [
        userId,
        status,
        summary.subtotal,
        summary.deliveryCharge,
        summary.total,
        paymentMethod,
        'pending', // becomes 'paid' only after server-side verification (online)
        JSON.stringify(address),
        razorpayOrderId ?? null,
      ],
    );
    const orderId = orderResult.rows[0].id;

    // 2) Insert each line item with name/price snapshots, and decrement stock.
    for (const line of summary.lines) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, name_snapshot, price_snapshot, qty)
         VALUES ($1, $2, $3, $4, $5)`,
        [orderId, line.productId, line.name, line.price, line.qty],
      );

      // Reduce stock, but ONLY if enough is still available. If someone else
      // bought the last unit since we priced the cart, rowCount is 0 → we abort
      // the whole transaction rather than oversell.
      const stockResult = await client.query(
        `UPDATE products SET stock = stock - $2 WHERE id = $1 AND stock >= $2`,
        [line.productId, line.qty],
      );
      if (stockResult.rowCount === 0) {
        throw new Error(`"${line.name}" just went out of stock. Please review your cart.`);
      }
    }

    return orderId;
  });
}

// Raw row shapes (NUMERIC columns come back as strings).
interface OrderRow {
  id: number;
  user_id: string;
  status: string;
  subtotal: string;
  delivery_charge: string;
  total: string;
  payment_method: string;
  payment_status: string;
  address_snapshot: AddressSnapshot;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  created_at: Date;
}
interface OrderItemRow {
  id: number;
  product_id: number | null;
  name_snapshot: string;
  price_snapshot: string;
  qty: number;
}

/**
 * Load one order with its items (for the success page). Returns null if missing.
 * `userId`, when given, restricts access to that customer's own order.
 */
export async function getOrderById(
  id: number,
  userId?: string,
): Promise<Order | null> {
  const order = await queryOne<OrderRow>(
    `SELECT id, user_id, status, subtotal, delivery_charge, total,
            payment_method, payment_status, address_snapshot,
            razorpay_order_id, razorpay_payment_id, created_at
       FROM orders
      WHERE id = $1 ${userId ? 'AND user_id = $2' : ''}`,
    userId ? [id, userId] : [id],
  );
  if (!order) return null;

  const itemRows = await query<OrderItemRow>(
    `SELECT id, product_id, name_snapshot, price_snapshot, qty
       FROM order_items WHERE order_id = $1 ORDER BY id ASC`,
    [id],
  );

  return {
    id: order.id,
    user_id: order.user_id,
    status: order.status,
    subtotal: Number(order.subtotal),
    delivery_charge: Number(order.delivery_charge),
    total: Number(order.total),
    payment_method: order.payment_method,
    payment_status: order.payment_status,
    address_snapshot: order.address_snapshot,
    razorpay_order_id: order.razorpay_order_id,
    razorpay_payment_id: order.razorpay_payment_id,
    created_at: order.created_at.toISOString(),
    items: itemRows.map((r) => ({
      id: r.id,
      product_id: r.product_id,
      name_snapshot: r.name_snapshot,
      price_snapshot: Number(r.price_snapshot),
      qty: r.qty,
    })),
  };
}

/**
 * Mark an online order as PAID after the server has verified the payment
 * signature. Only flips an order that is still pending (so a replayed call can't
 * change anything), and stays scoped to the owning user. Returns true on success.
 */
export async function markOrderPaid(
  orderId: number,
  userId: string,
  razorpayPaymentId: string,
): Promise<boolean> {
  const rows = await query<{ id: number }>(
    `UPDATE orders
        SET payment_status = 'paid', status = 'placed', razorpay_payment_id = $3
      WHERE id = $1 AND user_id = $2 AND payment_status = 'pending'
      RETURNING id`,
    [orderId, userId, razorpayPaymentId],
  );
  return rows.length > 0;
}

/**
 * Minimal lookup used when verifying a payment: returns the order's Razorpay
 * order id (to confirm it matches what the client sent), scoped to the user.
 */
export async function getOrderPaymentInfo(
  orderId: number,
  userId: string,
): Promise<{ id: number; razorpay_order_id: string | null; payment_status: string } | null> {
  return queryOne(
    `SELECT id, razorpay_order_id, payment_status
       FROM orders WHERE id = $1 AND user_id = $2`,
    [orderId, userId],
  );
}
