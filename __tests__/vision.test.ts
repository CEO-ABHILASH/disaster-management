import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { visionRateLimiter } from '@/lib/services/resilience';

const generateContentMock = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    models: {
      generateContent: generateContentMock,
    },
  })),
}));

import { POST as visionPost } from '@/app/api/vision/route';
import { analyzeHazardPhoto } from '@/lib/services/vision/analyzeHazardPhoto';

describe('Gemini Multimodal Vision Hazard & Road Damage Analyzer', () => {
  const originalEnv = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    visionRateLimiter.reset();
    generateContentMock.mockReset();
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalEnv;
    }
  });

  it('extracts structured hazard assessment via Gemini Vision multimodal call when API key is active', async () => {
    process.env.GEMINI_API_KEY = 'TEST-MOCK-GEMINI-VISION-KEY';
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        hazardType: 'FLOOD',
        severity: 'EXTREME',
        passableForHeavyTruck: false,
        recommendedVehicleType: 'ALL_TERRAIN_VAN',
        estimatedWaterDepthCm: 112,
        confidence: 0.96,
        tacticalSummary:
          'Deep flash-flood submerging Musi approach roadway; divert heavy trucks.',
      }),
    });

    const result = await analyzeHazardPhoto({
      imageBase64: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/',
      mimeType: 'image/jpeg',
      locationLabel: 'Musi River Approach',
    });

    expect(result.source).toBe('GEMINI_VISION_AI');
    expect(result.hazardType).toBe('FLOOD');
    expect(result.severity).toBe('EXTREME');
    expect(result.passableForHeavyTruck).toBe(false);
    expect(result.estimatedWaterDepthCm).toBe(112);
    expect(generateContentMock).toHaveBeenCalledTimes(1);
  });

  it('falls back deterministically when Gemini returns invalid contract fields or throws', async () => {
    process.env.GEMINI_API_KEY = 'TEST-MOCK-GEMINI-VISION-KEY';
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        hazardType: 'ALIEN_INVASION', // Invalid enum rejected by geminiVisionHazardSchema
        severity: 'EXTREME',
      }),
    });

    const invalidContractFallback = await analyzeHazardPhoto({
      presetId: 'BLOCKED_DEBRIS',
      locationLabel: 'Jubilee Ridge',
    });

    expect(invalidContractFallback.source).toBe('DETERMINISTIC_VISION_FALLBACK');
    expect(invalidContractFallback.hazardType).toBe('LANDSLIDE');
    expect(invalidContractFallback.passableForHeavyTruck).toBe(false);

    generateContentMock.mockRejectedValueOnce(new Error('Vision API timeout'));
    const errorFallback = await analyzeHazardPhoto({
      presetId: 'FLOODED_CAUSEWAY',
    });
    expect(errorFallback.source).toBe('DETERMINISTIC_VISION_FALLBACK');
    expect(errorFallback.hazardType).toBe('FLOOD');
    expect(errorFallback.estimatedWaterDepthCm).toBe(95);
  });

  it('validates /api/vision POST requests, rejects empty/oversized payloads, and serves preset analysis', async () => {
    const emptyReq = new NextRequest('http://localhost:3000/api/vision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const emptyRes = await visionPost(emptyReq);
    expect(emptyRes.status).toBe(400);

    const oversizedReq = new NextRequest('http://localhost:3000/api/vision', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': String(5 * 1024 * 1024),
      },
      body: JSON.stringify({ presetId: 'FLOODED_CAUSEWAY' }),
    });
    const oversizedRes = await visionPost(oversizedReq);
    expect(oversizedRes.status).toBe(413);

    const validRes = await visionPost(
      new NextRequest('http://localhost:3000/api/vision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          presetId: 'FLOODED_CAUSEWAY',
          locationLabel: 'Chaderghat Causeway',
        }),
      })
    );
    expect(validRes.status).toBe(200);
    const json = await validRes.json();
    expect(json.hazardType).toBe('FLOOD');
    expect(json.recommendedVehicleType).toBe('ALL_TERRAIN_VAN');
  });
});
