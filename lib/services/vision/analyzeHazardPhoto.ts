import { GoogleGenAI } from '@google/genai';
import {
  geminiVisionHazardSchema,
  parseAiContract,
} from '@/lib/ai/contract';
import { logger } from '@/lib/logger';
import { GEMINI_MODEL_ID, isGeminiConfigured } from '@/lib/services/gemini';
import { VisionHazardAssessment, VisionPresetId } from '@/types';

/** Input options for {@link analyzeHazardPhoto} multimodal road hazard inspection. */
export interface AnalyzeHazardPhotoInput {
  imageBase64?: string;
  mimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
  presetId?: VisionPresetId;
  locationLabel?: string;
  useGeminiAI?: boolean;
}

function stripBase64DataPrefix(raw: string): string {
  const idx = raw.indexOf(',');
  return idx >= 0 && raw.slice(0, idx).includes('base64')
    ? raw.slice(idx + 1).trim()
    : raw.trim();
}

function parseJsonResponse(rawText: string): unknown {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

/**
 * Deterministic vision fallback for offline tests and quick sample presets.
 */
export function runDeterministicVisionFallback(
  input: AnalyzeHazardPhotoInput
): VisionHazardAssessment {
  const loc = input.locationLabel ? ` near ${input.locationLabel}` : '';

  if (input.presetId === 'FLOODED_CAUSEWAY') {
    return {
      hazardType: 'FLOOD',
      severity: 'EXTREME',
      passableForHeavyTruck: false,
      recommendedVehicleType: 'ALL_TERRAIN_VAN',
      estimatedWaterDepthCm: 95,
      confidence: 0.94,
      tacticalSummary: `Flash-flood inundation (~95 cm water depth)${loc}; heavy supply trucks prohibited, 4x4 all-terrain bypass mandatory.`,
      source: 'DETERMINISTIC_VISION_FALLBACK',
      model: 'deterministic-vision-rules',
    };
  }

  if (input.presetId === 'BLOCKED_DEBRIS') {
    return {
      hazardType: 'LANDSLIDE',
      severity: 'HIGH',
      passableForHeavyTruck: false,
      recommendedVehicleType: 'ALL_TERRAIN_VAN',
      estimatedWaterDepthCm: 0,
      confidence: 0.91,
      tacticalSummary: `Collapsed rockfall and storm debris blocking arterial lanes${loc}; route veto active until corridor cleared.`,
      source: 'DETERMINISTIC_VISION_FALLBACK',
      model: 'deterministic-vision-rules',
    };
  }

  if (input.presetId === 'CLEAR_CORRIDOR') {
    return {
      hazardType: 'CLEAR',
      severity: 'LOW',
      passableForHeavyTruck: true,
      recommendedVehicleType: 'HEAVY_TRUCK',
      estimatedWaterDepthCm: 0,
      confidence: 0.96,
      tacticalSummary: `Road surface clear${loc}; heavy supply convoys and cold-chain ambulances cleared for transit.`,
      source: 'DETERMINISTIC_VISION_FALLBACK',
      model: 'deterministic-vision-rules',
    };
  }

  const hint = (input.locationLabel ?? '').toLowerCase();
  const isSlide = hint.includes('slide') || hint.includes('debris');
  return {
    hazardType: isSlide ? 'LANDSLIDE' : 'FLOOD',
    severity: 'HIGH',
    passableForHeavyTruck: false,
    recommendedVehicleType: 'ALL_TERRAIN_VAN',
    estimatedWaterDepthCm: isSlide ? 0 : 68,
    confidence: 0.84,
    tacticalSummary: `Conservative hazard assessment from uploaded imagery${loc}; avoid heavy axle weight and prefer alternate corridor.`,
    source: 'DETERMINISTIC_VISION_FALLBACK',
    model: 'deterministic-vision-rules',
  };
}

/**
 * Analyzes field disaster/road photos via Gemini Multimodal (@google/genai) when configured,
 * strictly validating output through geminiVisionHazardSchema with deterministic fallback.
 */
export async function analyzeHazardPhoto(
  input: AnalyzeHazardPhotoInput
): Promise<VisionHazardAssessment> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (apiKey && isGeminiConfigured(apiKey) && input.useGeminiAI !== false) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const candidateModels = Array.from(
        new Set([GEMINI_MODEL_ID, 'gemini-3.5-flash-lite', 'gemini-3.5-flash'])
      );

      const promptText = input.presetId
        ? `Assess disaster logistics road condition scenario "${input.presetId}"${
            input.locationLabel ? ` at "${input.locationLabel}"` : ''
          }. Classify hazardType, severity, passableForHeavyTruck, recommendedVehicleType, estimatedWaterDepthCm, confidence, and concise tacticalSummary.`
        : `Inspect this uploaded field road/disaster image${
            input.locationLabel ? ` near "${input.locationLabel}"` : ''
          } for emergency supply convoy passability. Classify hazardType (FLOOD, LANDSLIDE, ROAD_COLLAPSE, SEVERE_STORM, CLEAR), severity (EXTREME, HIGH, MODERATE, LOW), passableForHeavyTruck, recommendedVehicleType, estimatedWaterDepthCm, confidence (0-1), and tacticalSummary.`;

      const contentsPayload = input.imageBase64
        ? [
            { text: promptText },
            {
              inlineData: {
                mimeType: input.mimeType ?? 'image/jpeg',
                data: stripBase64DataPrefix(input.imageBase64),
              },
            },
          ]
        : promptText;

      for (const model of candidateModels) {
        try {
          const aiPromise = ai.models.generateContent({
            model,
            contents: contentsPayload,
            config: {
              responseMimeType: 'application/json',
              responseJsonSchema: {
                type: 'object',
                properties: {
                  hazardType: {
                    type: 'string',
                    enum: [
                      'FLOOD',
                      'LANDSLIDE',
                      'ROAD_COLLAPSE',
                      'SEVERE_STORM',
                      'CLEAR',
                    ],
                  },
                  severity: {
                    type: 'string',
                    enum: ['EXTREME', 'HIGH', 'MODERATE', 'LOW'],
                  },
                  passableForHeavyTruck: { type: 'boolean' },
                  recommendedVehicleType: {
                    type: 'string',
                    enum: [
                      'ALL_TERRAIN_VAN',
                      'HEAVY_TRUCK',
                      'MEDICAL_COLD_CHAIN',
                    ],
                  },
                  estimatedWaterDepthCm: { type: 'number' },
                  confidence: { type: 'number' },
                  tacticalSummary: { type: 'string' },
                },
                required: [
                  'hazardType',
                  'severity',
                  'passableForHeavyTruck',
                  'recommendedVehicleType',
                  'estimatedWaterDepthCm',
                  'confidence',
                  'tacticalSummary',
                ],
              },
            },
          });

          const timeout = new Promise<null>((resolve) =>
            setTimeout(() => resolve(null), 5500)
          );
          const result = await Promise.race([aiPromise, timeout]);
          if (result?.text) {
            const parsed = parseAiContract(
              geminiVisionHazardSchema,
              parseJsonResponse(result.text)
            );
            if (parsed) {
              return {
                ...parsed,
                source: 'GEMINI_VISION_AI',
                model,
              };
            }
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes('404') || msg.includes('NOT_FOUND')) {
            continue;
          }
          throw err;
        }
      }
    } catch (err) {
      logger.warn('Gemini Vision multimodal fallback active', err);
    }
  }

  return runDeterministicVisionFallback(input);
}
