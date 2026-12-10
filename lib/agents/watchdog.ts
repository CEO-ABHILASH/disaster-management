/**
 * @module lib/agents/watchdog
 * Continuous 15-second autonomous watchdog checking EN_ROUTE convoys against active
 * WeatherHazardZones and scanning for unfulfilled CRITICAL ReliefHub deficits.
 */

import { canTransitionOrderStatus, transitionOrder } from '@/lib/models/stateMachine';
import { createAuditRecord } from '@/lib/tools/audit';
import { calculateRouteDistanceKm } from '@/lib/tools/geo';
import {
  computeRouteSafetyScore,
  computeSafeDetourWaypoints,
  isRouteIntersectingHazard,
} from '@/lib/tools/hazards';
import {
  AuditRecord,
  LogisticsVehicle,
  ReliefHub,
  ReliefOrder,
  SUPPLY_CATEGORIES,
  SwarmAgentLog,
  WeatherHazardZone,
} from '@/types';

export interface WatchdogSweepInput {
  vehicles: LogisticsVehicle[];
  orders: ReliefOrder[];
  hubs: ReliefHub[];
  hazards: WeatherHazardZone[];
}

export interface WatchdogSweepOutcome {
  reroutedVehicleIds: string[];
  criticalUnfulfilledHubIds: string[];
  shouldTriggerDispatch: boolean;
  vehicles: LogisticsVehicle[];
  orders: ReliefOrder[];
  logs: SwarmAgentLog[];
  audits: AuditRecord[];
}

/**
 * Evaluates all EN_ROUTE convoys against active WeatherHazardZones, triggering immediate
 * ROUTE_VETO detours on compromised trajectories and surfacing CRITICAL hub deficits.
 */
export function runAutonomousWatchdogSweep(
  input: WatchdogSweepInput
): WatchdogSweepOutcome {
  const nowIso = new Date().toISOString();
  const stamp = nowIso.slice(-5, -1);

  const nextOrders = input.orders.map((o) => ({ ...o, items: { ...o.items } }));
  const logs: SwarmAgentLog[] = [];
  const audits: AuditRecord[] = [];
  const reroutedVehicleIds: string[] = [];

  const nextVehicles = input.vehicles.map((veh) => {
    if (
      veh.status !== 'EN_ROUTE' ||
      veh.currentRoute.length < 2 ||
      !isRouteIntersectingHazard(veh.currentRoute, input.hazards)
    ) {
      return veh;
    }

    const origin = veh.currentRoute[0];
    const dest = veh.currentRoute[veh.currentRoute.length - 1];
    if (!origin || !dest) return veh;

    const origPath = [...veh.currentRoute];
    const detour = computeSafeDetourWaypoints(origin, dest, input.hazards);
    const distKm = calculateRouteDistanceKm(detour);
    const safetyScore = computeRouteSafetyScore(detour, input.hazards);
    const eta = Math.max(5, Math.round((distKm / 46) * 60));

    reroutedVehicleIds.push(veh.id);

    if (veh.assignedOrderId) {
      const idx = nextOrders.findIndex((o) => o.id === veh.assignedOrderId);
      const ord = idx >= 0 ? nextOrders[idx] : undefined;
      if (ord && canTransitionOrderStatus(ord.status, 'REROUTED')) {
        nextOrders[idx] = transitionOrder(
          ord,
          'REROUTED',
          `Watchdog ROUTE_VETO bypassed hazard corridor (safety ${safetyScore}/100).`
        );
      }
    }

    audits.push(
      createAuditRecord({
        actor: 'AUTO_WATCHDOG',
        decisionType: 'ROUTE_VETO',
        verdict: 'VETO',
        entityId: veh.id,
        rule: 'CONTINUOUS_15S_HAZARD_WATCHDOG',
        details: `Watchdog issued ROUTE_VETO for ${veh.callsign}; engaged ${detour.length}-pt bypass (safety ${safetyScore}/100).`,
      })
    );

    logs.push({
      id: `LOG-WD-${stamp}-${veh.id}`,
      timestamp: nowIso,
      agentRole: 'SAFE_ROUTE_NAVIGATOR',
      action: 'ROUTE_VETO',
      reasoning: `Watchdog detected EN_ROUTE convoy ${veh.callsign} intersecting hazard; engaged ${detour.length}-pt detour (ETA ${eta}m, safety ${safetyScore}/100).`,
      targetEntityId: veh.id,
      confidence: Number((safetyScore / 100).toFixed(2)),
      eventType: 'ROUTE_VETO',
    });

    return {
      ...veh,
      status: 'REROUTING' as const,
      blockedRoute: origPath,
      currentRoute: detour,
      etaMinutes: eta,
      routeSafetyScore: safetyScore,
    };
  });

  const activeOrderHubIds = new Set(
    nextOrders
      .filter(
        (o) =>
          o.status === 'APPROVED_BY_SWARM' ||
          o.status === 'IN_TRANSIT' ||
          o.status === 'REROUTED'
      )
      .map((o) => o.hubId)
  );

  const criticalUnfulfilledHubIds = input.hubs
    .filter((hub) => {
      if (hub.urgency !== 'CRITICAL') return false;
      const hasRemainingNeed = SUPPLY_CATEGORIES.some(
        (cat) => (hub.requiredSupplies[cat] ?? 0) > 0
      );
      return hasRemainingNeed && !activeOrderHubIds.has(hub.id);
    })
    .map((h) => h.id);

  const hasIdleCargoVehicle = nextVehicles.some(
    (v) => v.status === 'IDLE' && v.type !== 'POLICE_ESCORT'
  );

  return {
    reroutedVehicleIds,
    criticalUnfulfilledHubIds,
    shouldTriggerDispatch:
      criticalUnfulfilledHubIds.length > 0 && hasIdleCargoVehicle,
    vehicles: nextVehicles,
    orders: nextOrders,
    logs,
    audits,
  };
}
