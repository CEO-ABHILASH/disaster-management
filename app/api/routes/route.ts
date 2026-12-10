import { NextResponse } from 'next/server';
import { z } from 'zod';
import { withApiHandler } from '@/lib/api/handler';
import { resolveSafeServerRoute, ServerRouteOutcome } from '@/lib/openRouteService';
import { coordPairSchema, hazardSchema } from '@/lib/schemas/api';
import { routeRateLimiter, TTLCache } from '@/lib/services/resilience';

export const maxDuration = 30;

const routeCache = new TTLCache<ServerRouteOutcome>(60_000);

const routeRequestSchema = z.object({
  origin: coordPairSchema,
  destination: coordPairSchema,
  hazards: z.array(hazardSchema).max(50).default([]),
});

export const POST = withApiHandler(
  routeRequestSchema,
  async ({ data }) => {
    const { origin, destination, hazards } = data;
    const hazardKey = hazards
      .map((h) => `${h.id}:${h.lat.toFixed(3)},${h.lng.toFixed(3)},${h.radiusKm}`)
      .join('|');
    const cacheKey = `${origin[0].toFixed(4)},${origin[1].toFixed(4)}->${destination[0].toFixed(
      4
    )},${destination[1].toFixed(4)}|${hazardKey}`;

    const cached = routeCache.get(cacheKey);
    if (cached) {
      return NextResponse.json({ ...cached, cacheHit: true }, { status: 200 });
    }

    const result = await resolveSafeServerRoute({
      origin,
      destination,
      hazards,
    });

    routeCache.set(cacheKey, result);
    return NextResponse.json({ ...result, cacheHit: false }, { status: 200 });
  },
  {
    method: 'POST',
    rateLimiter: routeRateLimiter,
    rateLimitMessage: 'Rate limit exceeded for route solver.',
    validationMessage: 'Invalid route calculation payload.',
  }
);
