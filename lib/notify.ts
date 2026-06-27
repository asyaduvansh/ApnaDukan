/**
 * lib/notify.ts
 *
 * Pluggable customer NOTIFICATIONS (e.g. "your order is out for delivery").
 *
 * Design goals from the brief:
 *   - Provider is swappable later (WhatsApp now, something else later).
 *   - If no provider/key is configured, SKIP SILENTLY — never crash the order
 *     flow just because notifications aren't set up.
 *
 * Everything here is wrapped so a failure to notify can never break the action
 * that triggered it (changing an order's status).
 */

import { config } from './config';
import { ORDER_STATUS_LABELS, type OrderStatus } from './orderStatus';

// A notification channel: given a phone and a message, try to deliver it.
interface NotifyChannel {
  send(toPhone: string, message: string): Promise<void>;
}

// --- Provider implementations -------------------------------------------------

// Dev/log provider: just prints the message. Useful for local testing.
const logChannel: NotifyChannel = {
  async send(toPhone, message) {
    // eslint-disable-next-line no-console
    console.log(`[NOTIFY:log] → ${toPhone}: ${message}`);
  },
};

// WhatsApp Cloud API (Meta). Sends a plain text message. Requires token + phone id.
const whatsappCloudChannel: NotifyChannel = {
  async send(toPhone, message) {
    const { token, phoneId } = config.notify.whatsapp;
    if (!token || !phoneId) throw new Error('WhatsApp not fully configured.');

    await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: toPhone,
        type: 'text',
        text: { body: message },
      }),
    });
  },
};

// Map provider names (from config) to their implementation. Adding a new provider
// is just one more entry here — callers never change.
const CHANNELS: Record<string, NotifyChannel> = {
  log: logChannel,
  whatsapp_cloud: whatsappCloudChannel,
};

// Pick the configured channel, or null when notifications are disabled.
function getChannel(): NotifyChannel | null {
  return CHANNELS[config.notify.provider] ?? null;
}

/**
 * Low-level send. Skips silently when notifications are off or there's no phone,
 * and swallows any provider error so the caller is never affected.
 */
export async function sendNotification(toPhone: string | null, message: string): Promise<void> {
  const channel = getChannel();
  if (!channel || !toPhone) return; // disabled or unknown recipient → skip

  try {
    await channel.send(toPhone, message);
  } catch (error) {
    // Log and move on — a notification failure must not break the order flow.
    // eslint-disable-next-line no-console
    console.warn('[NOTIFY] failed to send (ignored):', error);
  }
}

/**
 * Notify a customer that their order's status changed. Builds a friendly message
 * from the store name + status label and hands it to the configured provider.
 */
export async function notifyOrderStatusChange(params: {
  toPhone: string | null;
  orderId: number;
  status: OrderStatus;
  storeName: string;
}): Promise<void> {
  const label = ORDER_STATUS_LABELS[params.status] ?? params.status;
  const message = `${params.storeName}: your order #${params.orderId} is now "${label}".`;
  await sendNotification(params.toPhone, message);
}
