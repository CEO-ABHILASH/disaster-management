import { GoogleGenAI } from '@google/genai';
import {
  geminiCopilotDirectiveSchema,
  geminiSwarmReasoningSchema,
  parseAiContract,
} from '@/lib/ai/contract';
import { logger } from '@/lib/logger';
import {
  CopilotDirectiveIntent,
  GeminiTelemetryStatus,
  LogisticsVehicle,
  ReliefHub,
  ReliefOrder,
  SupplierWarehouse,
  SwarmAgentLog,
  WeatherHazardZone,
} from '@/types';

/** Configured Gemini Flash model identifier used across server AI routes. */
export const GEMINI_MODEL_ID =
  process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';

/** Checks whether a valid non-placeholder GEMINI_API_KEY is present server-side. */
export function isGeminiConfigured(rawKey = process.env.GEMINI_API_KEY): boolean {
  if (!rawKey) return false;
  const trimmed = rawKey.trim();
  if (trimmed.length < 12) return false;
  if (
    trimmed.includes('your_google_ai_studio') ||
    trimmed.includes('your_gemini_api_key') ||
    trimmed === 'REPLACE_ME'
  ) {
    return false;
  }
  return true;
}

/**
 * Returns non-secret server telemetry metadata describing Gemini readiness.
 */
export function getGeminiTelemetryStatus(): GeminiTelemetryStatus {
  const configured = isGeminiConfigured();
  const mapsKey = process.env.GOOGLE_MAPS_API_KEY?.trim() ?? '';
  const routesConfigured =
    mapsKey.length >= 12 && !mapsKey.includes('your_google_maps');
  const firestoreConfigured = Boolean(
    process.env.FIREBASE_PROJECT_ID?.trim() &&
      process.env.FIREBASE_ACCESS_TOKEN?.trim()
  );

  return {
    status: 'ok',
    configured,
    model: GEMINI_MODEL_ID,
    provider: 'Google AI Studio (@google/genai)',
    mode: configured ? 'LIVE_GEMINI' : 'DETERMINISTIC_FALLBACK',
    statusLabel: configured
      ? `${GEMINI_MODEL_ID} • Live`
      : 'Fallback Mode • Add GEMINI_API_KEY',
    routesConfigured,
    firestoreConfigured,
    checkedAt: new Date().toISOString(),
  };
}

function parseJsonSafely<T>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

async function generateStructuredJson<T>(
  contents: string,
  responseJsonSchema: Record<string, unknown>
): Promise<T | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || !isGeminiConfigured(apiKey)) return null;

  const ai = new GoogleGenAI({ apiKey });
  const candidateModels = Array.from(
    new Set([GEMINI_MODEL_ID, 'gemini-3.5-flash-lite', 'gemini-3.5-flash'])
  );

  for (const model of candidateModels) {
    try {
      const aiPromise = ai.models.generateContent({
        model,
        contents,
        config: {
          responseMimeType: 'application/json',
          responseJsonSchema,
        },
      });
      const timeout = new Promise<null>((resolve) =>
        setTimeout(() => resolve(null), 5000)
      );
      const result = await Promise.race([aiPromise, timeout]);
      if (result?.text) {
        return parseJsonSafely<T>(result.text);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      // Try next fallback model only on 404/model-not-found errors
      if (msg.includes('404') || msg.includes('NOT_FOUND')) {
        continue;
      }
      throw err;
    }
  }

  return null;
}

/** Structured swarm reasoning enhancement payload returned by {@link enrichSwarmReasoning}. */
export interface GeminiReasoningEnhancement {
  refinedLogs: Array<{
    id: string;
    reasoning: string;
    counterfactual?: string;
    confidence: number;
  }>;
  usedGemini: boolean;
}

/**
 * Enriches deterministic swarm agent logs using Gemini Flash JSON output when
 * process.env.GEMINI_API_KEY is configured. Falls back cleanly without throwing.
 */
