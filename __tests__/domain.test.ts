import { describe, expect, it } from 'vitest';
import { INITIAL_SUPPLIERS } from '@/data/logisticsData';
import { matchBestSupplier } from '@/lib/tools/allocation';
import { createAuditRecord, formatAuditTerminalLine } from '@/lib/tools/audit';
import { calculateRouteDistanceKm, haversineDistanceKm } from '@/lib/tools/geo';
import { validateDispatchGuardrail } from '@/lib/tools/guardrail';
import {
  computeRouteSafetyScore,
  computeSafeDetourWaypoints,
  isRouteIntersectingHazard,
} from '@/lib/tools/hazards';
import { ReliefHub, SupplierWarehouse, WeatherHazardZone } from '@/types';

describe('Domain Solvers: Geospatial, Cold-Chain Allocation & Guardrails', () => {
  const floodHazard: WeatherHazardZone = {
    id: 'HAZ-TEST-FLOOD',
    type: 'FLOOD',
    severity: 'EXTREME',
    lat: 17.4,
    lng: 78.45,
    radiusKm: 2.0,
    windSpeedKmh: 62,
    precipitationMm: 95,
    advisory: 'Primary highway bridge submerged',
  };

  it('computes realistic Haversine distances and polyline lengths', () => {
    const dist = haversineDistanceKm(
      { lat: 17.361, lng: 78.474 },
      { lat: 17.445, lng: 78.378 }
    );
    expect(dist).toBeGreaterThan(12);
    expect(dist).toBeLessThan(15);

    const routeLen = calculateRouteDistanceKm([
      [78.38, 17.4],
      [78.45, 17.4],
      [78.52, 17.4],
    ]);
    expect(routeLen).toBeGreaterThan(14);
  });

  it('detects hazard intersections and produces hazard-free safe detours', () => {
    const origin: [number, number] = [78.38, 17.4];
    const destination: [number, number] = [78.52, 17.4];

    expect(isRouteIntersectingHazard([origin, destination], [floodHazard])).toBe(true);

    const detour = computeSafeDetourWaypoints(origin, destination, [floodHazard]);
    expect(detour.length).toBeGreaterThan(2);
    expect(detour[0]).toEqual(origin);
    expect(detour[detour.length - 1]).toEqual(destination);
    expect(isRouteIntersectingHazard(detour, [floodHazard])).toBe(false);
    expect(computeRouteSafetyScore(detour, [floodHazard])).toBeGreaterThan(75);
  });

  it('prioritizes cold-chain capable depots within thermal TTL and generates counterfactuals', () => {
    const hub: ReliefHub = {
      id: 'HUB-COLD-01',
      name: 'Trauma Cold Hub',
      lat: 17.405,
      lng: 78.52,
      urgency: 'CRITICAL',
      populationAffected: 3200,
      coldChainUrgent: true,
      requiredSupplies: {
        WATER: 1000,
        FOOD_RATIONS: 500,
        MEDICAL_KITS: 600,
        GENERATORS: 4,
        FUEL: 800,
      },
    };

    const match = matchBestSupplier(hub, 'MEDICAL_KITS', 600, INITIAL_SUPPLIERS, [], {
      isColdChain: true,
      spoilageMinutesRemaining: 30,
    });

    expect(match.supplier?.id).toBe('SUP-EAST-03');
    expect(match.supplier?.coldChainCapable).toBe(true);
    expect(match.counterfactual.length).toBeGreaterThan(10);
  });

  it('enforces hard deterministic guardrails against extreme hazards, capacity overflow, and expired TTL', () => {
    const seedSup = INITIAL_SUPPLIERS[2];
    if (!seedSup) throw new Error('Expected INITIAL_SUPPLIERS[2] fixture');
    const safeSupplier: SupplierWarehouse = {
      ...seedSup,
      status: 'OPERATIONAL',
    };
    const vehicle = {
      id: 'VEH-TEST-01',
      callsign: 'COLD-01',
      type: 'MEDICAL_COLD_CHAIN' as const,
      lat: 17.405,
      lng: 78.562,
      status: 'IDLE' as const,
      capacityUnits: 1000,
      assignedOrderId: null,
      currentRoute: [],
      etaMinutes: 10,
      coldChainSupported: true,
    };

    // 1. Rejects EXTREME hazard intersection
    const hazardBlocked = validateDispatchGuardrail({
      order: {
        id: 'ORD-BLK-1',
        items: { MEDICAL_KITS: 400 },
        isColdChain: true,
        spoilageMinutesRemaining: 40,
        etaMinutes: 15,
      },
      supplier: safeSupplier,
      vehicle,
      routeWaypoints: [
        [78.38, 17.4],
        [78.52, 17.4],
      ],
      hazards: [floodHazard],
    });
    expect(hazardBlocked.allowed).toBe(false);
    expect(hazardBlocked.violations.some((v) => v.includes('EXTREME'))).toBe(true);

    // 2. Rejects payload over capacity & expired cold-chain TTL
    const ttlCapacityBlocked = validateDispatchGuardrail({
      order: {
        id: 'ORD-BLK-2',
        items: { MEDICAL_KITS: 1500 },
        isColdChain: true,
        spoilageMinutesRemaining: 12,
        etaMinutes: 25,
      },
      supplier: safeSupplier,
      vehicle,
      routeWaypoints: [
        [78.38, 17.47],
        [78.52, 17.47],
      ],
      hazards: [floodHazard],
    });
    expect(ttlCapacityBlocked.allowed).toBe(false);
    expect(ttlCapacityBlocked.violations.length).toBe(2);

    // 3. Approves compliant dispatch and formats immutable audit record
    const passed = validateDispatchGuardrail({
      order: {
        id: 'ORD-PASS-1',
        items: { MEDICAL_KITS: 500 },
        isColdChain: true,
        spoilageMinutesRemaining: 45,
        etaMinutes: 12,
      },
      supplier: safeSupplier,
      vehicle,
      routeWaypoints: [
        [78.38, 17.47],
        [78.52, 17.47],
      ],
      hazards: [floodHazard],
    });
    expect(passed.allowed).toBe(true);

    const audit = createAuditRecord({
      actor: 'GUARDRAIL_ENFORCER',
      decisionType: 'DISPATCH_APPROVED',
      verdict: 'PASS',
      entityId: 'ORD-PASS-1',
      rule: 'ALL_CHECKS',
      details: passed.summary,
    });
    expect(Object.isFrozen(audit)).toBe(true);
    expect(formatAuditTerminalLine(audit)).toContain('[GUARDRAIL PASS]');

    // 4. Rejects isolated cold-chain TTL expiration even when capacity & route hazard checks pass
    const expiredColdChain = validateDispatchGuardrail({
      order: {
        id: 'ORD-COLD-EXP',
        items: { MEDICAL_KITS: 250 },
        isColdChain: true,
        spoilageMinutesRemaining: 18,
        etaMinutes: 27,
      },
      supplier: safeSupplier,
      vehicle,
      routeWaypoints: [
        [78.38, 17.47],
        [78.52, 17.47],
      ],
      hazards: [floodHazard],
    });
    expect(expiredColdChain.allowed).toBe(false);
    expect(
      expiredColdChain.violations.some((v) =>
        v.toLowerCase().includes('thermal deadline')
      )
    ).toBe(true);
    const blockedAudit = createAuditRecord({
      actor: 'GUARDRAIL_ENFORCER',
      decisionType: 'DISPATCH_REJECTED',
      verdict: 'BLOCK',
      entityId: 'ORD-COLD-EXP',
      rule: 'COLD_CHAIN_TTL',
      details: expiredColdChain.summary,
    });
    expect(formatAuditTerminalLine(blockedAudit)).toContain('[GUARDRAIL BLOCK]');
  });
});
