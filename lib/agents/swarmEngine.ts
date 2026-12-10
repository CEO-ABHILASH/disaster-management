import {
  AuditRecord,
  LogisticsVehicle,
  ReliefHub,
  ReliefOrder,
  SupplierWarehouse,
  SwarmAgentLog,
  SwarmCycleResult,
  SwarmScenarioEvent,
  WeatherHazardZone,
} from '@/types';
import { matchBestSupplier } from '@/lib/tools/allocation';
import { createAuditRecord } from '@/lib/tools/audit';
import { calculateRouteDistanceKm, haversineDistanceKm } from '@/lib/tools/geo';
import { validateDispatchGuardrail } from '@/lib/tools/guardrail';
import {
  computeRouteSafetyScore,
  computeSafeDetourWaypoints,
  isRouteIntersectingHazard,
} from '@/lib/tools/hazards';
import {
  selectBestVehicleForOrder,
  selectPrimaryDeficitCategory,
} from '@/lib/tools/vrp';
import { enrichSwarmReasoning, GEMINI_MODEL_ID } from '@/lib/services/gemini';
import { persistSwarmSnapshot } from '@/lib/services/persistence';

export {
  haversineDistanceKm,
  calculateRouteDistanceKm,
  isRouteIntersectingHazard,
  computeRouteSafetyScore,
  computeSafeDetourWaypoints,
  matchBestSupplier,
};

export interface SwarmCycleInput {
  suppliers: SupplierWarehouse[];
  hubs: ReliefHub[];
  vehicles: LogisticsVehicle[];
  hazards: WeatherHazardZone[];
  existingOrders?: ReliefOrder[];
  scenarioEvent?: SwarmScenarioEvent;
  useGeminiAI?: boolean;
}

const URGENCY_WEIGHT: Record<ReliefHub['urgency'], number> = {
  CRITICAL: 3,
  HIGH: 2,
  MODERATE: 1,
};

/**
 * Executes the 4-Agent Collaborative Supply Chain Swarm:
 * 1. WEATHER_SENTINEL -> detects hazards & locks threatened depots
 * 2. SUPPLIER_OPTIMIZER -> matches safe regional stock & cold-chain deadlines
 * 3. SAFE_ROUTE_NAVIGATOR -> issues ROUTE_VETO on hazard corridors & computes detours or negotiates alternate suppliers
 * 4. SWARM_COORDINATOR -> validates hard guardrails, dispatches fleet & writes immutable AuditRecords
 */