export async function enrichSwarmReasoning(params: {
  logs: SwarmAgentLog[];
  hazards: WeatherHazardZone[];
  orders: ReliefOrder[];
  scenario: string;
  enableAi?: boolean;
}): Promise<GeminiReasoningEnhancement> {
  if (!isGeminiConfigured() || params.enableAi === false || params.logs.length === 0) {
    return { refinedLogs: [], usedGemini: false };
  }

  try {
    const contextPayload = {
      scenario: params.scenario,
      hazards: params.hazards.map((h) => ({
        id: h.id,
        type: h.type,
        severity: h.severity,
        advisory: h.advisory,
      })),
      orders: params.orders.slice(0, 4).map((o) => ({
        id: o.id,
        supplierId: o.supplierId,
        hubId: o.hubId,
        isColdChain: o.isColdChain,
        spoilageMinutesRemaining: o.spoilageMinutesRemaining,
        routeSafetyScore: o.routeSafetyScore,
      })),
      logs: params.logs.map((l) => ({
        id: l.id,
        role: l.agentRole,
        action: l.action,
        reasoning: l.reasoning,
        counterfactual: l.counterfactual,
      })),
    };

    const rawParsed = await generateStructuredJson<unknown>(
      `Refine these supply chain logistics swarm agent traces concisely (<=28 words per reasoning, preserving exact IDs and numeric constraints):\n${JSON.stringify(
        contextPayload
      )}`,
      {
        type: 'object',
        properties: {
          refinedLogs: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                reasoning: { type: 'string' },
                counterfactual: { type: 'string' },
                confidence: { type: 'number' },
              },
              required: ['id', 'reasoning', 'confidence'],
            },
          },
        },
        required: ['refinedLogs'],
      }
    );

    const parsed = parseAiContract(geminiSwarmReasoningSchema, rawParsed);
    if (parsed) {
      return { refinedLogs: parsed.refinedLogs, usedGemini: true };
    }
  } catch (err) {
    logger.warn('Gemini reasoning enrichment fallback active', err);
  }

  return { refinedLogs: [], usedGemini: false };
}

/** Classified tactical directive intent and reasoning output from {@link interpretCommanderDirective}. */
export interface InterpretedDirective {
  intent: CopilotDirectiveIntent;
  targetHubId?: string;
  targetHazardType?: WeatherHazardZone['type'];
  explanation: string;
  counterfactual: string;
  source: 'GEMINI_SWARM_AI' | 'DETERMINISTIC_SWARM_ENGINE';
}

/**
 * Interprets a natural-language commander directive via Gemini Flash when
 * GEMINI_API_KEY is configured, falling back to deterministic intent classification.
 */
