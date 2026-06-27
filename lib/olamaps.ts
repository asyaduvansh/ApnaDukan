/**
 * lib/olamaps.ts
 *
 * Thin wrapper around Ola Maps geocoding: turn a typed address into lat/lng so
 * the geofence (lib/geo.ts) can measure the distance from the store.
 *
 * The API key comes from env via config. If Ola Maps isn't configured, this
 * returns null and the app falls back to the browser's "use my location" button
 * (which gives exact coordinates without any API).
 */

import { config, features } from './config';

export interface GeoPoint {
  lat: number;
  lng: number;
}

/**
 * Geocode a free-text address to coordinates, or null if it can't be resolved
 * (no key configured, network/parse error, or no match). Callers must handle
 * null — never assume a geocode succeeded.
 */
export async function geocodeAddress(addressText: string): Promise<GeoPoint | null> {
  if (!features.olaMaps || !addressText.trim()) return null;

  try {
    const url = new URL('https://api.olamaps.io/places/v1/geocode');
    url.searchParams.set('address', addressText);
    url.searchParams.set('api_key', config.olaMaps.apiKey);

    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) return null;

    // Ola returns geocodingResults[].geometry.location = { lat, lng }.
    const data = (await res.json()) as {
      geocodingResults?: { geometry?: { location?: { lat?: number; lng?: number } } }[];
    };
    const loc = data.geocodingResults?.[0]?.geometry?.location;
    if (typeof loc?.lat !== 'number' || typeof loc?.lng !== 'number') return null;

    return { lat: loc.lat, lng: loc.lng };
  } catch {
    // Any failure → null; the caller decides what to do (e.g. ask for location).
    return null;
  }
}
