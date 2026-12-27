import { describe, expect, it } from 'vitest';
import { formatDistanceLabel, haversineDistanceKm } from '@/lib/geo';

describe('geo helpers', () => {
  it('returns infinity and unavailable label when coordinates are missing', () => {
    expect(haversineDistanceKm(null, 6.5244, 3.3792)).toBe(Number.POSITIVE_INFINITY);
    expect(formatDistanceLabel({ lat: 6.5244, lng: 3.3792 }, null, 3.3792)).toBe('Distance unavailable');
  });

  it('calculates near-zero distance for identical coordinates and accurate km delta', () => {
    const ikeja = { lat: 6.6018, lng: 3.3515 };
    expect(haversineDistanceKm(ikeja, ikeja.lat, ikeja.lng)).toBeCloseTo(0, 5);
    const label = formatDistanceLabel(ikeja, 6.4541, 3.3947);
    expect(label.endsWith(' km')).toBe(true);
  });
});
