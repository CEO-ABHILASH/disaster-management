'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  INITIAL_AUDIT_RECORDS,
  INITIAL_FIELD_TICKETS,
  INITIAL_HAZARDS,
  INITIAL_ORDERS,
  INITIAL_RELIEF_HUBS,
  INITIAL_SUPPLIERS,
  INITIAL_SWARM_LOGS,
  INITIAL_VEHICLES,
} from '@/data/logisticsData';
import { completeVehicleDelivery } from '@/lib/agents/deliveryCompletion';
import { runAutonomousWatchdogSweep } from '@/lib/agents/watchdog';
import { fieldRequestSchema } from '@/lib/schemas/api';
import { sounds } from '@/lib/soundEffects';
import {
  AuditRecord,
  CopilotResponse,
  FieldTicket,
  GeminiTelemetryStatus,
  LogisticsVehicle,
  MapStyleMode,
  ReliefHub,
  ReliefOrder,
  SafeRouteResult,
  SupervisorDepartment,
  SupplierWarehouse,
  SupplyCategory,
  SwarmAgentLog,
  SwarmCycleResult,
  SwarmScenarioEvent,
  WeatherHazardZone,
  WeatherTelemetry,
} from '@/types';

export type AppView = 'LANDING' | 'FLEET';
export type SupervisorTicketAction =
  | 'APPROVE_DISPATCH'
  | 'ASSIGN_ESCORT'
  | 'TRIGGER_REROUTE'
  | 'RESOLVE';

interface EmergencyContextType {
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  audioMuted: boolean;
  toggleAudio: () => void;
  isOffline: boolean;
  toggleOfflineMode: () => void;
  offlineQueue: SwarmScenarioEvent[];
  syncOfflineQueue: () => Promise<void>;

  // Continuous 15s Auto-Swarm Watchdog & Closed-Loop Arrival
  autoSwarmActive: boolean;
  toggleAutoSwarm: () => void;
  watchdogCountdownSec: number;
  handleVehicleArrive: (vehicleId: string) => void;

  // Domain Entities
  suppliers: SupplierWarehouse[];
  hubs: ReliefHub[];
  hazards: WeatherHazardZone[];
  vehicles: LogisticsVehicle[];
  orders: ReliefOrder[];
  swarmLogs: SwarmAgentLog[];
  auditRecords: AuditRecord[];
  weatherTelemetry: WeatherTelemetry | null;
  geminiStatus: GeminiTelemetryStatus | null;
  lastAiLatencyMs: number | null;
  reasoningSource: 'GEMINI_SWARM_AI' | 'DETERMINISTIC_SWARM_ENGINE';
  persistenceMode: 'FIRESTORE' | 'IN_MEMORY';
  isSwarmRunning: boolean;
  isAutoMotionActive: boolean;
  setIsAutoMotionActive: (active: boolean) => void;
  mapStyleMode: MapStyleMode;
  setMapStyleMode: (mode: MapStyleMode) => void;

  // Dual Portals State
  fieldTickets: FieldTicket[];
  activeDepartment: SupervisorDepartment | null;
  loginSupervisorDepartment: (dept: SupervisorDepartment) => void;
  logoutSupervisorDepartment: () => void;
  submitUserRequest: (rawInput: unknown) => Promise<{
    ok: boolean;
    error?: string;
    ticket?: FieldTicket;
    order?: ReliefOrder;
  }>;
  performSupervisorTicketAction: (
    ticketId: string,
    action: SupervisorTicketAction
  ) => Promise<void>;

  // Copilot State
  copilotResponse: CopilotResponse | null;
  isCopilotLoading: boolean;
  sendCopilotDirective: (directive: string) => Promise<CopilotResponse | null>;

  // Selection State
  selectedSupplierId: string | null;
  setSelectedSupplierId: (id: string | null) => void;
  selectedHubId: string | null;
  setSelectedHubId: (id: string | null) => void;
  selectedVehicleId: string | null;
  setSelectedVehicleId: (id: string | null) => void;
  selectedHazardId: string | null;
  setSelectedHazardId: (id: string | null) => void;

