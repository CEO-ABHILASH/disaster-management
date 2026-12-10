import { NextRequest, NextResponse } from 'next/server';
import { runAutonomousSwarmCycle } from '@/lib/agents/swarmEngine';
import { swarmRequestSchema } from '@/lib/schemas/api';
import { extractClientIp, swarmRateLimiter } from '@/lib/services/resilience';

export const maxDuration = 30;

export async function POST(request: NextRequest) {
  const ip = extractClientIp(request.headers);
  const limit = swarmRateLimiter.consume(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded for swarm orchestration.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(limit.resetAfterMs / 1000)) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Malformed JSON body.' }, { status: 400 });
  }

  const parsed = swarmRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Invalid logistics swarm payload.',
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const result = await runAutonomousSwarmCycle({
    suppliers: parsed.data.suppliers,
    hubs: parsed.data.hubs,
    vehicles: parsed.data.vehicles,
    hazards: parsed.data.hazards,
    existingOrders: parsed.data.existingOrders,
    scenarioEvent: parsed.data.scenarioEvent,
  });

  return NextResponse.json(result, { status: 200 });
}
