import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { runAutonomousSwarmCycle } from '@/lib/agents/swarmEngine';
import {
  hazardSchema,
  hubSchema,
  orderSchema,
  supplierSchema,
  vehicleSchema,
} from '@/lib/schemas/api';
import { interpretCommanderDirective } from '@/lib/services/gemini';
import { copilotRateLimiter, extractClientIp } from '@/lib/services/resilience';
import { CopilotResponse } from '@/types';

export const maxDuration = 30;

const copilotRequestSchema = z.object({
  directive: z.string().min(2).max(500),
  suppliers: z.array(supplierSchema).min(1),
  hubs: z.array(hubSchema).min(1),
  vehicles: z.array(vehicleSchema).min(1),
  hazards: z.array(hazardSchema),
  existingOrders: z.array(orderSchema).default([]),
});

export async function POST(request: NextRequest) {
  const ip = extractClientIp(request.headers);
  const limit = copilotRateLimiter.consume(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded for AI commander copilot.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(limit.resetAfterMs / 1000)) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Malformed JSON body.' }, { status: 400 });
  }

  const parsed = copilotRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Invalid copilot directive payload.',
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const { directive, suppliers, hubs, vehicles, hazards, existingOrders } =
    parsed.data;

  const interpreted = await interpretCommanderDirective({
    directive,
    suppliers,
    hubs,
    vehicles,
    hazards,
    orders: existingOrders,
  });

  let swarmResult;
  if (interpreted.intent === 'INJECT_HAZARD') {
    swarmResult = await runAutonomousSwarmCycle({
      suppliers,
      hubs,
      vehicles,
      hazards,
      existingOrders,
      scenarioEvent: 'FLASH_FLOOD_HIGHWAY',
    });
  } else if (interpreted.intent === 'REPRIORITIZE_HUB') {
    const updatedHubs = hubs.map((h) =>
      h.id === interpreted.targetHubId
        ? {
            ...h,
            urgency: 'CRITICAL' as const,
            coldChainUrgent: true,
            requiredSupplies: {
              ...h.requiredSupplies,
              MEDICAL_KITS: h.requiredSupplies.MEDICAL_KITS + 800,
            },
          }
        : h
    );
    swarmResult = await runAutonomousSwarmCycle({
      suppliers,
      hubs: updatedHubs,
      vehicles,
      hazards,
      existingOrders,
      scenarioEvent: 'CRITICAL_MEDICAL_SHORTAGE',
    });
  } else if (interpreted.intent === 'TRIGGER_SWARM_CYCLE') {
    swarmResult = await runAutonomousSwarmCycle({
      suppliers,
      hubs,
      vehicles,
      hazards,
      existingOrders,
      scenarioEvent: 'ROUTINE_CYCLE',
    });
  }

  const payload: CopilotResponse = {
    intent: interpreted.intent,
    summary: interpreted.explanation,
    counterfactual: interpreted.counterfactual,
    source: interpreted.source,
    swarmResult,
  };

  return NextResponse.json(payload, { status: 200 });
}
