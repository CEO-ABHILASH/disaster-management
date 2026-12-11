'use client';

import { Dispatch, MutableRefObject, SetStateAction, useCallback } from 'react';
import { completeVehicleDelivery } from '@/lib/agents/deliveryCompletion';
import {
  buildFallbackUserOrder,
  buildHazardFieldTicket,
  buildManualDispatchArtifacts,
  buildSupplyFieldTicket,
  buildUpdatedHubFromRequest,
  getSafeColdChainTemp,
} from '@/lib/agents/portalHandlers';
import { MAX_TELEMETRY_LOG_ITEMS } from '@/lib/constants';
import { logger } from '@/lib/logger';
import { fieldRequestSchema } from '@/lib/schemas/api';
import { sounds } from '@/lib/soundEffects';
import {
  AuditRecord,
  FieldTicket,
  LogisticsVehicle,
  ReliefHub,
  ReliefOrder,
  SafeRouteResult,
  SupplierWarehouse,
  SupplyCategory,
  SwarmAgentLog,
  SwarmCycleResult,
  SwarmScenarioEvent,
  WeatherHazardZone,
} from '@/types';

export type SupervisorTicketAction =
  | 'APPROVE_DISPATCH'
  | 'ASSIGN_ESCORT'
  | 'TRIGGER_REROUTE'
  | 'RESOLVE';

interface PortalSnapshot {
  suppliers: SupplierWarehouse[];
  hubs: ReliefHub[];
  vehicles: LogisticsVehicle[];
  hazards: WeatherHazardZone[];
  orders: ReliefOrder[];
}

interface UsePortalActionsParams {
  audioMuted: boolean;
  fieldTickets: FieldTicket[];
  stateRef: MutableRefObject<PortalSnapshot>;
  setSuppliers: Dispatch<SetStateAction<SupplierWarehouse[]>>;
  setHubs: Dispatch<SetStateAction<ReliefHub[]>>;
  setHazards: Dispatch<SetStateAction<WeatherHazardZone[]>>;
  setVehicles: Dispatch<SetStateAction<LogisticsVehicle[]>>;
  setOrders: Dispatch<SetStateAction<ReliefOrder[]>>;
  setSwarmLogs: Dispatch<SetStateAction<SwarmAgentLog[]>>;
  setAuditRecords: Dispatch<SetStateAction<AuditRecord[]>>;
  setFieldTickets: Dispatch<SetStateAction<FieldTicket[]>>;
  applySwarmResult: (result: SwarmCycleResult) => void;
  runSwarmCycle: (scenarioEvent?: SwarmScenarioEvent) => Promise<SwarmCycleResult | null>;
}

/**
 * Custom React hook encapsulating route recalculations, manual operator dispatches,
 * citizen request submissions, supervisor ticket actions, and closed-loop delivery arrivals.
 */
