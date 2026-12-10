import { NextResponse } from 'next/server';
import { z } from 'zod';
import { runAutonomousSwarmCycle } from '@/lib/agents/swarmEngine';
import { withApiHandler } from '@/lib/api/handler';
import {
  hazardSchema,
  hubSchema,
  orderSchema,
  supplierSchema,
  vehicleSchema,
} from '@/lib/schemas/api';
import { interpretCommanderDirective } from '@/lib/services/gemini';
import { copilotRateLimiter } from '@/lib/services/resilience';
import { CopilotResponse } from '@/types';

export const maxDuration = 30;

const copilotRequestSchema = z.object({
  directive: z.string().trim().min(2).max(500),
  suppliers: z.array(supplierSchema).min(1).max(50),
  hubs: z.array(hubSchema).min(1).max(50),
  vehicles: z.array(vehicleSchema).min(1).max(100),
  hazards: z.array(hazardSchema).max(50),
  existingOrders: z.array(orderSchema).max(200).default([]),
});

export const POST = withApiHandler(
  copilotRequestSchema,
  async ({ data }) => {
    const { directive, suppliers, hubs, vehicles, hazards, existingOrders } = data;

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
  },
  {
    method: 'POST',
    rateLimiter: copilotRateLimiter,
    rateLimitMessage: 'Rate limit exceeded for AI commander copilot.',
    validationMessage: 'Invalid copilot directive payload.',
  }
);