export async function interpretCommanderDirective(params: {
  directive: string;
  suppliers: SupplierWarehouse[];
  hubs: ReliefHub[];
  vehicles: LogisticsVehicle[];
  hazards: WeatherHazardZone[];
  orders: ReliefOrder[];
}): Promise<InterpretedDirective> {
  const q = params.directive.toLowerCase();

  if (isGeminiConfigured()) {
    try {
      const rawParsed = await generateStructuredJson<unknown>(
        `Classify this disaster logistics commander directive into one intent (INJECT_HAZARD, REPRIORITIZE_HUB, TRIGGER_SWARM_CYCLE, EXPLAIN_DECISION) and write a brief operational summary + counterfactual using this live state.\nDirective: "${params.directive}"\nHubs: ${params.hubs
          .map((h) => `${h.id}:${h.urgency}`)
          .join(', ')}\nHazards: ${params.hazards
          .map((z) => `${z.id}:${z.type}(${z.severity})`)
          .join(', ')}\nOrders: ${params.orders
          .slice(0, 4)
          .map((o) => `${o.id}:${o.supplierId}->${o.hubId}(safety=${o.routeSafetyScore})`)
          .join(', ')}`,
        {
          type: 'object',
          properties: {
            intent: {
              type: 'string',
              enum: [
                'INJECT_HAZARD',
                'REPRIORITIZE_HUB',
                'TRIGGER_SWARM_CYCLE',
                'EXPLAIN_DECISION',
              ],
            },
            targetHubId: { type: 'string' },
            explanation: { type: 'string' },
            counterfactual: { type: 'string' },
          },
          required: ['intent', 'explanation', 'counterfactual'],
        }
      );

      const parsed = parseAiContract(geminiCopilotDirectiveSchema, rawParsed);
      if (parsed) {
        return {
          intent: parsed.intent,
          targetHubId: parsed.targetHubId,
          explanation: parsed.explanation,
          counterfactual: parsed.counterfactual,
          source: 'GEMINI_SWARM_AI',
        };
      }
    } catch (err) {
      logger.warn('Gemini copilot directive fallback active', err);
    }
  }

  if (q.includes('flood') || q.includes('storm') || q.includes('hazard') || q.includes('block')) {
    return {
      intent: 'INJECT_HAZARD',
      targetHazardType: q.includes('storm') ? 'SEVERE_STORM' : 'FLOOD',
      explanation:
        'Injecting dynamic flood hazard across primary arterial corridor and triggering autonomous SAFE_ROUTE_NAVIGATOR veto & bypass.',
      counterfactual:
        'Without dynamic hazard injection and ROUTE_VETO, active convoys would cross submerged segments with >85% stall risk.',
      source: 'DETERMINISTIC_SWARM_ENGINE',
    };
  }

  if (
    q.includes('medical') ||
    q.includes('cold') ||
    q.includes('prioritize') ||
    q.includes('urgent') ||
    q.includes('hub')
  ) {
    const matchedHub =
      params.hubs.find((h) => q.includes(h.id.toLowerCase())) ||
      params.hubs.find((h) => h.urgency !== 'CRITICAL') ||
      params.hubs[0];
    return {
      intent: 'REPRIORITIZE_HUB',
      targetHubId: matchedHub?.id,
      explanation: `Escalating ${matchedHub?.name ?? 'target hub'} to CRITICAL cold-chain medical priority and re-running swarm allocation.`,
      counterfactual:
        'Prioritizing cold-chain medical reserves ahead of bulk dry rations protects sub-45m thermal spoilage deadlines.',
      source: 'DETERMINISTIC_SWARM_ENGINE',
    };
  }

  if (q.includes('why') || q.includes('explain') || q.includes('audit') || q.includes('status')) {
    const topOrder = params.orders[0];
    const safeSupCount = params.suppliers.filter((s) => s.status !== 'WEATHER_RISK').length;
    return {
      intent: 'EXPLAIN_DECISION',
      explanation: topOrder
        ? `Order ${topOrder.id} pairs ${topOrder.supplierId} with ${topOrder.hubId} via ${topOrder.vehicleId} (safety score ${topOrder.routeSafetyScore}/100, ${
            topOrder.isColdChain
              ? `cold-chain TTL ${topOrder.spoilageMinutesRemaining}m`
              : 'standard payload'
          }). ${safeSupCount}/${params.suppliers.length} regional depots remain weather-clear.`
        : `Swarm monitors ${params.hazards.length} active hazards and ${safeSupCount} weather-clear depots.`,
      counterfactual:
        topOrder?.counterfactual ??
        'SUP-RIVER-06 was bypassed due to WEATHER_RISK; detours preserve >=90/100 safety margin.',
      source: 'DETERMINISTIC_SWARM_ENGINE',
    };
  }

  return {
    intent: 'TRIGGER_SWARM_CYCLE',
    explanation:
      'Executing full 4-agent collaborative swarm cycle across live weather hazards, regional stock reserves, and fleet capacity.',
    counterfactual:
      'Coordinating all 4 agents atomically avoids double-booking idle vehicles or violating cold-chain spoilage constraints.',
    source: 'DETERMINISTIC_SWARM_ENGINE',
  };
}
