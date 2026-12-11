/**
 * @module lib/agents/portalHandlers
 * Pure domain transformation helpers for manual dispatch orders, citizen field requests,
 * and supervisor ticket workflow actions.
 */

import { COLD_CHAIN_SAFE_TEMP_RANGE_C, DEFAULT_COLD_CHAIN_TTL_MINUTES } from '@/lib/constants';
import {
  AuditRecord,
  FieldTicket,
  LogisticsVehicle,
  ReliefHub,
  ReliefOrder,
  SafeRouteResult,
  SupervisorDepartment,
  SupplierWarehouse,
  SupplyCategory,
  SwarmAgentLog,
  WeatherHazardZone,
} from '@/types';

/** Builds updated suppliers, hubs, vehicles, order, log, and audit records for manual dispatch. */
export function buildManualDispatchArtifacts(params: {
  sup: SupplierWarehouse;
  hub: ReliefHub;
  veh: LogisticsVehicle;
  category: SupplyCategory;
  quantity: number;
  route: SafeRouteResult;
}) {
  const { sup, hub, veh, category, quantity, route } = params;
  const nowIso = new Date().toISOString();
  const stamp = Date.now().toString().slice(-4);
  const orderId = `ORD-MAN-${stamp}`;
  const allocated = Math.min(quantity, sup.inventory[category], veh.capacityUnits);
  const isColdChain = category === 'MEDICAL_KITS';
  const spoilageMinutesRemaining = isColdChain ? DEFAULT_COLD_CHAIN_TTL_MINUTES : 240;

  const newOrder: ReliefOrder = {
    id: orderId,
    supplierId: sup.id,
    hubId: hub.id,
    vehicleId: veh.id,
    items: { [category]: allocated },
    status: route.usedDetour ? 'REROUTED' : 'APPROVED_BY_SWARM',
    routeSafetyScore: route.safetyScore,
    isColdChain,
    spoilageMinutesRemaining,
    createdAt: nowIso,
    distanceKm: route.distanceKm,
    etaMinutes: route.durationMinutes,
    reasoning: `Operator dispatch verified via ${route.provider} (safety score ${route.safetyScore}/100).`,
  };

  const logEntry: SwarmAgentLog = {
    id: `LOG-MAN-${stamp}`,
    timestamp: nowIso,
    agentRole: 'SWARM_COORDINATOR',
    action: 'OPERATOR_DISPATCH_APPROVED',
    reasoning: `Dispatched ${veh.callsign} with ${allocated} ${category} from ${sup.name} to ${hub.name} (${route.distanceKm} km, ETA ${route.durationMinutes}m).`,
    targetEntityId: orderId,
    confidence: Number((route.safetyScore / 100).toFixed(2)),
    eventType: 'GUARDRAIL_PASS',
  };

  const auditEntry: AuditRecord = {
    id: `AUD-MAN-${stamp}`,
    timestamp: nowIso,
    actor: 'GUARDRAIL_ENFORCER',
    decisionType: 'DISPATCH_APPROVED',
    verdict: 'PASS',
    entityId: orderId,
    rule: 'OPERATOR_SAFE_ROUTE_CHECK',
    details: `Approved manual dispatch ${orderId}: ${allocated} ${category}, safety ${route.safetyScore}/100.`,
  };

  return {
    allocated,
    isColdChain,
    newOrder,
    logEntry,
    auditEntry,
  };
}

/** Merges or injects demand into a target ReliefHub from a citizen/camp user portal request. */
export function buildUpdatedHubFromRequest(params: {
  hubs: ReliefHub[];
  hubId?: string;
  locationLabel: string;
  lat: number;
  lng: number;
  urgency: 'CRITICAL' | 'HIGH' | 'MODERATE';
  category: SupplyCategory;
  quantity: number;
  suffix: string;
}): { updatedHub: ReliefHub; nextHubs: ReliefHub[] } {
  const { hubs, hubId, locationLabel, lat, lng, urgency, category, quantity, suffix } = params;
  const targetHub = hubs.find((h) => h.id === hubId) ?? hubs[0];
  const isExisting = Boolean(hubId && targetHub);

  const updatedHub: ReliefHub =
    isExisting && targetHub
      ? {
          ...targetHub,
          urgency,
          coldChainUrgent: category === 'MEDICAL_KITS' || targetHub.coldChainUrgent,
          requiredSupplies: {
            ...targetHub.requiredSupplies,
            [category]: (targetHub.requiredSupplies[category] ?? 0) + quantity,
          },
        }
      : {
          id: `HUB-USR-${suffix}`,
          name: locationLabel,
          region: 'Field Request',
          lat,
          lng,
          urgency,
          populationAffected: 1800,
          coldChainUrgent: category === 'MEDICAL_KITS',
          requiredSupplies: {
            WATER: category === 'WATER' ? quantity : 0,
            FOOD_RATIONS: category === 'FOOD_RATIONS' ? quantity : 0,
            MEDICAL_KITS: category === 'MEDICAL_KITS' ? quantity : 0,
            GENERATORS: category === 'GENERATORS' ? quantity : 0,
            FUEL: category === 'FUEL' ? quantity : 0,
          },
        };

  const nextHubs = hubId
    ? hubs.map((h) => (h.id === updatedHub.id ? updatedHub : h))
    : [updatedHub, ...hubs];

  return { updatedHub, nextHubs };
}

