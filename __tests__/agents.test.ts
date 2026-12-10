import { describe, expect, it } from 'vitest';
import {
  INITIAL_HAZARDS,
  INITIAL_ORDERS,
  INITIAL_RELIEF_HUBS,
  INITIAL_SUPPLIERS,
  INITIAL_VEHICLES,
} from '@/data/logisticsData';
import { completeVehicleDelivery } from '@/lib/agents/deliveryCompletion';
import {
  isRouteIntersectingHazard,
  matchBestSupplier,
  runAutonomousSwarmCycle,
} from '@/lib/agents/swarmEngine';
import { runAutonomousWatchdogSweep } from '@/lib/agents/watchdog';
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
    if (!createdOrder) throw new Error('Expected createdOrder');
    expect(createdOrder.supplierId).toBe('SUP-CLEAR-ALT');
    expect(createdOrder.isColdChain).toBe(true);
    const assignedVehRoute = result.vehicles[0]?.currentRoute ?? [];
    expect(isRouteIntersectingHazard(assignedVehRoute, [megaFlood])).toBe(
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

    expect(result.hazards[0]?.type).toBe('FLOOD');
    const rerouted = result.vehicles.filter((v) => v.status === 'REROUTING');
    expect(rerouted.length).toBeGreaterThan(0);

    for (const veh of rerouted) {
      expect(isRouteIntersectingHazard(veh.currentRoute, result.hazards)).toBe(false);
    }
    expect(result.agentLogs.some((l) => l.eventType === 'ROUTE_VETO')).toBe(true);
  });

  it('calculates split-warehouse allocation and dispatches 2 separate convoys when one depot lacks full stock', async () => {
    const targetHub = INITIAL_RELIEF_HUBS[0];
    if (!targetHub) throw new Error('Expected INITIAL_RELIEF_HUBS[0]');

    const splitMatch = matchBestSupplier(
      targetHub,
      'GENERATORS',
      80,
      INITIAL_SUPPLIERS,
      INITIAL_HAZARDS
    );
    expect(splitMatch).not.toBeNull();
    expect(splitMatch?.splits.length).toBeGreaterThanOrEqual(2);
    const totalAllocated =
      splitMatch?.splits.reduce((sum, s) => sum + s.quantity, 0) ?? 0;
    expect(totalAllocated).toBe(80);

    const demandHub: ReliefHub = {
      id: 'HUB-SPLIT-GEN',
      name: 'South Grid Power Shelter',
      lat: 17.395,
      lng: 78.48,
      urgency: 'CRITICAL',
      populationAffected: 6000,
      coldChainUrgent: false,
      requiredSupplies: {
        WATER: 0,
        FOOD_RATIONS: 0,
        MEDICAL_KITS: 0,
        GENERATORS: 70,
        FUEL: 0,
      },
    };

    const twoTrucks: LogisticsVehicle[] = [
      {
        id: 'VEH-SPLIT-A',
        callsign: 'SPLIT-TRUCK-A',
        type: 'HEAVY_TRUCK',
        lat: 17.42,
        lng: 78.34,
        status: 'IDLE',
        capacityUnits: 5000,
        assignedOrderId: null,
        currentRoute: [],
        etaMinutes: 0,
      },
      {
        id: 'VEH-SPLIT-B',
        callsign: 'SPLIT-TRUCK-B',
        type: 'HEAVY_TRUCK',
        lat: 17.48,
        lng: 78.51,
        status: 'IDLE',
        capacityUnits: 5000,
        assignedOrderId: null,
        currentRoute: [],
        etaMinutes: 0,
      },
    ];

    const splitCycle = await runAutonomousSwarmCycle({
      suppliers: INITIAL_SUPPLIERS.filter((s) => s.status === 'OPERATIONAL'),
      hubs: [demandHub],
      vehicles: twoTrucks,
      hazards: INITIAL_HAZARDS,
      existingOrders: [],
      scenarioEvent: 'ROUTINE_CYCLE',
      useGeminiAI: false,
    });

    const dispatchedIds = splitCycle.orders.map((o) => o.vehicleId);
    expect(splitCycle.orders.length).toBe(2);
    expect(new Set(dispatchedIds).size).toBe(2);
    const deliveredSum = splitCycle.orders.reduce(
      (sum, o) => sum + (o.items.GENERATORS ?? 0),
      0
    );
    expect(deliveredSum).toBe(70);
    expect(
      splitCycle.agentLogs.some((l) => l.action === 'SPLIT_WAREHOUSE_ALLOCATION')
    ).toBe(true);
    expect(
      splitCycle.orders.some((o) => (o.reasoning ?? '').includes('[SPLIT-FULFILLMENT]'))
    ).toBe(true);
  });

  it('autonomously reroutes EN_ROUTE vehicles via 15s watchdog and completes closed-loop deliveries to DELIVERED', () => {
    const newHazard: WeatherHazardZone = {
      id: 'HAZ-WD-01',
      type: 'FLOOD',
      severity: 'EXTREME',
      lat: 17.4,
      lng: 78.45,
      radiusKm: 2.2,
      windSpeedKmh: 75,
      precipitationMm: 105,
      advisory: 'Flash inundation bisecting corridor',
    };

    const enRouteVehicle: LogisticsVehicle = {
      id: 'VEH-WD-1',
      callsign: 'RESCUE-WD-01',
      type: 'ALL_TERRAIN_VAN',
      lat: 17.4,
      lng: 78.38,
      status: 'EN_ROUTE',
      capacityUnits: 2500,
      assignedOrderId: 'ORD-WD-1',
      currentRoute: [
        [78.38, 17.4],
        [78.52, 17.4],
      ],
      etaMinutes: 14,
    };

    const targetHub: ReliefHub = {
      id: 'HUB-WD-1',
      name: 'Charminar Relief Post',
      lat: 17.4,
      lng: 78.52,
      urgency: 'CRITICAL',
      populationAffected: 2500,
      requiredSupplies: {
        WATER: 600,
        FOOD_RATIONS: 200,
        MEDICAL_KITS: 0,
        GENERATORS: 0,
        FUEL: 0,
      },
    };

    const activeOrder = {
      id: 'ORD-WD-1',
      supplierId: 'SUP-WEST-01',
      hubId: 'HUB-WD-1',
      vehicleId: 'VEH-WD-1',
      items: { WATER: 400, FOOD_RATIONS: 150 },
      status: 'IN_TRANSIT' as const,
      routeSafetyScore: 90,
      createdAt: '2026-12-10T10:00:00Z',
      isColdChain: false,
      spoilageMinutesRemaining: 180,
      etaMinutes: 14,
    };

    // 1. Watchdog sweeps active vehicles and hazards
    const sweep = runAutonomousWatchdogSweep({
      vehicles: [enRouteVehicle],
      orders: [activeOrder],
      hubs: [targetHub],
      hazards: [newHazard],
    });

    expect(sweep.reroutedVehicleIds).toContain('VEH-WD-1');
    const reroutedVeh = sweep.vehicles.find((v) => v.id === 'VEH-WD-1');
    expect(reroutedVeh?.status).toBe('REROUTING');
    expect(
      isRouteIntersectingHazard(reroutedVeh?.currentRoute ?? [], [newHazard])
    ).toBe(false);
    expect(sweep.orders[0]?.status).toBe('REROUTED');
    expect(sweep.audits.some((a) => a.decisionType === 'ROUTE_VETO')).toBe(true);

    // 2. Closed-loop delivery completion when vehicle reaches end of route
    const completion = completeVehicleDelivery({
      vehicleId: 'VEH-WD-1',
      vehicles: sweep.vehicles,
      orders: sweep.orders,
      hubs: [targetHub],
    });

    expect(completion.completed).toBe(true);
    expect(completion.deliveredOrderId).toBe('ORD-WD-1');
    expect(completion.orders[0]?.status).toBe('DELIVERED');
    expect(completion.hubs[0]?.requiredSupplies.WATER).toBe(200);
    expect(completion.hubs[0]?.requiredSupplies.FOOD_RATIONS).toBe(50);
    expect(completion.vehicles[0]?.status).toBe('IDLE');
    expect(completion.vehicles[0]?.assignedOrderId).toBeNull();
    expect(completion.newLog?.action).toContain('[DELIVERED]');
    expect(completion.newAudit?.details).toContain('[DELIVERED]');
  });
});
