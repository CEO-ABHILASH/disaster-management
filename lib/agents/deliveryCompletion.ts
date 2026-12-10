/**
 * @module lib/agents/deliveryCompletion
 * Closed-loop convoy arrival handler transitioning ReliefOrders to DELIVERED
 * via the strict lifecycle state machine, updating ReliefHub deficits, and resetting fleet units.
 */

import { canTransitionOrderStatus, transitionOrder } from '@/lib/models/stateMachine';
import { createAuditRecord } from '@/lib/tools/audit';
import {
  AuditRecord,
  LogisticsVehicle,
  ReliefHub,
  ReliefOrder,
  SUPPLY_CATEGORIES,
  SwarmAgentLog,
} from '@/types';

export interface CompleteDeliveryInput {
  vehicleId: string;
  vehicles: LogisticsVehicle[];
  orders: ReliefOrder[];
  hubs: ReliefHub[];
}

export interface CompleteDeliveryOutcome {
  completed: boolean;
  deliveredOrderId?: string;
  vehicles: LogisticsVehicle[];
  orders: ReliefOrder[];
  hubs: ReliefHub[];
  newLog?: SwarmAgentLog;
  newAudit?: AuditRecord;
}

/**
 * Transitions an arriving vehicle's active ReliefOrder to DELIVERED, deducts delivered
 * quantities from the destination hub deficit, resets the vehicle to IDLE, and emits
 * `[DELIVERED]` logs for SwarmAgentFeed and AuditTerminal.
 */
export function completeVehicleDelivery(
  input: CompleteDeliveryInput
): CompleteDeliveryOutcome {
  const targetVeh = input.vehicles.find((v) => v.id === input.vehicleId);
  if (
    !targetVeh ||
    !targetVeh.assignedOrderId ||
    targetVeh.status === 'IDLE'
  ) {
    return {
      completed: false,
      vehicles: input.vehicles,
      orders: input.orders,
      hubs: input.hubs,
    };
  }

  const targetOrder = input.orders.find(
    (o) => o.id === targetVeh.assignedOrderId
  );
  if (!targetOrder || targetOrder.status === 'DELIVERED') {
    return {
      completed: false,
      vehicles: input.vehicles,
      orders: input.orders,
      hubs: input.hubs,
    };
  }

  // Advance step-by-step via state machine when arriving from APPROVED_BY_SWARM
  let stagedOrder = targetOrder;
  if (
    stagedOrder.status === 'APPROVED_BY_SWARM' &&
    canTransitionOrderStatus(stagedOrder.status, 'IN_TRANSIT')
  ) {
    stagedOrder = transitionOrder(stagedOrder, 'IN_TRANSIT');
  }

  if (!canTransitionOrderStatus(stagedOrder.status, 'DELIVERED')) {
    return {
      completed: false,
      vehicles: input.vehicles,
      orders: input.orders,
      hubs: input.hubs,
    };
  }

  const destHub = input.hubs.find((h) => h.id === stagedOrder.hubId);
  const deliveredSummaryParts: string[] = [];
  for (const cat of SUPPLY_CATEGORIES) {
    const qty = stagedOrder.items[cat];
    if (typeof qty === 'number' && qty > 0) {
      deliveredSummaryParts.push(`${qty} ${cat}`);
    }
  }
  const cargoSummary =
    deliveredSummaryParts.length > 0
      ? deliveredSummaryParts.join(', ')
      : 'allocated relief supplies';

  const completedOrder = transitionOrder(
    stagedOrder,
    'DELIVERED',
    `[DELIVERED] ${targetVeh.callsign} completed delivery of ${cargoSummary} to ${
      destHub?.name ?? stagedOrder.hubId
    }.`
  );

  const nextOrders = input.orders.map((o) =>
    o.id === completedOrder.id ? completedOrder : o
  );

  const nextHubs = input.hubs.map((hub) => {
    if (hub.id !== completedOrder.hubId) return hub;
    const nextRequired = { ...hub.requiredSupplies };
    for (const cat of SUPPLY_CATEGORIES) {
      const qty = completedOrder.items[cat];
      if (typeof qty === 'number' && qty > 0) {
        nextRequired[cat] = Math.max(0, (nextRequired[cat] ?? 0) - qty);
      }
    }
    return {
      ...hub,
      requiredSupplies: nextRequired,
    };
  });

  const nextVehicles = input.vehicles.map((veh) => {
    if (veh.id !== targetVeh.id) return veh;
    return {
      ...veh,
      status: 'IDLE' as const,
      assignedOrderId: null,
      currentRoute: [] as [number, number][],
      blockedRoute: undefined,
      etaMinutes: 0,
      speedKmh: 0,
      lat: destHub?.lat ?? veh.lat,
      lng: destHub?.lng ?? veh.lng,
    };
  });

  const nowIso = new Date().toISOString();
  const suffix = Date.now().toString().slice(-4);

  const newLog: SwarmAgentLog = {
    id: `LOG-DEL-${suffix}-${completedOrder.id}`,
    timestamp: nowIso,
    agentRole: 'SWARM_COORDINATOR',
    action: '[DELIVERED] CONVOY_ARRIVAL_CONFIRMED',
    reasoning: `[DELIVERED] ${targetVeh.callsign} arrived at ${
      destHub?.name ?? completedOrder.hubId
    } delivering ${cargoSummary}; unit returned to IDLE readiness.`,
    targetEntityId: completedOrder.id,
    confidence: 0.99,
    eventType: 'GUARDRAIL_PASS',
  };

  const newAudit = createAuditRecord({
    actor: 'SWARM_COORDINATOR',
    decisionType: 'DISPATCH_APPROVED',
    verdict: 'PASS',
    entityId: completedOrder.id,
    rule: 'CLOSED_LOOP_DELIVERY_COMPLETION',
    details: `[DELIVERED] ${targetVeh.callsign} unloaded ${cargoSummary} at ${
      destHub?.name ?? completedOrder.hubId
    }; hub deficit reduced and vehicle reset to IDLE.`,
  });

  return {
    completed: true,
    deliveredOrderId: completedOrder.id,
    vehicles: nextVehicles,
    orders: nextOrders,
    hubs: nextHubs,
    newLog,
    newAudit,
  };
}
