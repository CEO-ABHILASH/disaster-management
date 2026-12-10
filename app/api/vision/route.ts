import { NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api/handler';
import { visionRequestSchema } from '@/lib/schemas/api';
import { visionRateLimiter } from '@/lib/services/resilience';
import { analyzeHazardPhoto } from '@/lib/services/vision/analyzeHazardPhoto';

export const maxDuration = 30;

export const POST = withApiHandler(
  visionRequestSchema,
  async ({ data }) => {
    const assessment = await analyzeHazardPhoto({
      imageBase64: data.imageBase64,
      mimeType: data.mimeType,
      presetId: data.presetId,
      locationLabel: data.locationLabel,
      useGeminiAI: data.useGeminiAI,
    });

    return NextResponse.json(assessment, { status: 200 });
  },
  {
    method: 'POST',
    rateLimiter: visionRateLimiter,
    maxBodyBytes: 4 * 1024 * 1024, // 4 MB cap for base64 field disaster photos
    rateLimitMessage: 'Rate limit exceeded for Vision hazard analyzer.',
    validationMessage: 'Invalid road/hazard photo payload.',
  }
);
