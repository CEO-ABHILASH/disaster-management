import { WeatherHazardZone } from '@/types';
import {
  calculateRouteDistanceKm,
  fromLocalKm,
  haversineDistanceKm,
  pointToSegmentDistanceKm,
  toLocalKm,
} from './geo';

/**
 * Returns all active WeatherHazardZones intersected by any segment of a [lng, lat][] route.
 */
export function findIntersectingHazards(
  waypoints: [number, number][],
  hazards: WeatherHazardZone[]
): WeatherHazardZone[] {
  if (waypoints.length === 0 || hazards.length === 0) return [];

  const matched = new Map<string, WeatherHazardZone>();
  if (waypoints.length === 1) {
    const first = waypoints[0];
    if (!first) return [];
    const pt = { lat: first[1], lng: first[0] };
    for (const hazard of hazards) {
      if (haversineDistanceKm(pt, hazard) <= hazard.radiusKm) {
        matched.set(hazard.id, hazard);
      }
    }
    return Array.from(matched.values());
  }

  for (let i = 0; i < waypoints.length - 1; i++) {
    const startPt = waypoints[i];
    const endPt = waypoints[i + 1];
    if (!startPt || !endPt) continue;
    for (const hazard of hazards) {
      const dist = pointToSegmentDistanceKm(
        { lat: hazard.lat, lng: hazard.lng },
        startPt,
        endPt
      );
      if (dist <= hazard.radiusKm) {
        matched.set(hazard.id, hazard);
      }
    }
  }

  return Array.from(matched.values());
}

/**
 * Checks whether any segment of a [lng, lat][] polyline intersects a hazard buffer.
 */
export function isRouteIntersectingHazard(
  waypoints: [number, number][],
  hazards: WeatherHazardZone[]
): boolean {
  return findIntersectingHazards(waypoints, hazards).length > 0;
}

/**
 * Scores a route from 0-100 based on minimum clearance from all hazard zone perimeters.
 */
export function computeRouteSafetyScore(
  waypoints: [number, number][],
  hazards: WeatherHazardZone[]
): number {
  if (waypoints.length < 2) return 100;
  if (hazards.length === 0) return 99;

  let minRatio = Infinity;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const startPt = waypoints[i];
    const endPt = waypoints[i + 1];
    if (!startPt || !endPt) continue;
    for (const hazard of hazards) {
      const dist = pointToSegmentDistanceKm(
        { lat: hazard.lat, lng: hazard.lng },
        startPt,
        endPt
      );
      const ratio = dist / Math.max(0.25, hazard.radiusKm);
      if (ratio < minRatio) minRatio = ratio;
    }
  }

  if (minRatio <= 1) {
    return Math.max(12, Math.round(minRatio * 45));
  }
  if (minRatio >= 2.5) return 98;
  return Math.min(98, Math.round(78 + ((minRatio - 1) / 1.5) * 20));
}

function buildArcAroundHazard(
  start: [number, number],
  end: [number, number],
  hazard: WeatherHazardZone,
  side: 1 | -1,
  clearanceKm: number
): [number, number][] {
  const refLat = hazard.lat;
  const refLng = hazard.lng;
  const a = toLocalKm(start, refLat, refLng);
  const b = toLocalKm(end, refLat, refLng);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.max(0.05, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy * side;
  const py = ux * side;

  const r = hazard.radiusKm + clearanceKm;
  return [
    start,
    fromLocalKm(px * r - ux * (r * 0.65), py * r - uy * (r * 0.65), refLat, refLng),
    fromLocalKm(px * (r * 1.08), py * (r * 1.08), refLat, refLng),
    fromLocalKm(px * r + ux * (r * 0.65), py * r + uy * (r * 0.65), refLat, refLng),
    end,
  ];
}

/**
 * Generates hazard-free [lng, lat][] detour waypoints around active WeatherHazardZones.
 */
export function computeSafeDetourWaypoints(
  origin: [number, number],
  destination: [number, number],
  hazards: WeatherHazardZone[]
): [number, number][] {
  const direct: [number, number][] = [origin, destination];
  const initialHits = findIntersectingHazards(direct, hazards);

  if (initialHits.length === 0) {
    const mid: [number, number] = [
      Number(((origin[0] + destination[0]) / 2).toFixed(6)),
      Number(((origin[1] + destination[1]) / 2).toFixed(6)),
    ];
    return [origin, mid, destination];
  }

  const clearances = [0.9, 1.8, 3.0, 4.8, 7.5];
  const candidates: [number, number][][] = [];

  for (const hazard of initialHits) {
    for (const clearance of clearances) {
      for (const side of [1, -1] as const) {
        candidates.push(buildArcAroundHazard(origin, destination, hazard, side, clearance));
      }
    }
  }

  const safeCandidates = candidates.filter(
    (path) => !isRouteIntersectingHazard(path, hazards)
  );
  if (safeCandidates.length > 0) {
    safeCandidates.sort(
      (p1, p2) => calculateRouteDistanceKm(p1) - calculateRouteDistanceKm(p2)
    );
    return safeCandidates[0] ?? direct;
  }

  let refined: [number, number][] = [...direct];
  for (let pass = 0; pass < 4; pass++) {
    const startRefined = refined[0];
    if (!startRefined) break;
    const nextPath: [number, number][] = [startRefined];
    let changed = false;

    for (let i = 0; i < refined.length - 1; i++) {
      const segStart = refined[i];
      const segEnd = refined[i + 1];
      if (!segStart || !segEnd) continue;
      const segHits = findIntersectingHazards([segStart, segEnd], hazards);

      if (segHits.length === 0) {
        nextPath.push(segEnd);
        continue;
      }

      changed = true;
      const targetHazard = segHits[0];
      if (!targetHazard) {
        nextPath.push(segEnd);
        continue;
      }
      let bestSeg: [number, number][] | null = null;
      let bestScore = Infinity;

      for (const clearance of clearances) {
        for (const side of [1, -1] as const) {
          const arc = buildArcAroundHazard(segStart, segEnd, targetHazard, side, clearance);
          const hitsRemaining = findIntersectingHazards(arc, hazards).length;
          const dist = calculateRouteDistanceKm(arc);
          const penalty = hitsRemaining * 1000 + dist;
          if (penalty < bestScore) {
            bestScore = penalty;
            bestSeg = arc;
          }
        }
      }

      if (bestSeg) {
        nextPath.push(...bestSeg.slice(1));
      } else {
        nextPath.push(segEnd);
      }
    }

    refined = nextPath;
    if (!changed || !isRouteIntersectingHazard(refined, hazards)) {
      break;
    }
  }

  return refined;
}
