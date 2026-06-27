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
import type { OrderStatus } from './orderStatus';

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
  discount: number;
  coupon_code: string | null;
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
    // 1) Insert the order header using the SERVER-computed totals (incl. any
    //    coupon discount, which was validated server-side in priceCart).
    const orderResult = await client.query<{ id: number }>(
      `INSERT INTO orders
         (user_id, status, subtotal, delivery_charge, discount, coupon_code, total,
          payment_method, payment_status, address_snapshot, razorpay_order_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id`,
      [
        userId,
        status,
        summary.subtotal,
        summary.deliveryCharge,
        summary.discount,
        summary.couponCode,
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
  discount: string;
  coupon_code: string | null;
  total: string;
  payment_method: string;
  payment_status: string;
  address_snapshot: AddressSnapshot;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  created_at: Date;
}

// Shared SELECT column list for full order rows (keeps queries + mapper in sync).
const ORDER_COLUMNS = `
  id, user_id, status, subtotal, delivery_charge, discount, coupon_code, total,
  payment_method, payment_status, address_snapshot,
  razorpay_order_id, razorpay_payment_id, created_at
`;

// Turn a raw order row + its items into a clean Order object.
function mapOrder(order: OrderRow, items: OrderItem[]): Order {
  return {
    id: order.id,
    user_id: order.user_id,
    status: order.status,
    subtotal: Number(order.subtotal),
    delivery_charge: Number(order.delivery_charge),
    discount: Number(order.discount),
    coupon_code: order.coupon_code,
    total: Number(order.total),
    payment_method: order.payment_method,
    payment_status: order.payment_status,
    address_snapshot: order.address_snapshot,
    razorpay_order_id: order.razorpay_order_id,
    razorpay_payment_id: order.razorpay_payment_id,
    created_at: order.created_at.toISOString(),
    items,
  };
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
    `SELECT ${ORDER_COLUMNS} FROM orders
      WHERE id = $1 ${userId ? 'AND user_id = $2' : ''}`,
    userId ? [id, userId] : [id],
  );
  if (!order) return null;

  const items = await getItemsForOrder(id);
  return mapOrder(order, items);
}

