export interface Coordinates {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;

const toRadians = (deg: number): number => (deg * Math.PI) / 180;

/**
 * Computes great-circle distance in kilometers between two coordinate pairs.
 */
export function haversineDistanceKm(
  origin: Coordinates | null,
  targetLat: number | null | undefined,
  targetLng: number | null | undefined,
): number {
  if (!origin || targetLat == null || targetLng == null) {
    return Number.POSITIVE_INFINITY;
  }

  const dLat = toRadians(targetLat - origin.lat);
  const dLng = toRadians(targetLng - origin.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(origin.lat)) *
      Math.cos(toRadians(targetLat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  return EARTH_RADIUS_KM * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function formatDistanceLabel(
  origin: Coordinates | null,
  targetLat: number | null | undefined,
  targetLng: number | null | undefined,
): string {
  const km = haversineDistanceKm(origin, targetLat, targetLng);
  return Number.isFinite(km) ? `${km.toFixed(1)} km` : 'Distance unavailable';
}
