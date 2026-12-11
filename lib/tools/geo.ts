import { EARTH_RADIUS_KM, KM_PER_DEG_LAT } from '@/lib/constants';
export { KM_PER_DEG_LAT };

/** Converts an angle in degrees to radians. */
export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes Haversine great-circle distance in kilometers between two lat/lng points.
 */
export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Total polyline length in km for GeoJSON [lng, lat][] waypoints.
 */
export function calculateRouteDistanceKm(waypoints: [number, number][]): number {
  if (waypoints.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const ptA = waypoints[i];
    const ptB = waypoints[i + 1];
    if (!ptA || !ptB) continue;
    total += haversineDistanceKm(
      { lat: ptA[1], lng: ptA[0] },
      { lat: ptB[1], lng: ptB[0] }
    );
  }
  return Number(total.toFixed(2));
}

/** Projects a GeoJSON [lng, lat] point into local kilometer offsets from an origin. */
export function toLocalKm(
  point: [number, number],
  originLat: number,
  originLng: number
): { x: number; y: number } {
  const kmPerLng = KM_PER_DEG_LAT * Math.cos(toRadians(originLat));
  return {
    x: (point[0] - originLng) * kmPerLng,
    y: (point[1] - originLat) * KM_PER_DEG_LAT,
  };
}

/** Converts local kilometer offsets back into GeoJSON [lng, lat] coordinates. */
export function fromLocalKm(
  x: number,
  y: number,
  originLat: number,
  originLng: number
): [number, number] {
  const kmPerLng = Math.max(0.01, KM_PER_DEG_LAT * Math.cos(toRadians(originLat)));
  return [
    Number((originLng + x / kmPerLng).toFixed(6)),
    Number((originLat + y / KM_PER_DEG_LAT).toFixed(6)),
  ];
}

/**
 * Computes minimum distance in km between a point and a GeoJSON [lng, lat] segment.
 */
export function pointToSegmentDistanceKm(
  center: { lat: number; lng: number },
  segStart: [number, number],
  segEnd: [number, number]
): number {
  const a = toLocalKm(segStart, center.lat, center.lng);
  const b = toLocalKm(segEnd, center.lat, center.lng);
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abLenSq = abx * abx + aby * aby;

  if (abLenSq < 1e-9) {
    return Math.hypot(a.x, a.y);
  }

  const t = Math.max(0, Math.min(1, (-a.x * abx - a.y * aby) / abLenSq));
  const closestX = a.x + t * abx;
  const closestY = a.y + t * aby;
  return Math.hypot(closestX, closestY);
}

/**
 * Computes initial geographic bearing in degrees (0 = North, 90 = East, 180 = South, 270 = West)
 * between two GeoJSON [lng, lat] coordinates.
 */
export function computeBearingDegrees(
  from: [number, number],
  to: [number, number]
): number {
  const [lng1, lat1] = from;
  const [lng2, lat2] = to;
  if (Math.abs(lng2 - lng1) < 1e-9 && Math.abs(lat2 - lat1) < 1e-9) {
    return 0;
  }

  const phi1 = toRadians(lat1);
  const phi2 = toRadians(lat2);
  const dLambda = toRadians(lng2 - lng1);

  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  const theta = Math.atan2(y, x);
  return ((theta * 180) / Math.PI + 360) % 360;
}

/**
 * Interpolates between two heading angles (0-360 deg) along the shortest circular arc
 * so vehicles turn smoothly around wrap-around boundaries (e.g. 355 deg -> 5 deg).
 */
export function smoothBearingAngle(
  currentDeg: number,
  targetDeg: number,
  factor = 0.15
): number {
  const delta = ((targetDeg - currentDeg + 540) % 360) - 180;
  return ((currentDeg + delta * factor) % 360 + 360) % 360;
}

/**
 * Smoothly interpolates [lng, lat] and directional heading (bearing in degrees)
 * along a multi-point GeoJSON route for normalized progress01 in [0, 1].
 */
export function interpolatePointAlongRoute(
  route: [number, number][],
  progress01: number
): { lng: number; lat: number; bearing: number } {
  if (route.length === 0) {
    return { lng: 78.4867, lat: 17.385, bearing: 0 };
  }
  const firstPt = route[0];
  if (!firstPt) {
    return { lng: 78.4867, lat: 17.385, bearing: 0 };
  }
  if (route.length === 1) {
    return { lng: firstPt[0], lat: firstPt[1], bearing: 0 };
  }

  const clamped = ((progress01 % 1) + 1) % 1;
  const segmentDistances: number[] = [];
  let totalDistance = 0;

  for (let i = 0; i < route.length - 1; i++) {
    const ptA = route[i];
    const ptB = route[i + 1];
    if (!ptA || !ptB) continue;
    const d = haversineDistanceKm(
      { lat: ptA[1], lng: ptA[0] },
      { lat: ptB[1], lng: ptB[0] }
    );
    segmentDistances.push(d);
    totalDistance += d;
  }

  if (totalDistance < 1e-6) {
    const secondPt = route[1] ?? firstPt;
    return {
      lng: firstPt[0],
      lat: firstPt[1],
      bearing: computeBearingDegrees(firstPt, secondPt),
    };
  }

  const targetDist = clamped * totalDistance;
  let accumulated = 0;

  for (let i = 0; i < segmentDistances.length; i++) {
    const segLen = segmentDistances[i] ?? 0;
    if (accumulated + segLen >= targetDist || i === segmentDistances.length - 1) {
      const localT =
        segLen > 1e-6 ? Math.max(0, Math.min(1, (targetDist - accumulated) / segLen)) : 0;
      const p1 = route[i];
      const p2 = route[i + 1];
      if (!p1 || !p2) break;
      return {
        lng: Number((p1[0] + (p2[0] - p1[0]) * localT).toFixed(6)),
        lat: Number((p1[1] + (p2[1] - p1[1]) * localT).toFixed(6)),
        bearing: Math.round(computeBearingDegrees(p1, p2)),
      };
    }
    accumulated += segLen;
  }

  const last = route[route.length - 1] ?? firstPt;
  const prev = route[route.length - 2] ?? firstPt;
  return {
    lng: last[0],
    lat: last[1],
    bearing: Math.round(computeBearingDegrees(prev, last)),
  };
}
