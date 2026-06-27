/**
 * app/checkout/page.tsx
 *
 * Checkout entry point (Server Component). It:
 *   1. Requires login — anonymous visitors are sent to /login and back.
 *   2. Loads the customer's saved addresses.
 *   3. Runs each address through the delivery-radius GEOFENCE on the server, so
 *      the UI can show which addresses we can deliver to before ordering.
 *   4. Tells the client whether online payment (Razorpay) is available.
 */

import { redirect } from 'next/navigation';
import Checkout, { type AddressWithArea } from '@/components/checkout/Checkout';
import { getUserId } from '@/lib/user';
import { getAddresses } from '@/lib/addresses';
import { checkDeliveryArea } from '@/lib/geo';
import { isRazorpayConfigured } from '@/lib/razorpay';
import { features } from '@/lib/config';

export const dynamic = 'force-dynamic';

export default async function CheckoutPage() {
  // 1) Protect checkout: only logged-in users can order.
  const userId = await getUserId();
  if (!userId) redirect('/login?next=/checkout');

  // 2) Load saved addresses.
  const addresses = await getAddresses(userId);

  // 3) Compute serviceability for each address (geofence from settings).
  const addressesWithArea: AddressWithArea[] = await Promise.all(
    addresses.map(async (addr) => {
      const area = await checkDeliveryArea(addr.lat, addr.lng);
      return { ...addr, ...area };
    }),
  );

  return (
    <Checkout
      addresses={addressesWithArea}
      razorpayEnabled={isRazorpayConfigured()}
      // Tells the form whether typed-address geocoding is available; if not, we
      // nudge the customer to use the browser's "Use my location" button.
      geocodingEnabled={features.olaMaps}
    />
  );
}
