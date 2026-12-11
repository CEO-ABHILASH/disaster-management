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
import { SupervisorTicketAction, usePortalActions } from '@/hooks/usePortalActions';
import { useSwarmWatchdog } from '@/hooks/useSwarmWatchdog';
import { useVehicleTelemetryLoop } from '@/hooks/useVehicleTelemetryLoop';
import { DEFAULT_WEATHER_COORDS, MAX_TELEMETRY_LOG_ITEMS } from '@/lib/constants';
import { logger } from '@/lib/logger';
import { sounds } from '@/lib/soundEffects';
import {
  clearPersistedSwarmState,
  loadPersistedSwarmState,
  savePersistedSwarmState,
} from '@/lib/storage';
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
export type { SupervisorTicketAction };

interface EmergencyContextType {
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  audioMuted: boolean;
  toggleAudio: () => void;
  isOffline: boolean;
  toggleOfflineMode: () => void;
  offlineQueue: SwarmScenarioEvent[];
  syncOfflineQueue: () => Promise<void>;
  autoSwarmActive: boolean;
  toggleAutoSwarm: () => void;
  watchdogCountdownSec: number;
  handleVehicleArrive: (vehicleId: string) => void;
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
  copilotResponse: CopilotResponse | null;
  isCopilotLoading: boolean;
  sendCopilotDirective: (directive: string) => Promise<CopilotResponse | null>;
  selectedSupplierId: string | null;
  setSelectedSupplierId: (id: string | null) => void;
  selectedHubId: string | null;
  setSelectedHubId: (id: string | null) => void;
  selectedVehicleId: string | null;
  setSelectedVehicleId: (id: string | null) => void;
  selectedHazardId: string | null;
  setSelectedHazardId: (id: string | null) => void;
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

/**
 * Global client state coordinator integrating autonomous swarm reasoning,
 * 15-second watchdog monitoring, post-mount localStorage persistence, and dual portals.
 */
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

  const hydratedRef = useRef(false);
  const routeStepRef = useRef<Record<string, number>>({});
  const stateRef = useRef({ suppliers, hubs, vehicles, hazards, orders });
  useEffect(() => {
    stateRef.current = { suppliers, hubs, vehicles, hazards, orders };
  }, [suppliers, hubs, vehicles, hazards, orders]);

  // Hydrate persisted interactive orders, tickets, and simulated hazards strictly post-mount
  useEffect(() => {
    const saved = loadPersistedSwarmState();
    if (saved.orders) setOrders(saved.orders);
    if (saved.fieldTickets) setFieldTickets(saved.fieldTickets);
    if (saved.hazards) setHazards(saved.hazards);
    if (saved.hubs) setHubs(saved.hubs);
    if (saved.vehicles) setVehicles(saved.vehicles);
    hydratedRef.current = true;
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    savePersistedSwarmState({ orders, fieldTickets, hazards, hubs, vehicles });
  }, [orders, fieldTickets, hazards, hubs, vehicles]);

  const toggleAudio = useCallback(() => {
    setAudioMuted((prev) => {
      const next = !prev;
      sounds.muted = next;
      return next;
    });
  }, []);

