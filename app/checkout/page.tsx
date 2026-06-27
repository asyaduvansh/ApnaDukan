/**
 * app/checkout/page.tsx
 *
 * Checkout entry point (a Server Component). It loads the customer's saved
 * addresses on the server (scoped to their guest id) and hands them to the
 * interactive <Checkout> client component. The cart items and all money come
 * from the client cart + server pricing inside that component.
 */

import Checkout from '@/components/checkout/Checkout';
import { getUserId } from '@/lib/user';
import { getAddresses } from '@/lib/addresses';

export const dynamic = 'force-dynamic';

export default async function CheckoutPage() {
  // Read the guest id WITHOUT creating one (server components can't set cookies).
  // A brand-new visitor simply has no saved addresses yet.
  const userId = getUserId();
  const addresses = userId ? await getAddresses(userId) : [];

  return <Checkout addresses={addresses} />;
}