// Load the line items of an order, mapped to clean OrderItem objects.
async function getItemsForOrder(orderId: number): Promise<OrderItem[]> {
  const itemRows = await query<OrderItemRow>(
    `SELECT id, product_id, name_snapshot, price_snapshot, qty
       FROM order_items WHERE order_id = $1 ORDER BY id ASC`,
    [orderId],
  );
  return itemRows.map((r) => ({
    id: r.id,
    product_id: r.product_id,
    name_snapshot: r.name_snapshot,
    price_snapshot: Number(r.price_snapshot),
    qty: r.qty,
  }));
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

// ---------------------------------------------------------------------------
// Order LISTS (history / admin) — lightweight summary rows, not full orders.
// ---------------------------------------------------------------------------

// A compact order row for list screens (history + admin). customer_phone is only
// filled for the admin list.
export interface OrderSummary {
  id: number;
  status: string;
  total: number;
  payment_method: string;
  payment_status: string;
  created_at: string;
  item_count: number;
  customer_phone: string | null;
}

interface OrderSummaryRow {
  id: number;
  status: string;
  total: string;
  payment_method: string;
  payment_status: string;
  created_at: Date;
  item_count: string; // count() comes back as a string
  customer_phone: string | null;
}

function mapSummary(r: OrderSummaryRow): OrderSummary {
  return {
    id: r.id,
    status: r.status,
    total: Number(r.total),
    payment_method: r.payment_method,
    payment_status: r.payment_status,
    created_at: r.created_at.toISOString(),
    item_count: Number(r.item_count),
    customer_phone: r.customer_phone,
  };
}

// A customer's own order history, newest first.
export async function getOrdersForUser(userId: string): Promise<OrderSummary[]> {
  const rows = await query<OrderSummaryRow>(
    `SELECT o.id, o.status, o.total, o.payment_method, o.payment_status, o.created_at,
            (SELECT count(*) FROM order_items oi WHERE oi.order_id = o.id) AS item_count,
            NULL AS customer_phone
       FROM orders o
      WHERE o.user_id = $1
      ORDER BY o.created_at DESC`,
    [userId],
  );
  return rows.map(mapSummary);
}

// ALL orders for the admin list, optionally filtered by status. We LEFT JOIN
// users (matching the TEXT user_id against the numeric user id) to show who
// ordered. Capped to keep the page snappy.
export async function getAllOrders(opts: { status?: string } = {}): Promise<OrderSummary[]> {
  const rows = await query<OrderSummaryRow>(
    `SELECT o.id, o.status, o.total, o.payment_method, o.payment_status, o.created_at,
            (SELECT count(*) FROM order_items oi WHERE oi.order_id = o.id) AS item_count,
            u.phone AS customer_phone
       FROM orders o
       LEFT JOIN users u ON u.id::text = o.user_id
      WHERE ($1::text IS NULL OR o.status = $1)
      ORDER BY o.created_at DESC
      LIMIT 200`,
    [opts.status ?? null],
  );
  return rows.map(mapSummary);
}

// Full order for the ADMIN detail screen (no user scoping; admin sees any order).
// Also returns the customer's phone for display + notifications.
export async function getAdminOrderById(
  id: number,
): Promise<{ order: Order; customerPhone: string | null } | null> {
  const order = await queryOne<OrderRow>(`SELECT ${ORDER_COLUMNS} FROM orders WHERE id = $1`, [id]);
  if (!order) return null;

  const items = await getItemsForOrder(id);
  const phoneRow = await queryOne<{ phone: string | null }>(
    'SELECT phone FROM users WHERE id::text = $1',
    [order.user_id],
  );
  return { order: mapOrder(order, items), customerPhone: phoneRow?.phone ?? null };
}

// ---------------------------------------------------------------------------
// Status changes + reorder + reports
// ---------------------------------------------------------------------------

/**
 * Change an order's fulfilment status (admin). Returns the customer's phone (for
 * the notification) when the update happened, or null if no such order existed.
 * The CALLER is responsible for validating `status` is allowed (see orderStatus).
 */
export async function updateOrderStatus(
  id: number,
  status: OrderStatus,
): Promise<{ updated: boolean; customerPhone: string | null }> {
  // Update and, in the same round-trip, fetch the customer's phone for notifying.
  const row = await queryOne<{ phone: string | null }>(
    `WITH upd AS (
       UPDATE orders SET status = $2 WHERE id = $1 RETURNING user_id
     )
     SELECT u.phone FROM upd LEFT JOIN users u ON u.id::text = upd.user_id`,
    [id, status],
  );
  if (!row) return { updated: false, customerPhone: null };
  return { updated: true, customerPhone: row.phone ?? null };
}

/**
 * Items to re-add to the cart for a "Reorder" (the same products + quantities).
 * Scoped to the owning user. Skips items whose product was since deleted (no
 * product_id), and the cart re-prices everything fresh anyway.
 */
export async function getReorderItems(
  orderId: number,
  userId: string,
): Promise<{ productId: number; qty: number }[]> {
  const rows = await query<{ product_id: number; qty: number }>(
    `SELECT oi.product_id, oi.qty
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
      WHERE o.id = $1 AND o.user_id = $2 AND oi.product_id IS NOT NULL`,
    [orderId, userId],
  );
  return rows.map((r) => ({ productId: r.product_id, qty: r.qty }));
}

// We don't count cancelled or not-yet-paid online orders as revenue.
const REVENUE_FILTER = `status NOT IN ('cancelled', 'awaiting_payment')`;

// Simple revenue snapshot for the admin dashboard.
export interface RevenueStats {
  todayRevenue: number;
  todayOrders: number;
  weekRevenue: number;
}

export async function getRevenueStats(): Promise<RevenueStats> {
  const row = await queryOne<{
    today_revenue: string;
    today_orders: string;
    week_revenue: string;
  }>(
    `SELECT
       COALESCE(SUM(total) FILTER (WHERE created_at::date = CURRENT_DATE), 0) AS today_revenue,
       COUNT(*)            FILTER (WHERE created_at::date = CURRENT_DATE)      AS today_orders,
       COALESCE(SUM(total) FILTER (WHERE created_at::date >= CURRENT_DATE - 6), 0) AS week_revenue
     FROM orders
     WHERE ${REVENUE_FILTER}`,
  );
  return {
    todayRevenue: Number(row?.today_revenue ?? 0),
    todayOrders: Number(row?.today_orders ?? 0),
    weekRevenue: Number(row?.week_revenue ?? 0),
  };
}

// Best-selling products by quantity (from snapshots, so it survives product
// deletes/renames). Used on the admin dashboard.
export interface TopProduct {
  name: string;
  qty: number;
  revenue: number;
}

export async function getTopProducts(limit = 5): Promise<TopProduct[]> {
  const rows = await query<{ name: string; qty: string; revenue: string }>(
    `SELECT oi.name_snapshot AS name,
            SUM(oi.qty) AS qty,
            SUM(oi.qty * oi.price_snapshot) AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
      WHERE o.${REVENUE_FILTER}
      GROUP BY oi.name_snapshot
      ORDER BY qty DESC
      LIMIT $1`,
    [limit],
  );
  return rows.map((r) => ({ name: r.name, qty: Number(r.qty), revenue: Number(r.revenue) }));
}