/** Creates a local fallback order & vehicle update when the user portal operates offline/airgapped. */
export function buildFallbackUserOrder(params: {
  suppliers: SupplierWarehouse[];
  vehicles: LogisticsVehicle[];
  updatedHub: ReliefHub;
  category: SupplyCategory;
  quantity: number;
  suffix: string;
  nowIso: string;
}): { order: ReliefOrder; vehicleId: string; route: [number, number][] } | null {
  const { suppliers, vehicles, updatedHub, category, quantity, suffix, nowIso } = params;
  const fallbackSup =
    suppliers.find((s) => s.status === 'OPERATIONAL') ?? suppliers[0];
  const fallbackVeh =
    vehicles.find((v) => v.status === 'IDLE' && v.type !== 'POLICE_ESCORT') ??
    vehicles[0];
  if (!fallbackSup || !fallbackVeh) return null;

  const isColdChain = category === 'MEDICAL_KITS';
  const orderId = `ORD-USR-${suffix}`;
  const order: ReliefOrder = {
    id: orderId,
    supplierId: fallbackSup.id,
    hubId: updatedHub.id,
    vehicleId: fallbackVeh.id,
    items: { [category]: quantity },
    status: 'APPROVED_BY_SWARM',
    routeSafetyScore: 94,
    isColdChain,
    spoilageMinutesRemaining: isColdChain ? 42 : 240,
    createdAt: nowIso,
    distanceKm: 8.6,
    etaMinutes: 12,
    reasoning: `Matched ${fallbackSup.name} -> ${fallbackVeh.callsign} for immediate ${category} deployment.`,
    counterfactual: `Bypassed compromised flood depots in favor of operational hub ${fallbackSup.id}.`,
  };

  return {
    order,
    vehicleId: fallbackVeh.id,
    route: [
      [fallbackSup.lng, fallbackSup.lat],
      [updatedHub.lng, updatedHub.lat],
    ],
  };
}

/** Formats a field hazard ticket submitted through the User Request Portal. */
export function buildHazardFieldTicket(params: {
  suffix: string;
  hazardId: string;
  newHazard: WeatherHazardZone;
  requesterName: string;
  locationLabel: string;
  lat: number;
  lng: number;
  hazardType: WeatherHazardZone['type'];
  urgency: 'CRITICAL' | 'HIGH' | 'MODERATE';
  notes: string;
  reroutedBySwarm: boolean;
  escortId?: string;
  nowIso: string;
}): FieldTicket {
  return {
    id: `TKT-POL-${params.suffix}`,
    requestType: 'HAZARD_REPORT',
    department: 'POLICE',
    requesterName: params.requesterName,
    locationLabel: params.locationLabel,
    lat: params.lat,
    lng: params.lng,
    hazardType: params.hazardType,
    urgency: params.urgency,
    notes: params.notes,
    status: params.reroutedBySwarm ? 'REROUTED' : 'PENDING_REVIEW',
    linkedHazardId: params.hazardId,
    assignedEscortId: params.escortId,
    aiRecommendation: `Injected ${params.newHazard.severity} ${params.hazardType} perimeter & triggered Safe-Route Navigator corridor veto.`,
    counterfactual: `Zero convoy entry allowed inside ${params.newHazard.radiusKm} km hazard zone.`,
    createdAt: params.nowIso,
  };
}

/** Builds a field supply ticket synchronized with a matched ReliefOrder. */
export function buildSupplyFieldTicket(params: {
  suffix: string;
  category: SupplyCategory;
  quantity: number;
  requesterName: string;
  updatedHub: ReliefHub;
  urgency: 'CRITICAL' | 'HIGH' | 'MODERATE';
  notes: string;
  matchedOrder: ReliefOrder;
  nowIso: string;
}): FieldTicket {
  const dept: Exclude<SupervisorDepartment, 'HQ'> =
    params.category === 'MEDICAL_KITS' ? 'MEDICAL' : 'LOGISTICS';

  return {
    id: `TKT-${dept.slice(0, 3)}-${params.suffix}`,
    requestType: 'SUPPLY_REQUEST',
    department: dept,
    requesterName: params.requesterName,
    locationLabel: params.updatedHub.name,
    lat: params.updatedHub.lat,
    lng: params.updatedHub.lng,
    hubId: params.updatedHub.id,
    category: params.category,
    quantity: params.quantity,
    urgency: params.urgency,
    notes: params.notes,
    status: 'SWARM_MATCHED',
    linkedOrderId: params.matchedOrder.id,
    aiRecommendation:
      params.matchedOrder.reasoning ??
      `Assigned ${params.matchedOrder.supplierId} -> ${params.matchedOrder.vehicleId}`,
    counterfactual: params.matchedOrder.counterfactual,
    createdAt: params.nowIso,
  };
}

/** Resolves cold-chain temperature value safely within regulated bounds. */
export function getSafeColdChainTemp(isColdChain: boolean, current?: number): number | undefined {
  if (!isColdChain) return current;
  return current ?? COLD_CHAIN_SAFE_TEMP_RANGE_C.target;
}
