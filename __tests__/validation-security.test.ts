import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import weatherSample from './fixtures/weather_sample.json';
import routeSample from './fixtures/route_sample.json';
import { GET as aiStatusGet } from '@/app/api/ai-status/route';
import { POST as copilotPost } from '@/app/api/copilot/route';
import { GET as healthGet } from '@/app/api/health/route';
import { POST as routesPost } from '@/app/api/routes/route';
import { POST as swarmPost } from '@/app/api/swarm/route';
import { POST as visionPost } from '@/app/api/vision/route';
import { GET as weatherGet, POST as weatherPost } from '@/app/api/weather/route';
import {
  INITIAL_HAZARDS,
  INITIAL_ORDERS,
  INITIAL_RELIEF_HUBS,
  INITIAL_SUPPLIERS,
  INITIAL_VEHICLES,
} from '@/data/logisticsData';
import { sanitizeApiErrorMessage } from '@/lib/api/guard';
import {
  aiStatusRateLimiter,
  copilotRateLimiter,
  routeRateLimiter,
  swarmRateLimiter,
  visionRateLimiter,
  weatherRateLimiter,
} from '@/lib/services/resilience';
import { isRouteIntersectingHazard } from '@/lib/tools/hazards';

describe('API Guard, Validation, Payload Limits, Rate Limiting & Error Sanitization', () => {
  beforeEach(() => {
    weatherRateLimiter.reset();
    routeRateLimiter.reset();
    swarmRateLimiter.reset();
    copilotRateLimiter.reset();
    aiStatusRateLimiter.reset();
    visionRateLimiter.reset();
    vi.restoreAllMocks();
  });

  it('rejects malformed coordinates, invalid query params, bad JSON, wrong Content-Type, and oversized payloads', async () => {
    const badWeatherGet = await weatherGet(
      new NextRequest('http://localhost:3000/api/weather?lat=199&lng=78.4')
    );
    expect(badWeatherGet.status).toBe(400);
    expect(badWeatherGet.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(badWeatherGet.headers.get('Cache-Control')).toContain('no-store');

    const badWeatherPost = await weatherPost(
      new NextRequest('http://localhost:3000/api/weather', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid-json',
      })
    );
    expect(badWeatherPost.status).toBe(400);

    const wrongContentType = await routesPost(
      new NextRequest('http://localhost:3000/api/routes', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: 'not json',
      })
    );
    expect(wrongContentType.status).toBe(415);

    const oversizedPayload = await swarmPost(
      new NextRequest('http://localhost:3000/api/swarm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ padding: 'x'.repeat(600 * 1024) }),
      })
    );
    expect(oversizedPayload.status).toBe(413);

    const badRoutePost = await routesPost(
      new NextRequest('http://localhost:3000/api/routes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ origin: [78.4, 17.4] }),
      })
    );
    expect(badRoutePost.status).toBe(400);

    const badSwarmPost = await swarmPost(
      new NextRequest('http://localhost:3000/api/swarm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          suppliers: [],
          hubs: INITIAL_RELIEF_HUBS,
          vehicles: INITIAL_VEHICLES,
          hazards: INITIAL_HAZARDS,
        }),
      })
    );
    expect(badSwarmPost.status).toBe(400);

    const badCopilotPost = await copilotPost(
      new NextRequest('http://localhost:3000/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ directive: 'a' }),
      })
    );
    expect(badCopilotPost.status).toBe(400);

    const badHealthGet = await healthGet(
      new NextRequest('http://localhost:3000/api/health?verbose=invalid')
    );
    expect(badHealthGet.status).toBe(400);

    const badAiStatusGet = await aiStatusGet(
      new NextRequest('http://localhost:3000/api/ai-status?verbose=invalid')
    );
    expect(badAiStatusGet.status).toBe(400);
  });

  it('sanitizes error messages so local file paths and environment secrets never leak', () => {
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'TEST-SECRET-TOKEN-VALUE-9999';

    const cleaned = sanitizeApiErrorMessage(
      new Error(
        'Failure at C:\\Users\\Dev\\secret.ts with key TEST-SECRET-TOKEN-VALUE-9999'
      )
    );
    expect(cleaned).not.toContain('TEST-SECRET-TOKEN-VALUE-9999');
    expect(cleaned).not.toContain('C:\\Users\\Dev');
    expect(cleaned).toContain('[REDACTED]');
    expect(cleaned).toContain('[path]');

    if (prevKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it('caches Open-Meteo weather responses and serves fallback gracefully when upstream fails', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(weatherSample), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const firstRes = await weatherPost(
      new NextRequest('http://localhost:3000/api/weather', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.1' },
        body: JSON.stringify({ lat: 17.415, lng: 78.445, hazards: INITIAL_HAZARDS }),
      })
    );
    expect(firstRes.status).toBe(200);
    const firstJson = await firstRes.json();
    expect(firstJson.source).toBe('OPEN_METEO_LIVE');
    expect(firstJson.cacheHit).toBe(false);

    const secondRes = await weatherPost(
      new NextRequest('http://localhost:3000/api/weather', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.1' },
        body: JSON.stringify({ lat: 17.415, lng: 78.445, hazards: INITIAL_HAZARDS }),
      })
    );
    const secondJson = await secondRes.json();
    expect(secondJson.cacheHit).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockRejectedValue(new Error('Upstream timeout'));
    const fallbackRes = await weatherPost(
      new NextRequest('http://localhost:3000/api/weather', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.2' },
        body: JSON.stringify({ lat: 19.07, lng: 72.87, hazards: [] }),
      })
    );
    expect(fallbackRes.status).toBe(200);
    const fallbackJson = await fallbackRes.json();
    expect(fallbackJson.source).toBe('TELEMETRY_FALLBACK');
  });

  it('computes safe detours and caches /api/routes responses (verifying route fixture compatibility)', async () => {
    expect(routeSample.routes[0]?.polyline.geoJsonLinestring.coordinates.length).toBe(3);

    const hazards = [
      {
        id: 'HAZ-API-FLOOD',
        type: 'FLOOD' as const,
        severity: 'EXTREME' as const,
        lat: 17.4,
        lng: 78.45,
        radiusKm: 2.0,
        windSpeedKmh: 60,
        precipitationMm: 100,
        advisory: 'Road flooded',
      },
    ];

    const reqBody = JSON.stringify({
      origin: [78.38, 17.4],
      destination: [78.52, 17.4],
      hazards,
    });

    const res1 = await routesPost(
      new NextRequest('http://localhost:3000/api/routes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: reqBody,
      })
    );
    expect(res1.status).toBe(200);
    const data1 = await res1.json();
    expect(data1.usedDetour).toBe(true);
    expect(data1.cacheHit).toBe(false);
    expect(isRouteIntersectingHazard(data1.coordinates, hazards)).toBe(false);

    const res2 = await routesPost(
      new NextRequest('http://localhost:3000/api/routes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: reqBody,
      })
    );
    const data2 = await res2.json();
    expect(data2.cacheHit).toBe(true);
  });

  it('enforces per-IP rate limiting (HTTP 429) and executes copilot directives', async () => {
    const ip = '203.0.113.55';
    for (let i = 0; i < 20; i++) {
      const okRes = await copilotPost(
        new NextRequest('http://localhost:3000/api/copilot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
          body: JSON.stringify({
            directive: 'Explain latest ROUTE_VETO decision',
            suppliers: INITIAL_SUPPLIERS,
            hubs: INITIAL_RELIEF_HUBS,
            vehicles: INITIAL_VEHICLES,
            hazards: INITIAL_HAZARDS,
            existingOrders: INITIAL_ORDERS,
          }),
        })
      );
      expect(okRes.status).toBe(200);
      if (i === 0) {
        const json = await okRes.json();
        expect(json.intent).toBe('EXPLAIN_DECISION');
        expect(json.counterfactual.length).toBeGreaterThan(5);
      }
    }

    const blockedRes = await copilotPost(
      new NextRequest('http://localhost:3000/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
        body: JSON.stringify({
          directive: 'Explain latest ROUTE_VETO decision',
          suppliers: INITIAL_SUPPLIERS,
          hubs: INITIAL_RELIEF_HUBS,
          vehicles: INITIAL_VEHICLES,
          hazards: INITIAL_HAZARDS,
          existingOrders: INITIAL_ORDERS,
        }),
      })
    );
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers.get('Retry-After')).toBeTruthy();
  });

  it('covers 200 valid execution, 415/413/429 guards, and offline fallbacks on /api/swarm, /api/vision, and /api/weather GET', async () => {
    // /api/weather GET valid 200 with offline upstream fallback (both retry attempts fail)
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Network offline'));
    const weatherGetFallback = await weatherGet(
      new NextRequest('http://localhost:3000/api/weather?lat=18.92&lng=77.12', {
        headers: { 'x-forwarded-for': '203.0.113.80' },
      })
    );
    expect(weatherGetFallback.status).toBe(200);
    const weatherGetJson = await weatherGetFallback.json();
    expect(weatherGetJson.source).toBe('TELEMETRY_FALLBACK');
    fetchSpy.mockRestore();

    // /api/swarm POST valid 200
    const swarmOk = await swarmPost(
      new NextRequest('http://localhost:3000/api/swarm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.81' },
        body: JSON.stringify({
          suppliers: INITIAL_SUPPLIERS,
          hubs: INITIAL_RELIEF_HUBS,
          vehicles: INITIAL_VEHICLES,
          hazards: INITIAL_HAZARDS,
          existingOrders: INITIAL_ORDERS,
          scenarioEvent: 'ROUTINE_CYCLE',
          useGeminiAI: false,
        }),
      })
    );
    expect(swarmOk.status).toBe(200);
    const swarmJson = await swarmOk.json();
    expect(swarmJson.reasoningSource).toBe('DETERMINISTIC_SWARM_ENGINE');

    // /api/vision 415 + 429 rate limit
    const visionBadType = await visionPost(
      new NextRequest('http://localhost:3000/api/vision', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain', 'x-forwarded-for': '203.0.113.82' },
        body: 'bad',
      })
    );
    expect(visionBadType.status).toBe(415);

    for (let i = 0; i < 15; i++) {
      const okVision = await visionPost(
        new NextRequest('http://localhost:3000/api/vision', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.83' },
          body: JSON.stringify({ presetId: 'CLEAR_CORRIDOR', useGeminiAI: false }),
        })
      );
      expect(okVision.status).toBe(200);
    }
    const visionRateLimited = await visionPost(
      new NextRequest('http://localhost:3000/api/vision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.83' },
        body: JSON.stringify({ presetId: 'CLEAR_CORRIDOR', useGeminiAI: false }),
      })
    );
    expect(visionRateLimited.status).toBe(429);
  });
});
