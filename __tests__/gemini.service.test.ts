import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  INITIAL_HAZARDS,
  INITIAL_ORDERS,
  INITIAL_RELIEF_HUBS,
  INITIAL_SUPPLIERS,
  INITIAL_SWARM_LOGS,
  INITIAL_VEHICLES,
} from '@/data/logisticsData';
import { aiStatusRateLimiter } from '@/lib/services/resilience';

const generateContentMock = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    models: {
      generateContent: generateContentMock,
    },
  })),
}));

import { GET as aiStatusGet } from '@/app/api/ai-status/route';
import { GET as healthGet } from '@/app/api/health/route';
import { runAutonomousSwarmCycle } from '@/lib/agents/swarmEngine';
import {
  geminiCopilotDirectiveSchema,
  geminiSwarmReasoningSchema,
  parseAiContract,
} from '@/lib/ai/contract';
import {
  enrichSwarmReasoning,
  GEMINI_MODEL_ID,
  getGeminiTelemetryStatus,
  interpretCommanderDirective,
  isGeminiConfigured,
} from '@/lib/services/gemini';

describe('Google AI Studio (GEMINI_API_KEY) Integration, Health Telemetry & Secret Safety', () => {
  const originalEnv = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    aiStatusRateLimiter.reset();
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

  it('rejects placeholder keys and exposes sanitized telemetry on /api/health and /api/ai-status without leaking GEMINI_API_KEY', async () => {
    expect(isGeminiConfigured(undefined)).toBe(false);
    expect(isGeminiConfigured('your_google_ai_studio_api_key_here')).toBe(false);

    const offlineHealthRes = await healthGet(
      new NextRequest('http://localhost:3000/api/health')
    );
    expect(offlineHealthRes.status).toBe(200);
    const offlineHealth = await offlineHealthRes.json();
    expect(offlineHealth.status).toBe('ok');
    expect(offlineHealth.configured).toBe(false);
    expect(offlineHealth.mode).toBe('DETERMINISTIC_FALLBACK');
    expect(offlineHealth.statusLabel).toBe('Fallback Mode • Add GEMINI_API_KEY');

    const fakeSecret = 'TEST-MOCK-GEMINI-SECRET-NEVER-LEAK';
    process.env.GEMINI_API_KEY = fakeSecret;
    expect(isGeminiConfigured()).toBe(true);

    const status = getGeminiTelemetryStatus();
    expect(status.configured).toBe(true);
    expect(status.model).toBe(GEMINI_MODEL_ID);
    expect(status.mode).toBe('LIVE_GEMINI');
    expect(status.statusLabel).toContain('Live');
    expect(JSON.stringify(status)).not.toContain(fakeSecret);

    const healthRes = await healthGet(new NextRequest('http://localhost:3000/api/health'));
    expect(healthRes.status).toBe(200);
    const healthText = await healthRes.text();
    expect(healthText).not.toContain(fakeSecret);
    const parsedHealth = JSON.parse(healthText);
    expect(parsedHealth.status).toBe('ok');
    expect(parsedHealth.configured).toBe(true);
    expect(parsedHealth.model).toBe(GEMINI_MODEL_ID);

    const aiStatusRes = await aiStatusGet(
      new NextRequest('http://localhost:3000/api/ai-status')
    );
    expect(aiStatusRes.status).toBe(200);
    const aiStatusText = await aiStatusRes.text();
    expect(aiStatusText).not.toContain(fakeSecret);
  });

  it('calls @google/genai structured JSON mode for swarm reasoning, stamps agent latencyMs/modelName, and parses copilot directives', async () => {
    process.env.GEMINI_API_KEY = 'TEST-MOCK-GEMINI-SDK-KEY-9876';

    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        refinedLogs: [
          {
            id: INITIAL_SWARM_LOGS[0]?.id ?? 'LOG-SWM-01',
            reasoning: 'Gemini verified hazard corridor closure across Musi River.',
            counterfactual: 'Maintained safe detour margin.',
            confidence: 0.97,
          },
        ],
      }),
    });

    const enriched = await enrichSwarmReasoning({
      logs: INITIAL_SWARM_LOGS,
      hazards: INITIAL_HAZARDS,
      orders: INITIAL_ORDERS,
      scenario: 'ROUTINE_CYCLE',
    });

    expect(enriched.usedGemini).toBe(true);
    expect(enriched.refinedLogs[0]?.reasoning).toContain('Gemini verified');
    expect(generateContentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: GEMINI_MODEL_ID,
        config: expect.objectContaining({ responseMimeType: 'application/json' }),
      })
    );

    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        refinedLogs: [],
      }),
    });

    const swarmResult = await runAutonomousSwarmCycle({
      suppliers: INITIAL_SUPPLIERS,
      hubs: INITIAL_RELIEF_HUBS,
      vehicles: INITIAL_VEHICLES,
      hazards: INITIAL_HAZARDS,
      existingOrders: INITIAL_ORDERS,
      scenarioEvent: 'ROUTINE_CYCLE',
      useGeminiAI: true,
    });

    expect(swarmResult.reasoningSource).toBe('GEMINI_SWARM_AI');
    expect(swarmResult.agentLogs.length).toBeGreaterThan(0);
    expect(
      swarmResult.agentLogs.every(
        (log) =>
          typeof log.latencyMs === 'number' &&
          log.latencyMs >= 1 &&
          log.modelName === GEMINI_MODEL_ID
      )
    ).toBe(true);

    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        intent: 'REPRIORITIZE_HUB',
        targetHubId: 'HUB-HITEC-02',
        explanation: 'Gemini prioritized cold-chain dispatch to HUB-HITEC-02.',
        counterfactual: 'SUP-EAST-03 beats SUP-NORTH-02 on cold-chain TTL.',
      }),
    });

    const directiveRes = await interpretCommanderDirective({
      directive: 'Prioritize cold-chain medical supplies for HITEC hub',
      suppliers: INITIAL_SUPPLIERS,
      hubs: INITIAL_RELIEF_HUBS,
      vehicles: INITIAL_VEHICLES,
      hazards: INITIAL_HAZARDS,
      orders: INITIAL_ORDERS,
    });

    expect(directiveRes.source).toBe('GEMINI_SWARM_AI');
    expect(directiveRes.intent).toBe('REPRIORITIZE_HUB');
  });

  it('falls back cleanly to deterministic swarm engine if @google/genai throws', async () => {
    process.env.GEMINI_API_KEY = 'TEST-MOCK-GEMINI-SDK-KEY-9876';
    generateContentMock.mockRejectedValue(new Error('Quota exceeded'));

    const fallback = await interpretCommanderDirective({
      directive: 'Explain latest ROUTE_VETO decision',
      suppliers: INITIAL_SUPPLIERS,
      hubs: INITIAL_RELIEF_HUBS,
      vehicles: INITIAL_VEHICLES,
      hazards: INITIAL_HAZARDS,
      orders: INITIAL_ORDERS,
    });

    expect(fallback.source).toBe('DETERMINISTIC_SWARM_ENGINE');
    expect(fallback.intent).toBe('EXPLAIN_DECISION');
  });

  it('rejects malformed Gemini JSON responses via zod AI contracts without crashing', () => {
    const badReasoning = parseAiContract(geminiSwarmReasoningSchema, {
      refinedLogs: [{ id: 'L1', confidence: 4.5 }], // invalid confidence > 1 and missing reasoning
    });
    expect(badReasoning).toBeNull();

    const badDirective = parseAiContract(geminiCopilotDirectiveSchema, {
      intent: 'UNSUPPORTED_ACTION',
      explanation: 'Invalid intent test',
      counterfactual: 'None',
    });
    expect(badDirective).toBeNull();
  });
});
