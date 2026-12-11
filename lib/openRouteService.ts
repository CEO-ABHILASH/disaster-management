import { WeatherHazardZone } from '@/types';
import { calculateRouteDistanceKm } from '@/lib/tools/geo';
import {
  computeRouteSafetyScore,
  computeSafeDetourWaypoints,
  isRouteIntersectingHazard,
} from '@/lib/tools/hazards';
import { logger } from '@/lib/logger';
import { fetchWithRetry } from '@/lib/services/resilience';

export interface ServerRouteOptions {
  origin: [number, number]; // [lng, lat]
  destination: [number, number]; // [lng, lat]
  hazards?: WeatherHazardZone[];
}

export interface ServerRouteOutcome {
  coordinates: [number, number][];
  directPath: [number, number][];
  distanceKm: number;
  durationMinutes: number;
  safetyScore: number;
  avoidedHazardIds: string[];
  usedDetour: boolean;
  provider: 'GOOGLE_ROUTES_API' | 'OPEN_ROUTE_SERVICE' | 'SWARM_GEOMETRIC_DETOUR';
}

/**
 * Server-side route solver:
 * 1. Calls Google Routes API when GOOGLE_MAPS_API_KEY is configured.
 * 2. Falls back to OpenRouteService when ORS_API_KEY is configured.
 * 3. Always enforces hazard avoidance via computeSafeDetourWaypoints.
 */
export async function resolveSafeServerRoute({
  origin,
  destination,
  hazards = [],
}: ServerRouteOptions): Promise<ServerRouteOutcome> {
  const directPath: [number, number][] = [origin, destination];
  let candidateCoords: [number, number][] | null = null;
  let provider: ServerRouteOutcome['provider'] = 'SWARM_GEOMETRIC_DETOUR';

  const googleMapsKey = process.env.GOOGLE_MAPS_API_KEY;
  if (googleMapsKey && googleMapsKey.trim().length > 10) {
    try {
      const response = await fetchWithRetry(
        'https://routes.googleapis.com/directions/v2:computeRoutes',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': googleMapsKey,
            'X-Goog-FieldMask':
              'routes.duration,routes.distanceMeters,routes.polyline.geoJsonLinestring',
          },
          body: JSON.stringify({
            origin: {
              location: {
                latLng: { latitude: origin[1], longitude: origin[0] },
              },
            },
            destination: {
              location: {
                latLng: { latitude: destination[1], longitude: destination[0] },
              },
            },
            travelMode: 'DRIVE',
            routingPreference: 'TRAFFIC_AWARE',
            polylineEncoding: 'GEO_JSON_LINESTRING',
          }),
        },
        { timeoutMs: 4500, retries: 1 }
      );

      if (response.ok) {
        const data = (await response.json()) as {
          routes?: Array<{
            polyline?: { geoJsonLinestring?: { coordinates?: [number, number][] } };
          }>;
        };
        const coords = data.routes?.[0]?.polyline?.geoJsonLinestring?.coordinates;
        if (Array.isArray(coords) && coords.length >= 2) {
          candidateCoords = coords;
          provider = 'GOOGLE_ROUTES_API';
        }
      }
    } catch (err) {
      logger.warn('Google Routes API fallback to geometric detour', err);
    }
  }

  const orsKey = process.env.ORS_API_KEY;
  if (!candidateCoords && orsKey && orsKey.trim().length > 10) {
    try {
      const response = await fetchWithRetry(
        'https://api.openrouteservice.org/v2/directions/driving-car/geojson',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: orsKey,
          },
          body: JSON.stringify({ coordinates: [origin, destination] }),
        },
        { timeoutMs: 4500, retries: 1 }
      );

      if (response.ok) {
        const data = (await response.json()) as {
          features?: Array<{
            geometry?: { coordinates?: [number, number][] };
          }>;
        };
        const coords = data.features?.[0]?.geometry?.coordinates;
        if (Array.isArray(coords) && coords.length >= 2) {
          candidateCoords = coords;
          provider = 'OPEN_ROUTE_SERVICE';
        }
      }
    } catch (err) {
      logger.warn('OpenRouteService fallback to geometric detour', err);
    }
  }

  const avoidedHazardIds: string[] = [];
  for (const h of hazards) {
    if (isRouteIntersectingHazard(candidateCoords ?? directPath, [h])) {
      avoidedHazardIds.push(h.id);
    }
  }

  let finalCoords: [number, number][];
  let usedDetour = false;

  if (!candidateCoords || isRouteIntersectingHazard(candidateCoords, hazards)) {
    finalCoords = computeSafeDetourWaypoints(origin, destination, hazards);
    usedDetour =
      avoidedHazardIds.length > 0 || isRouteIntersectingHazard(directPath, hazards);
    if (usedDetour) {
      provider = 'SWARM_GEOMETRIC_DETOUR';
    }
  } else {
    finalCoords = candidateCoords;
  }

  const distanceKm = calculateRouteDistanceKm(finalCoords);
  const durationMinutes = Math.max(4, Math.round((distanceKm / 45) * 60));
  const safetyScore = computeRouteSafetyScore(finalCoords, hazards);

  return {
    coordinates: finalCoords,
    directPath,
    distanceKm,
    durationMinutes,
    safetyScore,
    avoidedHazardIds,
    usedDetour,
    provider,
  };
}
