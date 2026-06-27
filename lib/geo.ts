/**
 * lib/geo.ts
 *
 * The delivery-radius GEOFENCE. The store's location and how far it delivers are
 * SETTINGS (store_latitude, store_longitude, delivery_radius_km), so the owner
 * can widen the radius 5 → 7 → 10 km from the admin panel with zero code change.
 *
 * We measure the straight-line (great-circle) distance from the store to the
 * customer's address; if it's within the radius we deliver, otherwise we don't.
 */

import { getSettingNumber } from './settings';

// Great-circle distance between two lat/lng points, in kilometres (haversine).
// Good enough for a small local delivery radius.
export function haversineKm(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const R = 6371; // Earth's mean radius in km
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);

  // Standard haversine formula.
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export interface DeliveryArea {
  serviceable: boolean; // may we deliver to this point?
  distanceKm: number | null; // distance from store (null if we couldn't measure)
  radiusKm: number; // the configured delivery radius (from settings)
  reason: 'ok' | 'no_address_location' | 'too_far' | 'geofence_disabled';
}

/**
 * Decide whether we deliver to a customer's coordinates.
 *
 * Reads the store location + radius from settings each call (so a panel change
 * takes effect immediately). Rules:
 *   - Store location not set (still the 0,0 placeholder) → geofence is disabled,
 *     so we don't block (the owner just hasn't configured it yet).
 *   - Address has no coordinates → we can't measure, so we block and ask for a
 *     precise location.
 *   - Otherwise → serviceable only if distance ≤ radius.
 */
export async function checkDeliveryArea(
  lat: number | null,
  lng: number | null,
): Promise<DeliveryArea> {
  const [storeLat, storeLng, radiusKm] = await Promise.all([
    getSettingNumber('store_latitude'),
    getSettingNumber('store_longitude'),
    getSettingNumber('delivery_radius_km'),
  ]);

  // Treat the seeded 0,0 placeholder as "store location not configured yet".
  const hasStoreLocation = storeLat !== 0 || storeLng !== 0;
  if (!hasStoreLocation) {
    return { serviceable: true, distanceKm: null, radiusKm, reason: 'geofence_disabled' };
  }

  // We need the customer's coordinates to measure the distance.
  if (lat === null || lng === null) {
    return { serviceable: false, distanceKm: null, radiusKm, reason: 'no_address_location' };
  }

  const distanceKm = haversineKm(storeLat, storeLng, lat, lng);
  const serviceable = distanceKm <= radiusKm;
  return {
    serviceable,
    distanceKm,
    radiusKm,
    reason: serviceable ? 'ok' : 'too_far',
  };
}