  const refreshWeather = useCallback(
    async (
      lat: number = DEFAULT_WEATHER_COORDS.lat,
      lng: number = DEFAULT_WEATHER_COORDS.lng
    ) => {
      try {
        const res = await fetch('/api/weather', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat, lng, hazards: stateRef.current.hazards }),
        });
        if (res.ok) setWeatherTelemetry((await res.json()) as WeatherTelemetry);
      } catch (err) {
        logger.warn('Weather telemetry refresh error', err);
      }
    },
    []
  );

  useEffect(() => {
    void refreshWeather();
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: GeminiTelemetryStatus | null) => {
        if (data) {
          setGeminiStatus(data);
          if (data.configured) setReasoningSource('GEMINI_SWARM_AI');
        }
      })
      .catch((err) => logger.warn('Health telemetry probe fallback', err));
  }, [refreshWeather]);

  useVehicleTelemetryLoop({
    isAutoMotionActive,
    setOrders,
    setVehicles,
    routeStepRef,
  });

  const applySwarmResult = useCallback(
    (result: SwarmCycleResult) => {
      setSuppliers(result.suppliers);
      setHubs(result.hubs);
      setHazards(result.hazards);
      setVehicles(result.vehicles);
      setOrders(result.orders);
      setReasoningSource(result.reasoningSource);
      setPersistenceMode(result.persistenceMode);
      setSwarmLogs((prev) => [...result.agentLogs, ...prev].slice(0, MAX_TELEMETRY_LOG_ITEMS));
      setAuditRecords((prev) => [...result.auditRecords, ...prev].slice(0, MAX_TELEMETRY_LOG_ITEMS));
      if (!audioMuted) sounds.playSuccessTone();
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
        if (!response.ok) throw new Error(`Swarm API responded with ${response.status}`);
        const result = (await response.json()) as SwarmCycleResult;
        setLastAiLatencyMs(Date.now() - startedAt);
        applySwarmResult(result);
        return result;
      } catch (err) {
        logger.error('Swarm coordination cycle failed', err);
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
        if (data.swarmResult) applySwarmResult(data.swarmResult);
        return data;
      } catch (err) {
        logger.error('Copilot directive failed', err);
        return null;
      } finally {
        setIsCopilotLoading(false);
      }
    },
    [applySwarmResult]
  );

  const toggleOfflineMode = useCallback(() => setIsOffline((prev) => !prev), []);

  const syncOfflineQueue = useCallback(async () => {
    if (isOffline || offlineQueue.length === 0) return;
    const queued = [...offlineQueue];
    setOfflineQueue([]);
    for (const evt of queued) await runSwarmCycle(evt);
  }, [isOffline, offlineQueue, runSwarmCycle]);

  const portalActions = usePortalActions({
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
  });

  const toggleHazardZone = useCallback((hazardId: string) => {
    setHazards((prev) => {
      if (prev.some((h) => h.id === hazardId)) return prev.filter((h) => h.id !== hazardId);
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
    clearPersistedSwarmState();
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

  const { watchdogCountdownSec, resetWatchdogCountdown } = useSwarmWatchdog({
    autoSwarmActive,
    isOffline,
    isSwarmRunning,
    stateRef,
    onSweepReroute: (sweep) => {
      setVehicles(sweep.vehicles);
      setOrders(sweep.orders);
      setSwarmLogs((l) => [...sweep.logs, ...l].slice(0, MAX_TELEMETRY_LOG_ITEMS));
      setAuditRecords((a) => [...sweep.audits, ...a].slice(0, MAX_TELEMETRY_LOG_ITEMS));
    },
    onTriggerDispatch: () => void runSwarmCycle('ROUTINE_CYCLE'),
  });

  const toggleAutoSwarm = useCallback(() => {
    setAutoSwarmActive((prev) => {
      const next = !prev;
      if (next) resetWatchdogCountdown();
      return next;
    });
  }, [resetWatchdogCountdown]);

  const loginSupervisorDepartment = useCallback(
    (dept: SupervisorDepartment) => setActiveDepartment(dept),
    []
  );
  const logoutSupervisorDepartment = useCallback(() => setActiveDepartment(null), []);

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
        handleVehicleArrive: portalActions.handleVehicleArrive,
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
        submitUserRequest: portalActions.submitUserRequest,
        performSupervisorTicketAction: portalActions.performSupervisorTicketAction,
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
        recalculateSafeRoute: portalActions.recalculateSafeRoute,
        dispatchManualReliefOrder: portalActions.dispatchManualReliefOrder,
        toggleHazardZone,
        updateVehicleStatus,
        resetSwarmState,
      }}
    >
      {children}
    </EmergencyContext.Provider>
  );
};

/** Returns live RESQAI EmergencyContext state and swarm coordination actions. */
export const useEmergency = (): EmergencyContextType => {
  const context = useContext(EmergencyContext);
  if (!context) {
    throw new Error('useEmergency must be used within an EmergencyProvider');
  }
  return context;
};
