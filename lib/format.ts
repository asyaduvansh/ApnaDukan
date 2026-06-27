/**
 * lib/format.ts
 *
 * Tiny formatting helpers shared by the UI. The currency SYMBOL is never
 * hardcoded — it comes from the `settings` table (currency_symbol) and is
 * passed in, so the owner could switch ₹ to another symbol from the admin panel.
 */

// Format a money amount with the given symbol, e.g. ("₹", 120) → "₹120".
// Drops the decimals when the amount is a whole number so prices read cleanly.
export function formatMoney(symbol: string, amount: number): string {
  const isWhole = Number.isInteger(amount);
  return `${symbol}${isWhole ? amount : amount.toFixed(2)}`;
}

// Build a digits-only phone string for tel:/wa.me links (strips +, spaces, etc).
export function digitsOnly(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}
