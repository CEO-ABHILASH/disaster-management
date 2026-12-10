import { NextResponse } from 'next/server';
import { runAutonomousSwarmCycle } from '@/lib/agents/swarmEngine';
import { withApiHandler } from '@/lib/api/handler';
import { swarmRequestSchema } from '@/lib/schemas/api';
import { swarmRateLimiter } from '@/lib/services/resilience';

export const maxDuration = 30;

export const POST = withApiHandler(
  swarmRequestSchema,
  async ({ data }) => {
    const result = await runAutonomousSwarmCycle({
      suppliers: data.suppliers,
      hubs: data.hubs,
      vehicles: data.vehicles,
      hazards: data.hazards,
      existingOrders: data.existingOrders,
      scenarioEvent: data.scenarioEvent,
    });

    return NextResponse.json(result, { status: 200 });
  },
  {
    method: 'POST',
    rateLimiter: swarmRateLimiter,
    rateLimitMessage: 'Rate limit exceeded for swarm orchestration.',
    validationMessage: 'Invalid logistics swarm payload.',
  }
);
