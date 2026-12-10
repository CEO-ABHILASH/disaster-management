import { z } from 'zod';

/**
 * Strict runtime Zod contracts for every Gemini structured JSON output.
 * Malformed or out-of-range LLM payloads are rejected safely so the
 * deterministic solver can take over without throwing.
 */

export const geminiSwarmReasoningSchema = z.object({
  refinedLogs: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(80),
        reasoning: z.string().trim().min(1).max(400),
        counterfactual: z.string().trim().min(1).max(400).optional(),
        confidence: z.number().finite().min(0).max(1),
      })
    )
    .max(50),
});

export type GeminiSwarmReasoningContract = z.infer<
  typeof geminiSwarmReasoningSchema
>;

export const geminiCopilotDirectiveSchema = z.object({
  intent: z.enum([
    'INJECT_HAZARD',
    'REPRIORITIZE_HUB',
    'TRIGGER_SWARM_CYCLE',
    'EXPLAIN_DECISION',
  ]),
  targetHubId: z.string().trim().min(1).max(64).optional(),
  explanation: z.string().trim().min(1).max(600),
  counterfactual: z.string().trim().min(1).max(600),
});

export type GeminiCopilotDirectiveContract = z.infer<
  typeof geminiCopilotDirectiveSchema
>;

export const geminiVisionHazardSchema = z.object({
  hazardType: z.enum([
    'FLOOD',
    'LANDSLIDE',
    'ROAD_COLLAPSE',
    'SEVERE_STORM',
    'CLEAR',
  ]),
  severity: z.enum(['EXTREME', 'HIGH', 'MODERATE', 'LOW']),
  passableForHeavyTruck: z.boolean(),
  recommendedVehicleType: z.enum([
    'ALL_TERRAIN_VAN',
    'HEAVY_TRUCK',
    'MEDICAL_COLD_CHAIN',
  ]),
  estimatedWaterDepthCm: z.number().finite().min(0).max(1000),
  confidence: z.number().finite().min(0).max(1),
  tacticalSummary: z.string().trim().min(1).max(600),
});

export type GeminiVisionHazardContract = z.infer<
  typeof geminiVisionHazardSchema
>;

/** Validates an untrusted LLM JSON object against a bounded Zod contract. */
export function parseAiContract<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  rawPayload: unknown
): z.infer<TSchema> | null {
  const parsed = schema.safeParse(rawPayload);
  return parsed.success ? parsed.data : null;
}
