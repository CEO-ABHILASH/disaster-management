import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { resolveSafeServerRoute, ServerRouteOutcome } from '@/lib/openRouteService';
import { coordPairSchema, hazardSchema } from '@/lib/schemas/api';
import {
  extractClientIp,
  routeRateLimiter,
  TTLCache,
} from '@/lib/services/resilience';

export const maxDuration = 30;

const routeCache = new TTLCache<ServerRouteOutcome>(60_000);

const routeRequestSchema = z.object({
  origin: coordPairSchema,
  destination: coordPairSchema,
  hazards: z.array(hazardSchema).default([]),
});

export async function POST(request: NextRequest) {
  const ip = extractClientIp(request.headers);
  const limit = routeRateLimiter.consume(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded for route solver.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(limit.resetAfterMs / 1000)) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Malformed JSON body.' }, { status: 400 });
  }

  const parsed = routeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Invalid route calculation payload.',
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const { origin, destination, hazards } = parsed.data;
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
}
