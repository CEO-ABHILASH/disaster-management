import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getGeminiTelemetryStatus } from '@/lib/services/gemini';
import { aiStatusRateLimiter, extractClientIp } from '@/lib/services/resilience';

export const maxDuration = 30;
export const dynamic = 'force-dynamic';

const aiStatusQuerySchema = z.object({
  verbose: z.enum(['0', '1', 'true', 'false']).optional(),
});

export async function GET(request: NextRequest) {
  const ip = extractClientIp(request.headers);
  const limit = aiStatusRateLimiter.consume(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded for AI telemetry status.' },
      {
        status: 429,
        headers: { 'Retry-After': String(Math.ceil(limit.resetAfterMs / 1000)) },
      }
    );
  }

  const queryParsed = aiStatusQuerySchema.safeParse({
    verbose: request.nextUrl.searchParams.get('verbose') ?? undefined,
  });
  if (!queryParsed.success) {
    return NextResponse.json(
      { error: 'Invalid query parameter.', issues: queryParsed.error.issues },
      { status: 400 }
    );
  }

  return NextResponse.json(getGeminiTelemetryStatus(), { status: 200 });
}
