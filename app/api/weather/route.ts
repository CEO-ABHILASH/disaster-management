import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { INITIAL_HAZARDS } from '@/data/logisticsData';
import { hazardSchema } from '@/lib/schemas/api';
import {
  extractClientIp,
  fetchWithRetry,
  TTLCache,
  weatherRateLimiter,
} from '@/lib/services/resilience';
import { haversineDistanceKm } from '@/lib/tools/geo';
import { WeatherHazardZone, WeatherTelemetry } from '@/types';

export const maxDuration = 30;

const weatherCache = new TTLCache<WeatherTelemetry>(60_000);

const queryCoordSchema = z.object({
  lat: z.coerce.number().min(-90).max(90).default(17.415),
  lng: z.coerce.number().min(-180).max(180).default(78.445),
});

const postWeatherSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  hazards: z.array(hazardSchema).optional(),
});

function describeWmoCode(code: number): string {
  if (code >= 95) return 'Severe Thunderstorm & Squall Advisory';
  if (code >= 80) return 'Heavy Monsoon Downpour';
  if (code >= 61) return 'Sustained Rain & Road Surface Risk';
  if (code >= 45) return 'Low Visibility Mist / Fog';
  if (code >= 1) return 'Overcast Regional Corridor';
  return 'Clear Operational Visibility';
}

async function fetchWeatherSnapshot(
  lat: number,
  lng: number,
  hazards: WeatherHazardZone[]
): Promise<WeatherTelemetry> {
  const hazardSig = hazards.map((h) => `${h.id}:${h.radiusKm}`).join('|');
  const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}:${hazardSig}`;
  const cached = weatherCache.get(cacheKey);
  if (cached) {
    return { ...cached, cacheHit: true };
  }

  const nearbyHazards = hazards.filter(
    (h) => haversineDistanceKm({ lat, lng }, h) <= Math.max(25, h.radiusKm * 5)
  );

  let telemetry: WeatherTelemetry | null = null;

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
      lat
    )}&longitude=${encodeURIComponent(
      lng
    )}&current=temperature_2m,precipitation,weather_code,wind_speed_10m`;

    const res = await fetchWithRetry(
      url,
      { cache: 'no-store' },
      { timeoutMs: 3500, retries: 1 }
    );

    if (res.ok) {
      const data = (await res.json()) as {
        current?: {
          temperature_2m?: number;
          precipitation?: number;
          weather_code?: number;
          wind_speed_10m?: number;
        };
      };
      if (data.current) {
        const weatherCode = Number(data.current.weather_code ?? 0);
        telemetry = {
          lat,
          lng,
          temperatureC: Number(data.current.temperature_2m ?? 26.4),
          windSpeedKmh: Number(data.current.wind_speed_10m ?? 22),
          precipitationMm: Number(data.current.precipitation ?? 0),
          weatherCode,
          conditionSummary: describeWmoCode(weatherCode),
          source: 'OPEN_METEO_LIVE',
          observedAt: new Date().toISOString(),
          nearbyHazards,
          cacheHit: false,
        };
      }
    }
  } catch (err) {
    console.warn('Open-Meteo unavailable, using deterministic weather fallback:', err);
  }

  if (!telemetry) {
    const maxWind = nearbyHazards.reduce((m, h) => Math.max(m, h.windSpeedKmh), 32);
    const maxRain = nearbyHazards.reduce((m, h) => Math.max(m, h.precipitationMm), 18);
    telemetry = {
      lat,
      lng,
      temperatureC: 25.8,
      windSpeedKmh: maxWind,
      precipitationMm: maxRain,
      weatherCode: maxRain > 50 ? 95 : 63,
      conditionSummary:
        maxRain > 50
          ? 'Severe Monsoon Cell & Active Flood Risk'
          : 'Moderate Rainfall — Corridor Monitoring Active',
      source: 'TELEMETRY_FALLBACK',
      observedAt: new Date().toISOString(),
      nearbyHazards,
      cacheHit: false,
    };
  }

  weatherCache.set(cacheKey, telemetry);
  return telemetry;
}

export async function GET(request: NextRequest) {
  const ip = extractClientIp(request.headers);
  const limit = weatherRateLimiter.consume(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded for weather telemetry.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(limit.resetAfterMs / 1000)) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = queryCoordSchema.safeParse({
    lat: searchParams.get('lat') ?? undefined,
    lng: searchParams.get('lng') ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Invalid coordinates supplied for weather telemetry.',
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const snapshot = await fetchWeatherSnapshot(
    parsed.data.lat,
    parsed.data.lng,
    INITIAL_HAZARDS
  );
  return NextResponse.json(snapshot, { status: 200 });
}

export async function POST(request: NextRequest) {
  const ip = extractClientIp(request.headers);
  const limit = weatherRateLimiter.consume(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded for weather telemetry.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(limit.resetAfterMs / 1000)) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Malformed JSON body.' }, { status: 400 });
  }

  const parsed = postWeatherSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Invalid weather request payload.',
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const snapshot = await fetchWeatherSnapshot(
    parsed.data.lat,
    parsed.data.lng,
    parsed.data.hazards ?? INITIAL_HAZARDS
  );
  return NextResponse.json(snapshot, { status: 200 });
}
