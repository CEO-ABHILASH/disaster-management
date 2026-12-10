import { NextResponse } from 'next/server';
import { z } from 'zod';
import { withApiHandler } from '@/lib/api/handler';
import { getGeminiTelemetryStatus } from '@/lib/services/gemini';
import { aiStatusRateLimiter } from '@/lib/services/resilience';

export const maxDuration = 30;
export const dynamic = 'force-dynamic';

const healthQuerySchema = z.object({
  verbose: z.enum(['0', '1', 'true', 'false']).optional(),
});

export const GET = withApiHandler(
  healthQuerySchema,
  () => NextResponse.json(getGeminiTelemetryStatus(), { status: 200 }),
  {
    method: 'GET',
    rateLimiter: aiStatusRateLimiter,
    rateLimitMessage: 'Rate limit exceeded for health diagnostics.',
    validationMessage: 'Invalid health diagnostic query parameter.',
  }
);