  // Actions
  runSwarmCycle: (scenarioEvent?: SwarmScenarioEvent) => Promise<SwarmCycleResult | null>;
  refreshWeather: (lat?: number, lng?: number) => Promise<void>;
  recalculateSafeRoute: (
    vehicleId: string,
    destination: [number, number]
  ) => Promise<SafeRouteResult | null>;
  dispatchManualReliefOrder: (params: {
    supplierId: string;
    hubId: string;
    vehicleId: string;
    category: SupplyCategory;
    quantity: number;
  }) => Promise<boolean>;
  toggleHazardZone: (hazardId: string) => void;
  updateVehicleStatus: (
    vehicleId: string,
    status: LogisticsVehicle['status']
  ) => void;
  resetSwarmState: () => void;
}

const EmergencyContext = createContext<EmergencyContextType | undefined>(undefined);

export const EmergencyProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [activeView, setActiveView] = useState<AppView>('LANDING');
  const [audioMuted, setAudioMuted] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [offlineQueue, setOfflineQueue] = useState<SwarmScenarioEvent[]>([]);

  const [isSwarmRunning, setIsSwarmRunning] = useState<boolean>(false);
  const [isAutoMotionActive, setIsAutoMotionActive] = useState<boolean>(true);
  const [autoSwarmActive, setAutoSwarmActive] = useState<boolean>(true);
  const [watchdogCountdownSec, setWatchdogCountdownSec] = useState<number>(15);
  const [mapStyleMode, setMapStyleMode] = useState<MapStyleMode>('dark');
  const [fieldTickets, setFieldTickets] = useState<FieldTicket[]>(INITIAL_FIELD_TICKETS);
  const [activeDepartment, setActiveDepartment] =
    useState<SupervisorDepartment | null>(null);

  const [copilotResponse, setCopilotResponse] = useState<CopilotResponse | null>(null);
  const [isCopilotLoading, setIsCopilotLoading] = useState<boolean>(false);

  const [suppliers, setSuppliers] = useState<SupplierWarehouse[]>(INITIAL_SUPPLIERS);
  const [hubs, setHubs] = useState<ReliefHub[]>(INITIAL_RELIEF_HUBS);
  const [hazards, setHazards] = useState<WeatherHazardZone[]>(INITIAL_HAZARDS);
  const [vehicles, setVehicles] = useState<LogisticsVehicle[]>(INITIAL_VEHICLES);
  const [orders, setOrders] = useState<ReliefOrder[]>(INITIAL_ORDERS);
  const [swarmLogs, setSwarmLogs] = useState<SwarmAgentLog[]>(INITIAL_SWARM_LOGS);
  const [auditRecords, setAuditRecords] = useState<AuditRecord[]>(INITIAL_AUDIT_RECORDS);
  const [weatherTelemetry, setWeatherTelemetry] = useState<WeatherTelemetry | null>(null);
  const [geminiStatus, setGeminiStatus] = useState<GeminiTelemetryStatus | null>(null);
  const [lastAiLatencyMs, setLastAiLatencyMs] = useState<number | null>(null);
  const [reasoningSource, setReasoningSource] = useState<
    'GEMINI_SWARM_AI' | 'DETERMINISTIC_SWARM_ENGINE'
  >('DETERMINISTIC_SWARM_ENGINE');
  const [persistenceMode, setPersistenceMode] = useState<'FIRESTORE' | 'IN_MEMORY'>(
    'IN_MEMORY'
  );
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(
    INITIAL_SUPPLIERS[0]?.id ?? null
  );
  const [selectedHubId, setSelectedHubId] = useState<string | null>(
    INITIAL_RELIEF_HUBS[0]?.id ?? null
  );
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(
    INITIAL_VEHICLES[1]?.id ?? null
  );
  const [selectedHazardId, setSelectedHazardId] = useState<string | null>(
    INITIAL_HAZARDS[0]?.id ?? null
  );

  const routeStepRef = useRef<Record<string, number>>({});
  const watchdogSecRef = useRef<number>(15);
  const stateRef = useRef({ suppliers, hubs, vehicles, hazards, orders });
  useEffect(() => {
    stateRef.current = { suppliers, hubs, vehicles, hazards, orders };
  }, [suppliers, hubs, vehicles, hazards, orders]);

  const toggleAudio = useCallback(() => {
    setAudioMuted((prev) => {
      const next = !prev;
      sounds.muted = next;
      return next;
    });
  }, []);

  const toggleAutoSwarm = useCallback(() => {
    setAutoSwarmActive((prev) => {
      const next = !prev;
      if (next) {
        watchdogSecRef.current = 15;
        setWatchdogCountdownSec(15);
      }
      return next;
    });
  }, []);

  const refreshWeather = useCallback(async (lat = 17.415, lng = 78.445) => {
    try {
      const res = await fetch('/api/weather', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat,
          lng,
          hazards: stateRef.current.hazards,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as WeatherTelemetry;
        setWeatherTelemetry(data);
      }
    } catch (err) {
      console.warn('Weather telemetry refresh error:', err);
    }
  }, []);

  useEffect(() => {
    void refreshWeather();
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: GeminiTelemetryStatus | null) => {
        if (data) {
          setGeminiStatus(data);
          if (data.configured) {
            setReasoningSource('GEMINI_SWARM_AI');
          }
        }
      })
      .catch((err) => console.warn('Health telemetry probe fallback:', err));
  }, [refreshWeather]);

  // Real-time Cold-Chain Shelf-Life Decay Engine
  useEffect(() => {
    if (!isAutoMotionActive) return;

    const decayTimer = setInterval(() => {
      setOrders((prevOrders) =>
        prevOrders.map((ord) => {
          if (
            !ord.isColdChain ||
            ord.status === 'DELIVERED' ||
            ord.status === 'REJECTED_BY_GUARDRAIL'
          ) {
            return ord;
          }
          const nextTtl = Math.max(1, ord.spoilageMinutesRemaining - 1);
          return { ...ord, spoilageMinutesRemaining: nextTtl };
        })
      );
    }, 15_000);

    return () => clearInterval(decayTimer);
  }, [isAutoMotionActive]);

  // Smooth convoy movement along safe detour routes
  useEffect(() => {
    if (!isAutoMotionActive) return;

    const timer = setInterval(() => {
      setVehicles((prev) =>
        prev.map((veh) => {
          if (
            (veh.status !== 'EN_ROUTE' && veh.status !== 'REROUTING') ||
            veh.currentRoute.length < 2
          ) {
            return veh;
          }

          const currentStep = routeStepRef.current[veh.id] ?? 0;
          const totalSegments = veh.currentRoute.length - 1;
          const nextStep = (currentStep + 0.22) % totalSegments;
          routeStepRef.current[veh.id] = nextStep;

          const segIdx = Math.floor(nextStep);
          const t = nextStep - segIdx;
          const p1 = veh.currentRoute[segIdx];
          const p2 = veh.currentRoute[Math.min(segIdx + 1, veh.currentRoute.length - 1)];
          if (!p1 || !p2) return veh;

          return {
            ...veh,
            lat: Number((p1[1] + (p2[1] - p1[1]) * t).toFixed(5)),
            lng: Number((p1[0] + (p2[0] - p1[0]) * t).toFixed(5)),
          };
        })
      );
    }, 2200);

    return () => clearInterval(timer);
  }, [isAutoMotionActive]);

  const applySwarmResult = useCallback(
    (result: SwarmCycleResult) => {
      setSuppliers(result.suppliers);
      setHubs(result.hubs);
      setHazards(result.hazards);
      setVehicles(result.vehicles);
      setOrders(result.orders);
      setReasoningSource(result.reasoningSource);
      setPersistenceMode(result.persistenceMode);
      setSwarmLogs((prev) => [...result.agentLogs, ...prev].slice(0, 60));
      setAuditRecords((prev) => [...result.auditRecords, ...prev].slice(0, 60));

      if (!audioMuted) {
        sounds.playSuccessTone();
      }
    },
    [audioMuted]
  );

  const runSwarmCycle = useCallback(
    async (
      scenarioEvent: SwarmScenarioEvent = 'ROUTINE_CYCLE'
    ): Promise<SwarmCycleResult | null> => {
      if (isOffline) {
        setOfflineQueue((prev) => [...prev, scenarioEvent]);
        return null;
      }

      setIsSwarmRunning(true);
      const startedAt = Date.now();
      try {
        const snapshot = stateRef.current;
        const response = await fetch('/api/swarm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            suppliers: snapshot.suppliers,
            hubs: snapshot.hubs,
            vehicles: snapshot.vehicles,
            hazards: snapshot.hazards,
            existingOrders: snapshot.orders,
            scenarioEvent,
          }),
        });

        if (!response.ok) {
          throw new Error(`Swarm API responded with ${response.status}`);
        }

        const result = (await response.json()) as SwarmCycleResult;
        setLastAiLatencyMs(Date.now() - startedAt);
        applySwarmResult(result);
        return result;
      } catch (err) {
        console.error('Swarm coordination cycle failed:', err);
        return null;
      } finally {
        setIsSwarmRunning(false);
      }
    },
    [applySwarmResult, isOffline]
  );

  const sendCopilotDirective = useCallback(
    async (directive: string): Promise<CopilotResponse | null> => {
      if (!directive.trim()) return null;
      setIsCopilotLoading(true);
      const startedAt = Date.now();
      try {
        const snapshot = stateRef.current;
        const res = await fetch('/api/copilot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            directive,
            suppliers: snapshot.suppliers,
            hubs: snapshot.hubs,
            vehicles: snapshot.vehicles,
            hazards: snapshot.hazards,
            existingOrders: snapshot.orders,
          }),
        });
        if (!res.ok) return null;

        const data = (await res.json()) as CopilotResponse;
        setLastAiLatencyMs(Date.now() - startedAt);
        setCopilotResponse(data);
        if (data.swarmResult) {
          applySwarmResult(data.swarmResult);
        }
        return data;
      } catch (err) {
        console.error('Copilot directive failed:', err);
        return null;
      } finally {
        setIsCopilotLoading(false);
      }
    },
    [applySwarmResult]
  );

  const toggleOfflineMode = useCallback(() => {
    setIsOffline((prev) => !prev);
  }, []);

  const syncOfflineQueue = useCallback(async () => {
    if (isOffline || offlineQueue.length === 0) return;
    const queued = [...offlineQueue];
    setOfflineQueue([]);
    for (const evt of queued) {
      await runSwarmCycle(evt);
    }
  }, [isOffline, offlineQueue, runSwarmCycle]);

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
        console.error('Route recalculation failed:', err);
        return null;
      }
    },
    []
  );

  const dispatchManualReliefOrder = useCallback(
    async ({
      supplierId,
      hubId,
      vehicleId,
      category,
      quantity,
    }: {
      supplierId: string;
      hubId: string;
      vehicleId: string;
      category: SupplyCategory;
      quantity: number;
    }): Promise<boolean> => {
      const sup = stateRef.current.suppliers.find((s) => s.id === supplierId);
      const hub = stateRef.current.hubs.find((h) => h.id === hubId);
      const veh = stateRef.current.vehicles.find((v) => v.id === vehicleId);
      if (!sup || !hub || !veh || quantity <= 0) return false;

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
        const orderId = `ORD-MAN-${Date.now().toString().slice(-4)}`;
        const allocated = Math.min(quantity, sup.inventory[category], veh.capacityUnits);
        const isColdChain = category === 'MEDICAL_KITS';
        const spoilageMinutesRemaining = isColdChain ? 45 : 240;

        setSuppliers((prev) =>
          prev.map((s) =>
            s.id === sup.id
              ? {
                  ...s,
                  dispatchCapacity: Math.max(0, s.dispatchCapacity - 1),
                  inventory: {
                    ...s.inventory,
                    [category]: Math.max(0, s.inventory[category] - allocated),
                  },
                }
              : s
          )
        );

        setHubs((prev) =>
          prev.map((h) =>
            h.id === hub.id
              ? {
                  ...h,
                  requiredSupplies: {
                    ...h.requiredSupplies,
                    [category]: Math.max(0, h.requiredSupplies[category] - allocated),
                  },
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
                  assignedOrderId: orderId,
                  currentRoute: route.coordinates,
                  blockedRoute: route.usedDetour ? route.directPath : undefined,
                  etaMinutes: route.durationMinutes,
                  speedKmh: 48,
                  routeSafetyScore: route.safetyScore,
                  cargoTempC: isColdChain ? 2.4 : v.cargoTempC,
                  coldChainSupported: isColdChain || v.coldChainSupported,
                }
              : v
          )
        );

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
          createdAt: new Date().toISOString(),
          distanceKm: route.distanceKm,
          etaMinutes: route.durationMinutes,
          reasoning: `Operator dispatch verified via ${route.provider} (safety score ${route.safetyScore}/100).`,
        };
        setOrders((prev) => [newOrder, ...prev]);

        const logEntry: SwarmAgentLog = {
          id: `LOG-MAN-${Date.now().toString().slice(-4)}`,
          timestamp: new Date().toISOString(),
          agentRole: 'SWARM_COORDINATOR',
          action: 'OPERATOR_DISPATCH_APPROVED',
          reasoning: `Dispatched ${veh.callsign} with ${allocated} ${category} from ${sup.name} to ${hub.name} (${route.distanceKm} km, ETA ${route.durationMinutes}m).`,
          targetEntityId: orderId,
          confidence: Number((route.safetyScore / 100).toFixed(2)),
          eventType: 'GUARDRAIL_PASS',
        };
        setSwarmLogs((prev) => [logEntry, ...prev].slice(0, 60));

        const auditEntry: AuditRecord = {
          id: `AUD-MAN-${Date.now().toString().slice(-4)}`,
          timestamp: new Date().toISOString(),
          actor: 'GUARDRAIL_ENFORCER',
          decisionType: 'DISPATCH_APPROVED',
          verdict: 'PASS',
          entityId: orderId,
          rule: 'OPERATOR_SAFE_ROUTE_CHECK',
          details: `Approved manual dispatch ${orderId}: ${allocated} ${category}, safety ${route.safetyScore}/100.`,
        };
        setAuditRecords((prev) => [auditEntry, ...prev].slice(0, 60));

        if (!audioMuted) {
          sounds.playSuccessTone();
        }
        return true;
      } catch (err) {
        console.error('Manual dispatch failed:', err);
        return false;
      }
    },
    [audioMuted]
  );

  const toggleHazardZone = useCallback((hazardId: string) => {
    setHazards((prev) => {
      const exists = prev.some((h) => h.id === hazardId);
      if (exists) {
        return prev.filter((h) => h.id !== hazardId);
      }
      const initial = INITIAL_HAZARDS.find((h) => h.id === hazardId);
      return initial ? [...prev, initial] : prev;
    });
  }, []);

  const updateVehicleStatus = useCallback(
    (vehicleId: string, status: LogisticsVehicle['status']) => {
      setVehicles((prev) =>
        prev.map((v) =>
          v.id === vehicleId
            ? {
                ...v,
                status,
                speedKmh: status === 'IDLE' ? 0 : status === 'DELIVERING' ? 16 : 48,
                etaMinutes: status === 'IDLE' ? 0 : v.etaMinutes || 10,
              }
            : v
        )
      );
    },
    []
  );

  const resetSwarmState = useCallback(() => {
    routeStepRef.current = {};
    setSuppliers(INITIAL_SUPPLIERS);
    setHubs(INITIAL_RELIEF_HUBS);
    setHazards(INITIAL_HAZARDS);
    setVehicles(INITIAL_VEHICLES);
    setOrders(INITIAL_ORDERS);
    setSwarmLogs(INITIAL_SWARM_LOGS);
    setAuditRecords(INITIAL_AUDIT_RECORDS);
    setFieldTickets(INITIAL_FIELD_TICKETS);
    setCopilotResponse(null);
    setReasoningSource('DETERMINISTIC_SWARM_ENGINE');
  }, []);

  const loginSupervisorDepartment = useCallback((dept: SupervisorDepartment) => {
    setActiveDepartment(dept);
  }, []);

  const logoutSupervisorDepartment = useCallback(() => {
    setActiveDepartment(null);
  }, []);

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

        let swarmRes: SwarmCycleResult | null = null;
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
            swarmRes = (await res.json()) as SwarmCycleResult;
            applySwarmResult(swarmRes);
          }
        } catch (err) {
          console.warn('Hazard swarm sync fallback:', err);
        }

        const escort = snapshot.vehicles.find(
          (v) => v.type === 'POLICE_ESCORT' && v.status === 'IDLE'
        );
        const ticket: FieldTicket = {
          id: `TKT-POL-${suffix}`,
          requestType: 'HAZARD_REPORT',
          department: 'POLICE',
          requesterName: payload.requesterName,
          locationLabel: payload.locationLabel,
          lat: payload.lat,
          lng: payload.lng,
          hazardType,
          urgency: payload.urgency,
          notes: payload.notes,
          status: swarmRes ? 'REROUTED' : 'PENDING_REVIEW',
          linkedHazardId: hazardId,
          assignedEscortId: escort?.id,
          aiRecommendation: `Injected ${newHazard.severity} ${hazardType} perimeter & triggered Safe-Route Navigator corridor veto.`,
          counterfactual: `Zero convoy entry allowed inside ${newHazard.radiusKm} km hazard zone.`,
          createdAt: nowIso,
        };

        setFieldTickets((prev) => [ticket, ...prev]);
        return { ok: true, ticket };
      }

      // Supply Request -> inject or update target ReliefHub demand & trigger autonomous swarm matching
      const category = payload.category ?? 'MEDICAL_KITS';
      const qty = payload.quantity ?? 400;
      const targetHub =
        snapshot.hubs.find((h) => h.id === payload.hubId) ??
        snapshot.hubs[0];
      const syntheticHubId =
        payload.hubId && targetHub ? targetHub.id : `HUB-USR-${suffix}`;

      const updatedHub: ReliefHub =
        payload.hubId && targetHub
          ? {
              ...targetHub,
              urgency: payload.urgency,
              coldChainUrgent: category === 'MEDICAL_KITS' || targetHub.coldChainUrgent,
              requiredSupplies: {
                ...targetHub.requiredSupplies,
                [category]: (targetHub.requiredSupplies[category] ?? 0) + qty,
              },
            }
          : {
            id: syntheticHubId,
            name: payload.locationLabel,
            region: 'Field Request',
            lat: payload.lat,
            lng: payload.lng,
            urgency: payload.urgency,
            populationAffected: 1800,
            coldChainUrgent: category === 'MEDICAL_KITS',
            requiredSupplies: {
              WATER: category === 'WATER' ? qty : 0,
              FOOD_RATIONS: category === 'FOOD_RATIONS' ? qty : 0,
              MEDICAL_KITS: category === 'MEDICAL_KITS' ? qty : 0,
              GENERATORS: category === 'GENERATORS' ? qty : 0,
              FUEL: category === 'FUEL' ? qty : 0,
            },
          };

      const nextHubs = payload.hubId
        ? snapshot.hubs.map((h) => (h.id === updatedHub.id ? updatedHub : h))
        : [updatedHub, ...snapshot.hubs];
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
            scenarioEvent:
              category === 'MEDICAL_KITS'
                ? 'CRITICAL_MEDICAL_SHORTAGE'
                : 'ROUTINE_CYCLE',
          }),
        });
        if (res.ok) {
          const result = (await res.json()) as SwarmCycleResult;
          applySwarmResult(result);
          matchedOrder =
            result.orders.find((o) => o.hubId === updatedHub.id) ??
            result.orders[0];
        }
      } catch (err) {
        console.warn('User portal swarm matching fallback:', err);
      }

      if (!matchedOrder) {
        // Deterministic local fallback order when fetch is mocked/offline so state stays synced
        const fallbackSup =
          snapshot.suppliers.find((s) => s.status === 'OPERATIONAL') ??
          snapshot.suppliers[0];
        const fallbackVeh =
          snapshot.vehicles.find(
            (v) => v.status === 'IDLE' && v.type !== 'POLICE_ESCORT'
          ) ?? snapshot.vehicles[0];
        if (!fallbackSup || !fallbackVeh) {
          return { ok: false, error: 'No regional vehicles or suppliers available.' };
        }
        const fallbackOrderId = `ORD-USR-${suffix}`;
        matchedOrder = {
          id: fallbackOrderId,
          supplierId: fallbackSup.id,
          hubId: updatedHub.id,
          vehicleId: fallbackVeh.id,
          items: { [category]: qty },
          status: 'APPROVED_BY_SWARM',
          routeSafetyScore: 94,
          isColdChain: category === 'MEDICAL_KITS',
          spoilageMinutesRemaining: category === 'MEDICAL_KITS' ? 42 : 240,
          createdAt: nowIso,
          distanceKm: 8.6,
          etaMinutes: 12,
          reasoning: `Matched ${fallbackSup.name} -> ${fallbackVeh.callsign} for immediate ${category} deployment.`,
          counterfactual: `Bypassed compromised flood depots in favor of operational hub ${fallbackSup.id}.`,
        };
        setOrders((prev) => [matchedOrder!, ...prev]);
        setVehicles((prev) =>
          prev.map((v) =>
            v.id === fallbackVeh.id
              ? {
                  ...v,
                  status: 'EN_ROUTE',
                  assignedOrderId: fallbackOrderId,
                  currentRoute: [
                    [fallbackSup.lng, fallbackSup.lat],
                    [updatedHub.lng, updatedHub.lat],
                  ],
                  etaMinutes: 12,
                  routeSafetyScore: 94,
                }
              : v
          )
        );
      }

      const dept: Exclude<SupervisorDepartment, 'HQ'> =
        category === 'MEDICAL_KITS' ? 'MEDICAL' : 'LOGISTICS';
      const ticket: FieldTicket = {
        id: `TKT-${dept.slice(0, 3)}-${suffix}`,
        requestType: 'SUPPLY_REQUEST',
        department: dept,
        requesterName: payload.requesterName,
        locationLabel: updatedHub.name,
        lat: updatedHub.lat,
        lng: updatedHub.lng,
        hubId: updatedHub.id,
        category,
        quantity: qty,
        urgency: payload.urgency,
        notes: payload.notes,
        status: 'SWARM_MATCHED',
        linkedOrderId: matchedOrder.id,
        aiRecommendation:
          matchedOrder.reasoning ??
          `Assigned ${matchedOrder.supplierId} -> ${matchedOrder.vehicleId}`,
        counterfactual: matchedOrder.counterfactual,
        createdAt: nowIso,
      };
      setFieldTickets((prev) => [ticket, ...prev]);
      return { ok: true, ticket, order: matchedOrder };
    },
    [applySwarmResult]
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
          const linkedOrder = snapshot.orders.find(
            (o) => o.id === targetTicket.linkedOrderId
          );
          if (linkedOrder) {
            setVehicles((prev) =>
              prev.map((v) =>
                v.id === linkedOrder.vehicleId ? { ...v, status: 'EN_ROUTE' } : v
              )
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
          snapshot.vehicles.find(
            (v) => v.type === 'POLICE_ESCORT' && v.status === 'IDLE'
          ) || snapshot.vehicles.find((v) => v.type === 'POLICE_ESCORT');

        if (escort) {
          const linkedOrder = snapshot.orders.find(
            (o) => o.id === targetTicket.linkedOrderId
          );
          const escortTargetVeh = linkedOrder
            ? snapshot.vehicles.find((v) => v.id === linkedOrder.vehicleId)
            : null;
          const escortRoute: [number, number][] =
            escortTargetVeh && escortTargetVeh.currentRoute.length >= 2
              ? escortTargetVeh.currentRoute
              : [
                  [escort.lng, escort.lat],
                  [targetTicket.lng, targetTicket.lat],
                ];

          setVehicles((prev) =>
            prev.map((v) =>
              v.id === escort.id
                ? {
                    ...v,
                    status: 'EN_ROUTE',
                    assignedOrderId: targetTicket.linkedOrderId ?? null,
                    currentRoute: escortRoute,
                    etaMinutes: 7,
                    speedKmh: 62,
                    routeSafetyScore: 96,
                  }
                : v
            )
          );
        }

        setFieldTickets((prev) =>
          prev.map((t) =>
            t.id === ticketId
              ? {
                  ...t,
                  status: 'ESCORT_ASSIGNED',
                  assignedEscortId: escort?.id ?? t.assignedEscortId,
                }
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
        const linkedOrder = snapshot.orders.find(
          (o) => o.id === targetTicket.linkedOrderId
        );
        const linkedHub = linkedOrder
          ? snapshot.hubs.find((h) => h.id === linkedOrder.hubId)
          : null;
        if (linkedOrder && linkedHub) {
          await recalculateSafeRoute(linkedOrder.vehicleId, [
            linkedHub.lng,
            linkedHub.lat,
          ]);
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
          const linkedOrder = snapshot.orders.find(
            (o) => o.id === targetTicket.linkedOrderId
          );
          if (linkedOrder) {
            setVehicles((prev) =>
              prev.map((v) =>
                v.id === linkedOrder.vehicleId
                  ? { ...v, status: 'DELIVERING', etaMinutes: 0 }
                  : v
              )
            );
          }
        }
        setFieldTickets((prev) =>
          prev.map((t) => (t.id === ticketId ? { ...t, status: 'RESOLVED' } : t))
        );
      }

      if (!audioMuted) {
        sounds.playSuccessTone();
      }
    },
    [audioMuted, fieldTickets, recalculateSafeRoute, runSwarmCycle]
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
      if (outcome.newLog) {
        setSwarmLogs((prev) => [outcome.newLog!, ...prev].slice(0, 60));
      }
      if (outcome.newAudit) {
        setAuditRecords((prev) => [outcome.newAudit!, ...prev].slice(0, 60));
      }
      if (outcome.deliveredOrderId) {
        setFieldTickets((prev) =>
          prev.map((t) =>
            t.linkedOrderId === outcome.deliveredOrderId
              ? { ...t, status: 'RESOLVED' }
              : t
          )
        );
      }
      if (!audioMuted) {
        sounds.playSuccessTone();
      }
    },
    [audioMuted]
  );

  // Continuous 15-Second Autonomous Watchdog Loop
  useEffect(() => {
    if (!autoSwarmActive || isOffline) return;

    const timer = setInterval(() => {
      const nextTick = watchdogSecRef.current - 1;
      if (nextTick > 0) {
        watchdogSecRef.current = nextTick;
        setWatchdogCountdownSec(nextTick);
        return;
      }

      watchdogSecRef.current = 15;
      setWatchdogCountdownSec(15);

      const snapshot = stateRef.current;
      const sweep = runAutonomousWatchdogSweep({
        vehicles: snapshot.vehicles,
        orders: snapshot.orders,
        hubs: snapshot.hubs,
        hazards: snapshot.hazards,
      });

      if (sweep.reroutedVehicleIds.length > 0) {
        setVehicles(sweep.vehicles);
        setOrders(sweep.orders);
        setSwarmLogs((l) => [...sweep.logs, ...l].slice(0, 60));
        setAuditRecords((a) => [...sweep.audits, ...a].slice(0, 60));
      }

      if (sweep.shouldTriggerDispatch && !isSwarmRunning) {
        void runSwarmCycle('ROUTINE_CYCLE');
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [autoSwarmActive, isOffline, isSwarmRunning, runSwarmCycle]);

  return (
    <EmergencyContext.Provider
      value={{
        activeView,
        setActiveView,
        audioMuted,
        toggleAudio,
        isOffline,
        toggleOfflineMode,
        offlineQueue,
        syncOfflineQueue,
        autoSwarmActive,
        toggleAutoSwarm,
        watchdogCountdownSec,
        handleVehicleArrive,
        suppliers,
        hubs,
        hazards,
        vehicles,
        orders,
        swarmLogs,
        auditRecords,
        weatherTelemetry,
        geminiStatus,
        lastAiLatencyMs,
        reasoningSource,
        persistenceMode,
        isSwarmRunning,
        isAutoMotionActive,
        setIsAutoMotionActive,
        mapStyleMode,
        setMapStyleMode,
        fieldTickets,
        activeDepartment,
        loginSupervisorDepartment,
        logoutSupervisorDepartment,
        submitUserRequest,
        performSupervisorTicketAction,
        copilotResponse,
        isCopilotLoading,
        sendCopilotDirective,
        selectedSupplierId,
        setSelectedSupplierId,
        selectedHubId,
        setSelectedHubId,
        selectedVehicleId,
        setSelectedVehicleId,
        selectedHazardId,
        setSelectedHazardId,
        runSwarmCycle,
        refreshWeather,
        recalculateSafeRoute,
        dispatchManualReliefOrder,
        toggleHazardZone,
        updateVehicleStatus,
        resetSwarmState,
      }}
    >
      {children}
    </EmergencyContext.Provider>
  );
};

export const useEmergency = (): EmergencyContextType => {
  const context = useContext(EmergencyContext);
  if (!context) {
    throw new Error('useEmergency must be used within an EmergencyProvider');
  }
  return context;
};
