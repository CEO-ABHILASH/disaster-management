import { describe, expect, it } from 'vitest';
import {
  INITIAL_HAZARDS,
  INITIAL_ORDERS,
  INITIAL_RELIEF_HUBS,
  INITIAL_SUPPLIERS,
  INITIAL_VEHICLES,
} from '@/data/logisticsData';
import {
  isRouteIntersectingHazard,
  matchBestSupplier,
  runAutonomousSwarmCycle,
} from '@/lib/agents/swarmEngine';
import { LogisticsVehicle, ReliefHub, SupplierWarehouse, WeatherHazardZone } from '@/types';

describe('4-Agent Collaborative Swarm & ROUTE_VETO Negotiation', () => {
  it('runs a full 4-agent cycle generating guardrail-verified orders and audit records', async () => {
    const result = await runAutonomousSwarmCycle({
      suppliers: INITIAL_SUPPLIERS,
      hubs: INITIAL_RELIEF_HUBS,
      vehicles: INITIAL_VEHICLES,
      hazards: INITIAL_HAZARDS,
      existingOrders: INITIAL_ORDERS,
      scenarioEvent: 'CRITICAL_MEDICAL_SHORTAGE',
      useGeminiAI: false,
    });

    expect(result.orders.length).toBeGreaterThan(INITIAL_ORDERS.length);
    const roles = new Set(result.agentLogs.map((l) => l.agentRole));
    expect(roles.has('WEATHER_SENTINEL')).toBe(true);
    expect(roles.has('SUPPLIER_OPTIMIZER')).toBe(true);
    expect(roles.has('SAFE_ROUTE_NAVIGATOR')).toBe(true);
    expect(roles.has('SWARM_COORDINATOR')).toBe(true);
    expect(result.auditRecords.some((a) => a.verdict === 'PASS')).toBe(true);
  });

  it('triggers ROUTE_VETO and alternate supplier negotiation when primary supplier detour violates cold-chain TTL', async () => {
    const targetHub: ReliefHub = {
      id: 'HUB-NEG-01',
      name: 'Central Trauma Hub',
      lat: 17.4,
      lng: 78.45,
      urgency: 'CRITICAL',
      populationAffected: 4000,
      coldChainUrgent: true,
      requiredSupplies: {
        WATER: 0,
        FOOD_RATIONS: 0,
        MEDICAL_KITS: 500,
        GENERATORS: 0,
        FUEL: 0,
      },
    };

    // Primary supplier (31.9 km) is closer than alternate (32.4 km), so SUPPLIER_OPTIMIZER
    // picks it first, while its corridor intersects a 13.5 km flood whose detour (~50m)
    // exceeds the 38m cold-chain TTL, triggering ROUTE_VETO -> alternate supplier negotiation.
    const suppliers: SupplierWarehouse[] = [
      {
        id: 'SUP-BLOCKED-NEAR',
        name: 'West Flood-Divided Depot',
        region: 'West',
        lat: 17.4,
        lng: 78.15,
        status: 'OPERATIONAL',
        coldChainCapable: true,
        inventory: { WATER: 0, FOOD_RATIONS: 0, MEDICAL_KITS: 2000, GENERATORS: 0, FUEL: 0 },
        dispatchCapacity: 4,
      },
      {
        id: 'SUP-CLEAR-ALT',
        name: 'East Clear Cold Depot',
        region: 'East',
        lat: 17.4,
        lng: 78.755,
        status: 'OPERATIONAL',
        coldChainCapable: true,
        inventory: { WATER: 0, FOOD_RATIONS: 0, MEDICAL_KITS: 2000, GENERATORS: 0, FUEL: 0 },
        dispatchCapacity: 4,
      },
    ];

    const megaFlood: WeatherHazardZone = {
      id: 'HAZ-MEGA-01',
      type: 'FLOOD',
      severity: 'EXTREME',
      lat: 17.4,
      lng: 78.3,
      radiusKm: 13.5,
      windSpeedKmh: 72,
      precipitationMm: 120,
      advisory: 'Massive flood basin blocking west approach',
    };

    const vehicles: LogisticsVehicle[] = [
      {
        id: 'VEH-COLD-NEG',
        callsign: 'COLD-NEG-01',
        type: 'MEDICAL_COLD_CHAIN',
        lat: 17.4,
        lng: 78.45,
        status: 'IDLE',
        capacityUnits: 1500,
        assignedOrderId: null,
        currentRoute: [],
        etaMinutes: 0,
        coldChainSupported: true,
      },
    ];

    const result = await runAutonomousSwarmCycle({
      suppliers,
      hubs: [targetHub],
      vehicles,
      hazards: [megaFlood],
      existingOrders: [],
      scenarioEvent: 'ROUTINE_CYCLE',
      useGeminiAI: false,
    });

    const vetoLog = result.agentLogs.find(
      (l) => l.agentRole === 'SAFE_ROUTE_NAVIGATOR' && l.eventType === 'ROUTE_VETO'
    );
    expect(vetoLog).toBeDefined();
    expect(result.auditRecords.some((a) => a.decisionType === 'ROUTE_VETO')).toBe(true);

    const createdOrder = result.orders[0];
    expect(createdOrder).toBeDefined();
    expect(createdOrder.supplierId).toBe('SUP-CLEAR-ALT');
    expect(createdOrder.isColdChain).toBe(true);
    expect(isRouteIntersectingHazard(result.vehicles[0].currentRoute, [megaFlood])).toBe(
      false
    );
  });

  it('reroutes active convoys safely when FLASH_FLOOD_HIGHWAY triggers', async () => {
    const result = await runAutonomousSwarmCycle({
      suppliers: INITIAL_SUPPLIERS,
      hubs: INITIAL_RELIEF_HUBS,
      vehicles: INITIAL_VEHICLES,
      hazards: INITIAL_HAZARDS,
      existingOrders: INITIAL_ORDERS,
      scenarioEvent: 'FLASH_FLOOD_HIGHWAY',
      useGeminiAI: false,
    });

    expect(result.hazards[0].type).toBe('FLOOD');
    const rerouted = result.vehicles.filter((v) => v.status === 'REROUTING');
    expect(rerouted.length).toBeGreaterThan(0);

    for (const veh of rerouted) {
      expect(isRouteIntersectingHazard(veh.currentRoute, result.hazards)).toBe(false);
    }
    expect(result.agentLogs.some((l) => l.eventType === 'ROUTE_VETO')).toBe(true);
  });

  it('calculates split-warehouse allocation when no single depot holds total requested stock', () => {
    const splitMatch = matchBestSupplier(
      INITIAL_RELIEF_HUBS[0],
      'GENERATORS',
      80,
      INITIAL_SUPPLIERS,
      INITIAL_HAZARDS
    );
    expect(splitMatch.splits.length).toBeGreaterThanOrEqual(2);
    const totalAllocated = splitMatch.splits.reduce((sum, s) => sum + s.quantity, 0);
    expect(totalAllocated).toBe(80);
  });
});