export async function runAutonomousSwarmCycle(
  input: SwarmCycleInput
): Promise<SwarmCycleResult> {
  const cycleStartMs = Date.now();
  const nowIso = new Date().toISOString();
  const stamp = nowIso.slice(-5, -1);

  const suppliers: SupplierWarehouse[] = input.suppliers.map((s) => ({
    ...s,
    inventory: { ...s.inventory },
  }));
  const hubs: ReliefHub[] = input.hubs.map((h) => ({
    ...h,
    requiredSupplies: { ...h.requiredSupplies },
  }));
  const vehicles: LogisticsVehicle[] = input.vehicles.map((v) => ({
    ...v,
    currentRoute: v.currentRoute.map((pt) => [...pt] as [number, number]),
    blockedRoute: v.blockedRoute
      ? v.blockedRoute.map((pt) => [...pt] as [number, number])
      : undefined,
  }));
  const hazards: WeatherHazardZone[] = input.hazards.map((hz) => ({ ...hz }));
  const orders: ReliefOrder[] = (input.existingOrders ?? []).map((o) => ({
    ...o,
    items: { ...o.items },
  }));

  const agentLogs: SwarmAgentLog[] = [];
  const auditRecords: AuditRecord[] = [];
  const scenario = input.scenarioEvent ?? 'ROUTINE_CYCLE';

  // Apply scenario injections before Agent 1 scans the grid
  if (scenario === 'FLASH_FLOOD_HIGHWAY') {
    const activeVeh =
      vehicles.find((v) => v.status === 'EN_ROUTE' && v.currentRoute.length >= 2) ||
      vehicles.find((v) => v.currentRoute.length >= 2);
    const mid: [number, number] =
      (activeVeh
        ? activeVeh.currentRoute[Math.floor(activeVeh.currentRoute.length / 2)]
        : undefined) ?? [78.448, 17.345];

    hazards.unshift({
      id: `HAZ-FLASH-${stamp}`,
      name: 'Flash Flood Surge on Primary Highway',
      type: 'FLOOD',
      severity: 'EXTREME',
      lat: mid[1],
      lng: mid[0],
      radiusKm: 2.1,
      windSpeedKmh: 64,
      precipitationMm: 112,
      advisory:
        'Sudden flash flood submerged primary highway corridor; immediate autonomous detour required.',
    });
  } else if (scenario === 'CRITICAL_MEDICAL_SHORTAGE') {
    const targetHub =
      hubs.find((h) => h.id === 'HUB-HITEC-02') ||
      hubs.find((h) => h.urgency !== 'CRITICAL') ||
      hubs[0];
    if (targetHub) {
      targetHub.urgency = 'CRITICAL';
      targetHub.coldChainUrgent = true;
      targetHub.populationAffected += 900;
      targetHub.requiredSupplies.MEDICAL_KITS += 1200;
      targetHub.requiredSupplies.GENERATORS += 6;
    }
  } else if (scenario === 'SUPPLIER_WEATHER_LOCKDOWN') {
    const targetSupplier =
      suppliers.find((s) => s.status === 'OPERATIONAL') || suppliers[0];
    if (targetSupplier) {
      targetSupplier.status = 'WEATHER_RISK';
      hazards.unshift({
        id: `HAZ-LOCK-${stamp}`,
        name: `Severe Storm Cell over ${targetSupplier.name}`,
        type: 'SEVERE_STORM',
        severity: 'EXTREME',
        lat: targetSupplier.lat,
        lng: targetSupplier.lng,
        radiusKm: 2.4,
        windSpeedKmh: 92,
        precipitationMm: 88,
        advisory: `High-velocity squall halted outbound loading at ${targetSupplier.id}.`,
      });
    }
  }

  // AGENT 1: WEATHER_SENTINEL
  const flaggedSuppliers: string[] = [];
  for (const sup of suppliers) {
    const atRisk = hazards.some((h) => haversineDistanceKm(sup, h) <= h.radiusKm * 1.15);
    if (atRisk && sup.status !== 'WEATHER_RISK') {
      sup.status = 'WEATHER_RISK';
      flaggedSuppliers.push(sup.id);
      auditRecords.push(
        createAuditRecord({
          actor: 'WEATHER_SENTINEL',
          decisionType: 'WEATHER_LOCKDOWN',
          verdict: 'BLOCK',
          entityId: sup.id,
          rule: 'DEPOT_HAZARD_PROXIMITY',
          details: `Locked ${sup.id} due to overlapping active weather hazard perimeter.`,
        })
      );
    }
  }

  const compromisedVehicles: LogisticsVehicle[] = [];
  for (const veh of vehicles) {
    if (
      (veh.status === 'EN_ROUTE' || veh.status === 'DELIVERING' || veh.status === 'REROUTING') &&
      veh.currentRoute.length >= 2 &&
      isRouteIntersectingHazard(veh.currentRoute, hazards)
    ) {
      compromisedVehicles.push(veh);
    }
  }

  agentLogs.push({
    id: `LOG-WS-${stamp}-1`,
    timestamp: nowIso,
    agentRole: 'WEATHER_SENTINEL',
    action:
      compromisedVehicles.length > 0
        ? 'HAZARD_INTERSECTION_ALERT'
        : 'WEATHER_GRID_SCAN_COMPLETE',
    reasoning:
      compromisedVehicles.length > 0
        ? `Detected ${hazards.length} active hazard(s). Flagged ${compromisedVehicles
            .map((v) => v.callsign)
            .join(', ')} for immediate ROUTE_VETO and detouring${
            flaggedSuppliers.length
              ? `; locked warehouse(s): ${flaggedSuppliers.join(', ')}`
              : ''
          }.`
        : `Scanned ${hazards.length} weather hazard zones across corridors; ${
            suppliers.filter((s) => s.status === 'WEATHER_RISK').length
          } warehouse(s) marked WEATHER_RISK.`,
    targetEntityId: compromisedVehicles[0]?.id ?? hazards[0]?.id ?? 'GRID-WEATHER',
    confidence: 0.96,
    eventType: compromisedVehicles.length > 0 ? 'HANDOFF' : 'INFO',
  });

  // AGENT 3: SAFE_ROUTE_NAVIGATOR — Veto and detour active compromised convoys
  for (const veh of compromisedVehicles) {
    const origPath = [...veh.currentRoute];
    const origin = origPath[0];
    const dest = origPath[origPath.length - 1];
    if (!origin || !dest) continue;
    const detour = computeSafeDetourWaypoints(origin, dest, hazards);
    const distKm = calculateRouteDistanceKm(detour);
    const safetyScore = computeRouteSafetyScore(detour, hazards);
    const eta = Math.max(5, Math.round((distKm / 44) * 60));

    veh.blockedRoute = origPath;
    veh.currentRoute = detour;
    veh.status = 'REROUTING';
    veh.etaMinutes = eta;
    veh.routeSafetyScore = safetyScore;

    if (veh.assignedOrderId) {
      const linkedOrder = orders.find((o) => o.id === veh.assignedOrderId);
      if (linkedOrder) {
        linkedOrder.status = 'REROUTED';
        linkedOrder.routeSafetyScore = safetyScore;
        linkedOrder.etaMinutes = eta;
        linkedOrder.distanceKm = distKm;
        linkedOrder.reasoning = `Autonomously detoured around active hazard zone(s) with safety score ${safetyScore}/100.`;
      }
    }

    auditRecords.push(
      createAuditRecord({
        actor: 'SAFE_ROUTE_NAVIGATOR',
        decisionType: 'ROUTE_VETO',
        verdict: 'VETO',
        entityId: veh.id,
        rule: 'NO_ACTIVE_HAZARD_INTERSECTION',
        details: `Vetoed hazard-intersecting trajectory for ${veh.callsign}; issued ${detour.length}-pt detour (safety ${safetyScore}/100).`,
      })
    );

    agentLogs.push({
      id: `LOG-RN-${stamp}-${veh.id}`,
      timestamp: nowIso,
      agentRole: 'SAFE_ROUTE_NAVIGATOR',
      action: 'ROUTE_VETO',
      reasoning: `Vetoed active path for ${veh.callsign} intersecting hazard zone; generated ${detour.length}-waypoint bypass (${distKm} km, ETA ${eta}m, safety ${safetyScore}/100).`,
      targetEntityId: veh.id,
      confidence: Number((safetyScore / 100).toFixed(2)),
      eventType: 'ROUTE_VETO',
      counterfactual: `Direct corridor passed inside hazard buffer; detour maintains 100% perimeter clearance.`,
    });
  }

  // AGENT 2 + AGENT 3 NEGOTIATION + AGENT 4 GUARDRAILS
  const hubsSorted = [...hubs].sort(
    (a, b) =>
      URGENCY_WEIGHT[b.urgency] - URGENCY_WEIGHT[a.urgency] ||
      b.populationAffected - a.populationAffected
  );

  const activeOrderHubIds = new Set(
    orders
      .filter(
        (o) =>
          o.status === 'IN_TRANSIT' ||
          o.status === 'REROUTED' ||
          o.status === 'APPROVED_BY_SWARM'
      )
      .map((o) => o.hubId)
  );

  let dispatchesCreated = 0;

  for (const hub of hubsSorted) {
    if (dispatchesCreated >= 2) break;
    const needsDispatch =
      scenario === 'CRITICAL_MEDICAL_SHORTAGE'
        ? hub.urgency === 'CRITICAL'
        : !activeOrderHubIds.has(hub.id) || hub.urgency === 'CRITICAL';

    if (!needsDispatch) continue;

    const { category, quantity, isColdChain, spoilageMinutesRemaining } =
      selectPrimaryDeficitCategory(hub);
    if (quantity <= 0) continue;

    const excludedSupplierIds: string[] = [];
    interface SelectedDispatchPlan {
      supplier: SupplierWarehouse;
      allocatedQty: number;
      matchReasoning: string;
      counterfactual: string;
      vehicle: LogisticsVehicle;
      route: [number, number][];
      blockedDirect?: [number, number][];
      distanceKm: number;
      etaMinutes: number;
      safetyScore: number;
    }
    const selectedPlans: SelectedDispatchPlan[] = [];

    // Negotiate across up to 3 candidate suppliers if SAFE_ROUTE_NAVIGATOR issues ROUTE_VETO,
    // and split automatically across the top 2 safe warehouses if one depot lacks full stock.
    for (let attempt = 0; attempt < 3; attempt++) {
      const match = matchBestSupplier(hub, category, quantity, suppliers, hazards, {
        isColdChain,
        spoilageMinutesRemaining,
        excludeSupplierIds: excludedSupplierIds,
      });

      if (!match.supplier || match.allocatedQuantity <= 0) {
        agentLogs.push({
          id: `LOG-SO-${stamp}-${hub.id}-NONE`,
          timestamp: nowIso,
          agentRole: 'SUPPLIER_OPTIMIZER',
          action: 'STOCK_SHORTFALL_ALERT',
          reasoning: match.reasoning,
          targetEntityId: hub.id,
          confidence: 0.85,
          eventType: 'INFO',
          counterfactual: match.counterfactual,
        });
        break;
      }

      const candidateVeh = selectBestVehicleForOrder(
        vehicles,
        match.supplier,
        hub,
        category,
        match.allocatedQuantity,
        hazards,
        { isColdChain, spoilageMinutesRemaining }
      );
      if (!candidateVeh) break;

      const directPath: [number, number][] = [
        [match.supplier.lng, match.supplier.lat],
        [hub.lng, hub.lat],
      ];
      const directIntersected = isRouteIntersectingHazard(directPath, hazards);

      // If direct corridor was compromised, emit explicit ROUTE_VETO trace
      if (directIntersected) {
        const detourExceedsTtl =
          isColdChain && candidateVeh.etaMinutes > spoilageMinutesRemaining;
        const detourUnsafe = candidateVeh.safetyScore < 75;

        if (detourExceedsTtl || detourUnsafe) {
          excludedSupplierIds.push(match.supplier.id);
          auditRecords.push(
            createAuditRecord({
              actor: 'SAFE_ROUTE_NAVIGATOR',
              decisionType: 'ROUTE_VETO',
              verdict: 'VETO',
              entityId: match.supplier.id,
              rule: detourExceedsTtl
                ? 'COLD_CHAIN_DETOUR_TTL_EXCEEDED'
                : 'UNSAFE_CORRIDOR_VETO',
              details: `Vetoed ${match.supplier.id} -> ${hub.id}; negotiated alternate safe depot.`,
            })
          );
          agentLogs.push({
            id: `LOG-RN-${stamp}-${hub.id}-VETO-${attempt}`,
            timestamp: nowIso,
            agentRole: 'SAFE_ROUTE_NAVIGATOR',
            action: 'ROUTE_VETO',
            reasoning: `Vetoed ${match.supplier.id} corridor (${
              detourExceedsTtl
                ? `detour ETA ${candidateVeh.etaMinutes}m > ${spoilageMinutesRemaining}m TTL`
                : `safety ${candidateVeh.safetyScore}/100`
            }); requesting SUPPLIER_OPTIMIZER alternate.`,
            targetEntityId: match.supplier.id,
            confidence: 0.94,
            eventType: 'ROUTE_VETO',
            counterfactual: `Switched away from ${match.supplier.id} to protect cold-chain integrity and hazard margin.`,
          });
          continue;
        }
      }

      const primaryPlan: SelectedDispatchPlan = {
        supplier: match.supplier,
        allocatedQty: Math.min(match.allocatedQuantity, candidateVeh.vehicle.capacityUnits),
        matchReasoning: match.reasoning,
        counterfactual: match.counterfactual,
        vehicle: candidateVeh.vehicle,
        route: candidateVeh.route,
        blockedDirect: directIntersected ? directPath : undefined,
        distanceKm: candidateVeh.distanceKm,
        etaMinutes: candidateVeh.etaMinutes,
        safetyScore: candidateVeh.safetyScore,
      };
      selectedPlans.push(primaryPlan);

      agentLogs.push({
        id: `LOG-SO-${stamp}-${hub.id}`,
        timestamp: nowIso,
        agentRole: 'SUPPLIER_OPTIMIZER',
        action: isColdChain ? 'COLD_CHAIN_SUPPLIER_MATCH' : 'MATCH_REGIONAL_INVENTORY',
        reasoning: `Reserved ${primaryPlan.allocatedQty} ${category} from ${match.supplier.id} for ${hub.name} (${hub.urgency}).`,
        targetEntityId: match.supplier.id,
        confidence: 0.94,
        eventType: isColdChain ? 'COLD_CHAIN_PRIORITY' : 'HANDOFF',
        counterfactual: match.counterfactual,
      });

      agentLogs.push({
        id: `LOG-RN-${stamp}-${hub.id}`,
        timestamp: nowIso,
        agentRole: 'SAFE_ROUTE_NAVIGATOR',
        action: directIntersected ? 'ROUTE_VETO_DETOUR_VERIFIED' : 'VALIDATE_CORRIDOR_SAFETY',
        reasoning: directIntersected
          ? `Vetoed direct flooded path from ${match.supplier.id}; verified safe bypass (${primaryPlan.distanceKm} km, ETA ${primaryPlan.etaMinutes}m, safety ${primaryPlan.safetyScore}/100).`
          : `Verified clear corridor ${match.supplier.id} -> ${hub.id} (${primaryPlan.distanceKm} km, ETA ${primaryPlan.etaMinutes}m, safety ${primaryPlan.safetyScore}/100).`,
        targetEntityId: candidateVeh.vehicle.id,
        confidence: Number((primaryPlan.safetyScore / 100).toFixed(2)),
        eventType: directIntersected ? 'ROUTE_VETO' : 'INFO',
      });

      // Multi-Warehouse Split-Fulfillment across top 2 safe depots when primary depot lacks full stock
      const secondSplit = match.splits[1];
      if (primaryPlan.allocatedQty < quantity && secondSplit && secondSplit.quantity > 0) {
        const remainingVehicles = vehicles.filter(
          (v) => v.status === 'IDLE' && v.id !== primaryPlan.vehicle.id
        );
        const splitVeh = selectBestVehicleForOrder(
          remainingVehicles,
          secondSplit.supplier,
          hub,
          category,
          secondSplit.quantity,
          hazards,
          { isColdChain, spoilageMinutesRemaining }
        );
        if (splitVeh && splitVeh.safetyScore >= 75) {
          const splitDirect: [number, number][] = [
            [secondSplit.supplier.lng, secondSplit.supplier.lat],
            [hub.lng, hub.lat],
          ];
          const splitBlocked = isRouteIntersectingHazard(splitDirect, hazards);
          const splitQty = Math.min(secondSplit.quantity, splitVeh.vehicle.capacityUnits);
          selectedPlans.push({
            supplier: secondSplit.supplier,
            allocatedQty: splitQty,
            matchReasoning: `[SPLIT-FULFILLMENT] Secondary convoy from ${secondSplit.supplier.name} supplying ${splitQty} ${category}.`,
            counterfactual: `Primary depot ${primaryPlan.supplier.id} covered ${primaryPlan.allocatedQty}/${quantity}; split remaining ${splitQty} via ${secondSplit.supplier.id} instead of waiting for single-depot restock.`,
            vehicle: splitVeh.vehicle,
            route: splitVeh.route,
            blockedDirect: splitBlocked ? splitDirect : undefined,
            distanceKm: splitVeh.distanceKm,
            etaMinutes: splitVeh.etaMinutes,
            safetyScore: splitVeh.safetyScore,
          });

          agentLogs.push({
            id: `LOG-SO-${stamp}-${hub.id}-SPLIT2`,
            timestamp: nowIso,
            agentRole: 'SUPPLIER_OPTIMIZER',
            action: 'SPLIT_WAREHOUSE_ALLOCATION',
            reasoning: `Split fulfillment: ${primaryPlan.supplier.id} (${primaryPlan.allocatedQty}) + ${secondSplit.supplier.id} (${splitQty}) ${category} dispatched in parallel.`,
            targetEntityId: secondSplit.supplier.id,
            confidence: 0.93,
            eventType: 'HANDOFF',
            counterfactual: `Dual-depot split cut time-to-full-relief by eliminating sequential replenishment delays.`,
          });
        }
      }

      break;
    }

    if (selectedPlans.length === 0) continue;

    // AGENT 4: SWARM_COORDINATOR + Deterministic Guardrail Verification
    for (const selectedPlan of selectedPlans) {
      const orderId = `ORD-SWM-${stamp}${dispatchesCreated + 1}`;
      const candidateOrder: ReliefOrder = {
        id: orderId,
        supplierId: selectedPlan.supplier.id,
        hubId: hub.id,
        vehicleId: selectedPlan.vehicle.id,
        items: { [category]: selectedPlan.allocatedQty },
        status: 'APPROVED_BY_SWARM',
        routeSafetyScore: selectedPlan.safetyScore,
        isColdChain,
        spoilageMinutesRemaining,
        createdAt: nowIso,
        distanceKm: selectedPlan.distanceKm,
        etaMinutes: selectedPlan.etaMinutes,
        reasoning: `${selectedPlan.matchReasoning} Guardrail-approved dispatch via ${selectedPlan.vehicle.callsign}.`,
        counterfactual: selectedPlan.counterfactual,
      };

      const guardrailCheck = validateDispatchGuardrail({
        order: candidateOrder,
        supplier: selectedPlan.supplier,
        vehicle: selectedPlan.vehicle,
        routeWaypoints: selectedPlan.route,
        hazards,
      });

      if (!guardrailCheck.allowed) {
        candidateOrder.status = 'REJECTED_BY_GUARDRAIL';
        orders.unshift(candidateOrder);

        auditRecords.push(
          createAuditRecord({
            actor: 'GUARDRAIL_ENFORCER',
            decisionType: 'DISPATCH_REJECTED',
            verdict: 'BLOCK',
            entityId: orderId,
            rule: guardrailCheck.checkedRules.join(','),
            details: guardrailCheck.summary,
          })
        );

        agentLogs.push({
          id: `LOG-SC-${stamp}-${orderId}-BLK`,
          timestamp: nowIso,
          agentRole: 'SWARM_COORDINATOR',
          action: 'GUARDRAIL_BLOCK',
          reasoning: guardrailCheck.summary,
          targetEntityId: orderId,
          confidence: 0.99,
          eventType: 'GUARDRAIL_BLOCK',
        });
        continue;
      }

      // Reserve stock & assign vehicle cleanly
      selectedPlan.supplier.inventory[category] = Math.max(
        0,
        selectedPlan.supplier.inventory[category] - selectedPlan.allocatedQty
      );
      selectedPlan.supplier.dispatchCapacity = Math.max(
        0,
        selectedPlan.supplier.dispatchCapacity - 1
      );
      hub.requiredSupplies[category] = Math.max(
        0,
        hub.requiredSupplies[category] - selectedPlan.allocatedQty
      );

      selectedPlan.vehicle.status = selectedPlan.blockedDirect ? 'REROUTING' : 'EN_ROUTE';
      selectedPlan.vehicle.assignedOrderId = orderId;
      selectedPlan.vehicle.lat = selectedPlan.supplier.lat;
      selectedPlan.vehicle.lng = selectedPlan.supplier.lng;
      selectedPlan.vehicle.currentRoute = selectedPlan.route;
      selectedPlan.vehicle.blockedRoute = selectedPlan.blockedDirect;
      selectedPlan.vehicle.etaMinutes = selectedPlan.etaMinutes;
      selectedPlan.vehicle.speedKmh = isColdChain ? 52 : 46;
      selectedPlan.vehicle.routeSafetyScore = selectedPlan.safetyScore;
      if (isColdChain) {
        selectedPlan.vehicle.cargoTempC = selectedPlan.vehicle.cargoTempC ?? 2.4;
        selectedPlan.vehicle.coldChainSupported = true;
      }

      orders.unshift(candidateOrder);
      dispatchesCreated++;

      auditRecords.push(
        createAuditRecord({
          actor: 'GUARDRAIL_ENFORCER',
          decisionType: 'DISPATCH_APPROVED',
          verdict: 'PASS',
          entityId: orderId,
          rule: guardrailCheck.checkedRules.join(' | '),
          details: guardrailCheck.summary,
          metadata: {
            safetyScore: selectedPlan.safetyScore,
            isColdChain,
            etaMinutes: selectedPlan.etaMinutes,
          },
        })
      );

      agentLogs.push({
        id: `LOG-SC-${stamp}-${orderId}`,
        timestamp: nowIso,
        agentRole: 'SWARM_COORDINATOR',
        action: 'DISPATCH_APPROVED',
        reasoning: `Approved ${orderId}: ${selectedPlan.vehicle.callsign} carrying ${selectedPlan.allocatedQty} ${category} to ${hub.name} (ETA ${selectedPlan.etaMinutes}m${
          isColdChain ? `, TTL ${spoilageMinutesRemaining}m` : ''
        }).`,
        targetEntityId: orderId,
        confidence: 0.96,
        eventType: 'GUARDRAIL_PASS',
        counterfactual: selectedPlan.counterfactual,
      });
    }
  }

  if (dispatchesCreated === 0 && compromisedVehicles.length === 0) {
    agentLogs.push({
      id: `LOG-SC-${stamp}-STEADY`,
      timestamp: nowIso,
      agentRole: 'SWARM_COORDINATOR',
      action: 'MONITOR_ACTIVE_CONVOYS',
      reasoning: `All ${orders.length} relief orders are tracking along guardrail-verified hazard-free corridors.`,
      targetEntityId: orders[0]?.id ?? 'SWARM-GRID',
      confidence: 0.94,
      eventType: 'INFO',
    });
  }

  // Optional Gemini (@google/genai) Reasoning Trace Refinement
  const detElapsed = Math.max(2, Date.now() - cycleStartMs);
  const aiStartMs = Date.now();
  const geminiResult = await enrichSwarmReasoning({
    logs: agentLogs,
    hazards,
    orders,
    scenario,
    enableAi: input.useGeminiAI,
  });
  const aiElapsed = Math.max(detElapsed, Date.now() - aiStartMs);

  for (const log of agentLogs) {
    log.latencyMs = log.latencyMs ?? detElapsed;
    log.modelName = geminiResult.usedGemini ? GEMINI_MODEL_ID : 'deterministic-solver';
  }

  if (geminiResult.usedGemini) {
    for (const item of geminiResult.refinedLogs) {
      const target = agentLogs.find((l) => l.id === item.id);
      if (target && item.reasoning) {
        target.reasoning = item.reasoning;
        target.latencyMs = aiElapsed;
        target.modelName = GEMINI_MODEL_ID;
        if (item.counterfactual) {
          target.counterfactual = item.counterfactual;
        }
        if (item.confidence >= 0 && item.confidence <= 1) {
          target.confidence = Number(item.confidence.toFixed(2));
        }
      }
    }
  }

  const persistence = await persistSwarmSnapshot({ orders, auditRecords });

  return {
    orders,
    vehicles,
    suppliers,
    hubs,
    hazards,
    agentLogs,
    auditRecords,
    reasoningSource: geminiResult.usedGemini
      ? 'GEMINI_SWARM_AI'
      : 'DETERMINISTIC_SWARM_ENGINE',
    persistenceMode: persistence.mode,
  };
}