export function usePortalActions({
  audioMuted,
  fieldTickets,
  stateRef,
  setSuppliers,
  setHubs,
  setHazards,
  setVehicles,
  setOrders,
  setSwarmLogs,
  setAuditRecords,
  setFieldTickets,
  applySwarmResult,
  runSwarmCycle,
}: UsePortalActionsParams) {
  const recalculateSafeRoute = useCallback(
    async (
      vehicleId: string,
      destination: [number, number]
    ): Promise<SafeRouteResult | null> => {
      const veh = stateRef.current.vehicles.find((v) => v.id === vehicleId);
      if (!veh) return null;

      try {
        const res = await fetch('/api/routes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin: [veh.lng, veh.lat],
            destination,
            hazards: stateRef.current.hazards,
          }),
        });
        if (!res.ok) return null;

        const routeData = (await res.json()) as SafeRouteResult;
        setVehicles((prev) =>
          prev.map((v) =>
            v.id === vehicleId
              ? {
                  ...v,
                  currentRoute: routeData.coordinates,
                  blockedRoute: routeData.usedDetour ? routeData.directPath : undefined,
                  etaMinutes: routeData.durationMinutes,
                  routeSafetyScore: routeData.safetyScore,
                  status: routeData.usedDetour ? 'REROUTING' : 'EN_ROUTE',
                }
              : v
          )
        );
        return routeData;
      } catch (err) {
        logger.error('Route recalculation failed', err);
        return null;
      }
    },
    [setVehicles, stateRef]
  );

  const dispatchManualReliefOrder = useCallback(
    async (params: {
      supplierId: string;
      hubId: string;
      vehicleId: string;
      category: SupplyCategory;
      quantity: number;
    }): Promise<boolean> => {
      const sup = stateRef.current.suppliers.find((s) => s.id === params.supplierId);
      const hub = stateRef.current.hubs.find((h) => h.id === params.hubId);
      const veh = stateRef.current.vehicles.find((v) => v.id === params.vehicleId);
      if (!sup || !hub || !veh || params.quantity <= 0) return false;

      try {
        const res = await fetch('/api/routes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin: [sup.lng, sup.lat],
            destination: [hub.lng, hub.lat],
            hazards: stateRef.current.hazards,
          }),
        });
        if (!res.ok) return false;

        const route = (await res.json()) as SafeRouteResult;
        const { allocated, isColdChain, newOrder, logEntry, auditEntry } =
          buildManualDispatchArtifacts({ sup, hub, veh, category: params.category, quantity: params.quantity, route });

        setSuppliers((prev) =>
          prev.map((s) =>
            s.id === sup.id
              ? {
                  ...s,
                  dispatchCapacity: Math.max(0, s.dispatchCapacity - 1),
                  inventory: { ...s.inventory, [params.category]: Math.max(0, s.inventory[params.category] - allocated) },
                }
              : s
          )
        );
        setHubs((prev) =>
          prev.map((h) =>
            h.id === hub.id
              ? {
                  ...h,
                  requiredSupplies: { ...h.requiredSupplies, [params.category]: Math.max(0, h.requiredSupplies[params.category] - allocated) },
                }
              : h
          )
        );
        setVehicles((prev) =>
          prev.map((v) =>
            v.id === veh.id
              ? {
                  ...v,
                  lat: sup.lat,
                  lng: sup.lng,
                  status: route.usedDetour ? 'REROUTING' : 'EN_ROUTE',
                  assignedOrderId: newOrder.id,
                  currentRoute: route.coordinates,
                  blockedRoute: route.usedDetour ? route.directPath : undefined,
                  etaMinutes: route.durationMinutes,
                  speedKmh: 48,
                  routeSafetyScore: route.safetyScore,
                  cargoTempC: getSafeColdChainTemp(isColdChain, v.cargoTempC),
                  coldChainSupported: isColdChain || v.coldChainSupported,
                }
              : v
          )
        );
        setOrders((prev) => [newOrder, ...prev]);
        setSwarmLogs((prev) => [logEntry, ...prev].slice(0, MAX_TELEMETRY_LOG_ITEMS));
        setAuditRecords((prev) => [auditEntry, ...prev].slice(0, MAX_TELEMETRY_LOG_ITEMS));
        if (!audioMuted) sounds.playSuccessTone();
        return true;
      } catch (err) {
        logger.error('Manual dispatch failed', err);
        return false;
      }
    },
    [audioMuted, setAuditRecords, setHubs, setOrders, setSuppliers, setSwarmLogs, setVehicles, stateRef]
  );

  const submitUserRequest = useCallback(
    async (rawInput: unknown) => {
      const parsed = fieldRequestSchema.safeParse(rawInput);
      if (!parsed.success) {
        return {
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Invalid request input.',
        };
      }

      const payload = parsed.data;
      const nowIso = new Date().toISOString();
      const suffix = Date.now().toString().slice(-4);
      const snapshot = stateRef.current;

      if (payload.requestType === 'HAZARD_REPORT') {
        const hazardType = payload.hazardType ?? 'FLOOD';
        const hazardId = `HAZ-USR-${suffix}`;
        const newHazard: WeatherHazardZone = {
          id: hazardId,
          name: `Field Report: ${payload.locationLabel}`,
          type: hazardType,
          severity: payload.urgency === 'CRITICAL' ? 'EXTREME' : 'HIGH',
          lat: payload.lat,
          lng: payload.lng,
          radiusKm: payload.urgency === 'CRITICAL' ? 2.1 : 1.5,
          windSpeedKmh: hazardType === 'SEVERE_STORM' ? 82 : 54,
          precipitationMm: hazardType === 'FLOOD' ? 98 : 44,
          advisory: `${payload.notes} (Reported by ${payload.requesterName})`,
        };
        const updatedHazards = [newHazard, ...snapshot.hazards];
        setHazards(updatedHazards);

        let reroutedBySwarm = false;
        try {
          const res = await fetch('/api/swarm', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              suppliers: snapshot.suppliers,
              hubs: snapshot.hubs,
              vehicles: snapshot.vehicles,
              hazards: updatedHazards,
              existingOrders: snapshot.orders,
              scenarioEvent: 'ROUTINE_CYCLE',
            }),
          });
          if (res.ok) {
            applySwarmResult((await res.json()) as SwarmCycleResult);
            reroutedBySwarm = true;
          }
        } catch (err) {
          logger.warn('Hazard swarm sync fallback active', err);
        }

        const escort = snapshot.vehicles.find(
          (v) => v.type === 'POLICE_ESCORT' && v.status === 'IDLE'
        );
        const ticket = buildHazardFieldTicket({
          suffix,
          hazardId,
          newHazard,
          requesterName: payload.requesterName,
          locationLabel: payload.locationLabel,
          lat: payload.lat,
          lng: payload.lng,
          hazardType,
          urgency: payload.urgency,
          notes: payload.notes,
          reroutedBySwarm,
          escortId: escort?.id,
          nowIso,
        });
        setFieldTickets((prev) => [ticket, ...prev]);
        return { ok: true, ticket };
      }

      const category = payload.category ?? 'MEDICAL_KITS';
      const quantity = payload.quantity ?? 400;
      const { updatedHub, nextHubs } = buildUpdatedHubFromRequest({
        hubs: snapshot.hubs,
        hubId: payload.hubId,
        locationLabel: payload.locationLabel,
        lat: payload.lat,
        lng: payload.lng,
        urgency: payload.urgency,
        category,
        quantity,
        suffix,
      });
      setHubs(nextHubs);

      let matchedOrder: ReliefOrder | undefined;
      try {
        const res = await fetch('/api/swarm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            suppliers: snapshot.suppliers,
            hubs: nextHubs,
            vehicles: snapshot.vehicles,
            hazards: snapshot.hazards,
            existingOrders: snapshot.orders,
            scenarioEvent: category === 'MEDICAL_KITS' ? 'CRITICAL_MEDICAL_SHORTAGE' : 'ROUTINE_CYCLE',
          }),
        });
        if (res.ok) {
          const result = (await res.json()) as SwarmCycleResult;
          applySwarmResult(result);
          matchedOrder = result.orders.find((o) => o.hubId === updatedHub.id) ?? result.orders[0];
        }
      } catch (err) {
        logger.warn('User portal swarm matching fallback active', err);
      }

      if (!matchedOrder) {
        const fb = buildFallbackUserOrder({
          suppliers: snapshot.suppliers,
          vehicles: snapshot.vehicles,
          updatedHub,
          category,
          quantity,
          suffix,
          nowIso,
        });
        if (!fb) {
          return { ok: false, error: 'No regional vehicles or suppliers available.' };
        }
        matchedOrder = fb.order;
        setOrders((prev) => [fb.order, ...prev]);
        setVehicles((prev) =>
          prev.map((v) =>
            v.id === fb.vehicleId
              ? {
                  ...v,
                  status: 'EN_ROUTE',
                  assignedOrderId: fb.order.id,
                  currentRoute: fb.route,
                  etaMinutes: 12,
                  routeSafetyScore: 94,
                }
              : v
          )
        );
      }

      const ticket = buildSupplyFieldTicket({
        suffix,
        category,
        quantity,
        requesterName: payload.requesterName,
        updatedHub,
        urgency: payload.urgency,
        notes: payload.notes,
        matchedOrder,
        nowIso,
      });
      setFieldTickets((prev) => [ticket, ...prev]);
      return { ok: true, ticket, order: matchedOrder };
    },
    [applySwarmResult, setFieldTickets, setHazards, setHubs, setOrders, setVehicles, stateRef]
  );

  const performSupervisorTicketAction = useCallback(
    async (ticketId: string, action: SupervisorTicketAction) => {
      const targetTicket = fieldTickets.find((t) => t.id === ticketId);
      if (!targetTicket) return;

      const snapshot = stateRef.current;
      const nowIso = new Date().toISOString();
      const suffix = Date.now().toString().slice(-4);

      if (action === 'APPROVE_DISPATCH') {
        if (targetTicket.linkedOrderId) {
          setOrders((prev) =>
            prev.map((o) =>
              o.id === targetTicket.linkedOrderId ? { ...o, status: 'IN_TRANSIT' } : o
            )
          );
          const linkedOrder = snapshot.orders.find((o) => o.id === targetTicket.linkedOrderId);
          if (linkedOrder) {
            setVehicles((prev) =>
              prev.map((v) => (v.id === linkedOrder.vehicleId ? { ...v, status: 'EN_ROUTE' } : v))
            );
          }
        }
        setFieldTickets((prev) =>
          prev.map((t) => (t.id === ticketId ? { ...t, status: 'DISPATCHED' } : t))
        );
        setAuditRecords((prev) => [
          {
            id: `AUD-SUP-${suffix}`,
            timestamp: nowIso,
            actor: 'SUPERVISOR_PORTAL',
            decisionType: 'DISPATCH_APPROVED',
            verdict: 'PASS',
            entityId: targetTicket.linkedOrderId ?? ticketId,
            rule: 'DEPARTMENT_SUPERVISOR_SIGNOFF',
            details: `Supervisor approved dispatch for ticket ${ticketId} (${targetTicket.department}).`,
          },
          ...prev,
        ]);
      } else if (action === 'ASSIGN_ESCORT') {
        const escort =
          snapshot.vehicles.find((v) => v.type === 'POLICE_ESCORT' && v.status === 'IDLE') ||
          snapshot.vehicles.find((v) => v.type === 'POLICE_ESCORT');
        if (escort) {
          const linkedOrder = snapshot.orders.find((o) => o.id === targetTicket.linkedOrderId);
          const escortTarget = linkedOrder
            ? snapshot.vehicles.find((v) => v.id === linkedOrder.vehicleId)
            : null;
          const escortRoute: [number, number][] =
            escortTarget && escortTarget.currentRoute.length >= 2
              ? escortTarget.currentRoute
              : [
                  [escort.lng, escort.lat],
                  [targetTicket.lng, targetTicket.lat],
                ];
          setVehicles((prev) =>
            prev.map((v) =>
              v.id === escort.id
                ? { ...v, status: 'EN_ROUTE', assignedOrderId: targetTicket.linkedOrderId ?? null, currentRoute: escortRoute, etaMinutes: 7, speedKmh: 62, routeSafetyScore: 96 }
                : v
            )
          );
        }
        setFieldTickets((prev) =>
          prev.map((t) =>
            t.id === ticketId
              ? { ...t, status: 'ESCORT_ASSIGNED', assignedEscortId: escort?.id ?? t.assignedEscortId }
              : t
          )
        );
        setSwarmLogs((prev) => [
          {
            id: `LOG-ESC-${suffix}`,
            timestamp: nowIso,
            agentRole: 'SWARM_COORDINATOR',
            action: 'POLICE_ESCORT_ASSIGNED',
            reasoning: `Supervisor deployed ${escort?.callsign ?? 'Police Escort'} to clear emergency corridor for ${targetTicket.locationLabel}.`,
            targetEntityId: escort?.id ?? ticketId,
            confidence: 0.96,
            eventType: 'HANDOFF',
          },
          ...prev,
        ]);
      } else if (action === 'TRIGGER_REROUTE') {
        const linkedOrder = snapshot.orders.find((o) => o.id === targetTicket.linkedOrderId);
        const linkedHub = linkedOrder
          ? snapshot.hubs.find((h) => h.id === linkedOrder.hubId)
          : null;
        if (linkedOrder && linkedHub) {
          await recalculateSafeRoute(linkedOrder.vehicleId, [linkedHub.lng, linkedHub.lat]);
        } else {
          await runSwarmCycle('FLASH_FLOOD_HIGHWAY');
        }
        setFieldTickets((prev) =>
          prev.map((t) => (t.id === ticketId ? { ...t, status: 'REROUTED' } : t))
        );
      } else if (action === 'RESOLVE') {
        if (targetTicket.linkedOrderId) {
          setOrders((prev) =>
            prev.map((o) =>
              o.id === targetTicket.linkedOrderId ? { ...o, status: 'DELIVERED' } : o
            )
          );
          const linkedOrder = snapshot.orders.find((o) => o.id === targetTicket.linkedOrderId);
          if (linkedOrder) {
            setVehicles((prev) =>
              prev.map((v) =>
                v.id === linkedOrder.vehicleId ? { ...v, status: 'DELIVERING', etaMinutes: 0 } : v
              )
            );
          }
        }
        setFieldTickets((prev) =>
          prev.map((t) => (t.id === ticketId ? { ...t, status: 'RESOLVED' } : t))
        );
      }

      if (!audioMuted) sounds.playSuccessTone();
    },
    [audioMuted, fieldTickets, recalculateSafeRoute, runSwarmCycle, setAuditRecords, setFieldTickets, setOrders, setSwarmLogs, setVehicles, stateRef]
  );

  const handleVehicleArrive = useCallback(
    (vehicleId: string) => {
      const snapshot = stateRef.current;
      const outcome = completeVehicleDelivery({
        vehicleId,
        vehicles: snapshot.vehicles,
        orders: snapshot.orders,
        hubs: snapshot.hubs,
      });
      if (!outcome.completed) return;

      setVehicles(outcome.vehicles);
      setOrders(outcome.orders);
      setHubs(outcome.hubs);
      if (outcome.newLog) setSwarmLogs((prev) => [outcome.newLog!, ...prev].slice(0, MAX_TELEMETRY_LOG_ITEMS));
      if (outcome.newAudit) setAuditRecords((prev) => [outcome.newAudit!, ...prev].slice(0, MAX_TELEMETRY_LOG_ITEMS));
      if (outcome.deliveredOrderId) {
        setFieldTickets((prev) =>
          prev.map((t) =>
            t.linkedOrderId === outcome.deliveredOrderId ? { ...t, status: 'RESOLVED' } : t
          )
        );
      }
      if (!audioMuted) sounds.playSuccessTone();
    },
    [audioMuted, setAuditRecords, setFieldTickets, setHubs, setOrders, setSwarmLogs, setVehicles, stateRef]
  );

  return {
    recalculateSafeRoute,
    dispatchManualReliefOrder,
    submitUserRequest,
    performSupervisorTicketAction,
    handleVehicleArrive,
  };
}
