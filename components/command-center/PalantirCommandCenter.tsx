'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Bot, ChevronUp, Map as MapIcon, Radio } from 'lucide-react';
import { CITIES_DATA } from '@/data/logisticsData';
import { useEmergency } from '@/context/EmergencyContext';
import { useCrisisDemo } from '@/hooks/useCrisisDemo';
import { CityPreset, SwarmAgentRole } from '@/types';
import { AIReasoningTrace } from '@/components/amicro/AIReasoningTrace';
import { MapErrorBoundary } from '@/components/map/MapErrorBoundary';
import { MapLayerState } from '@/components/maplibre/MapLayerControl';
import { SwarmDemoController } from '@/components/maplibre/SwarmDemoController';
import { AICopilot } from './AICopilot';
import { CommandCenterHeader } from './CommandCenterHeader';
import { CommandCenterLeftRail } from './CommandCenterLeftRail';
import { CommandCenterRightDrawer, ConsoleTab } from './CommandCenterRightDrawer';
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal';
import { SupplierInventoryPanel } from './SupplierInventoryPanel';
import { SwarmTopologyHUD } from './SwarmTopologyHUD';

const LiveResponseMap = dynamic(
  () =>
    import('@/components/maplibre/LiveResponseMap').then(
      (mod) => mod.LiveResponseMap
    ),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-slate-950 flex flex-col items-center justify-center font-mono text-cyan-300 gap-3">
        <Radio className="w-8 h-8 animate-spin" aria-hidden="true" />
        <span className="text-xs uppercase tracking-widest">
          INITIALIZING FULL-VIEWPORT LEAFLET ENGINE...
        </span>
      </div>
    ),
  }
);

type MobileSheetMode = 'map' | 'agents' | 'commander';

export const PalantirCommandCenter: React.FC = () => {
  const {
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
    autoSwarmActive,
    toggleAutoSwarm,
    watchdogCountdownSec,
    handleVehicleArrive,
    mapStyleMode,
    setMapStyleMode,
    runSwarmCycle,
    refreshWeather,
    resetSwarmState,
    audioMuted,
    toggleAudio,
    selectedHubId,
    setSelectedHubId,
    selectedSupplierId,
    setSelectedSupplierId,
    selectedVehicleId,
    setSelectedVehicleId,
  } = useEmergency();

  const [selectedCity, setSelectedCity] = useState<CityPreset>(
    CITIES_DATA[0]!
  );
  const [layerOpen, setLayerOpen] = useState(false);
  const [layers, setLayers] = useState<MapLayerState>({
    suppliers: true,
    hubs: true,
    vehicles: true,
    hazardZones: true,
    safeRoutes: true,
    blockedRoutes: true,
  });

  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<ConsoleTab>('reasoning');
  const [activeRoleFilter, setActiveRoleFilter] = useState<SwarmAgentRole | null>(
    null
  );
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<MobileSheetMode>('map');

  const {
    isDemoRunning,
    demoStageText,
    demoToast,
    startGuidedDemo,
    stopGuidedDemo,
    dismissDemoToast,
  } = useCrisisDemo({
    runSwarmCycle,
    onOpenReasoningDrawer: () => {
      setRightCollapsed(false);
      setActiveTab('reasoning');
    },
    onHighlightMedicalEscort: () => {
      const medVeh = vehicles.find((v) => v.type === 'MEDICAL_COLD_CHAIN');
      if (medVeh) setSelectedVehicleId(medVeh.id);
    },
    onHighlightRerouting: () => {
      const rerouted =
        vehicles.find((v) => v.status === 'REROUTING') ||
        vehicles.find((v) => v.status === 'EN_ROUTE');
      if (rerouted) setSelectedVehicleId(rerouted.id);
    },
  });

  const selectedHub = useMemo(
    () => hubs.find((h) => h.id === selectedHubId) ?? hubs[0]!,
    [hubs, selectedHubId]
  );

  const displayedLogs = useMemo(
    () =>
      activeRoleFilter
        ? swarmLogs.filter((l) => l.agentRole === activeRoleFilter)
        : swarmLogs,
    [swarmLogs, activeRoleFilter]
  );

  const handleSelectTopologyRole = (role: SwarmAgentRole | null) => {
    setActiveRoleFilter(role);
    if (!role) return;

    setRightCollapsed(false);
    if (role === 'WEATHER_SENTINEL') {
      const riskSup = suppliers.find((s) => s.status === 'WEATHER_RISK');
      if (riskSup) setSelectedSupplierId(riskSup.id);
      setActiveTab('weather');
    } else if (role === 'SUPPLIER_OPTIMIZER') {
      const topSup = suppliers.find((s) => s.status === 'OPERATIONAL');
      if (topSup) setSelectedSupplierId(topSup.id);
      setActiveTab('inventory');
    } else if (role === 'SAFE_ROUTE_NAVIGATOR') {
      const rerouted =
        vehicles.find((v) => v.status === 'REROUTING') ||
        vehicles.find((v) => v.status === 'EN_ROUTE');
      if (rerouted) setSelectedVehicleId(rerouted.id);
      setActiveTab('reasoning');
    } else if (role === 'SWARM_COORDINATOR') {
      setActiveTab('audit');
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (event.key === 'Escape') target?.blur();
        return;
      }

      if (event.code === 'Space') {
        event.preventDefault();
        void runSwarmCycle('ROUTINE_CYCLE');
      } else if (event.key === '1') {
        void runSwarmCycle('FLASH_FLOOD_HIGHWAY');
      } else if (event.key === '2') {
        void runSwarmCycle('CRITICAL_MEDICAL_SHORTAGE');
      } else if (event.key === '3') {
        void runSwarmCycle('ROUTINE_CYCLE');
      } else if (event.key === '?') {
        setShortcutsOpen((prev) => !prev);
      } else if (event.key === 'Escape') {
        setShortcutsOpen(false);
        setLayerOpen(false);
        setMobileSheet('map');
        setLeftCollapsed(true);
        setRightCollapsed(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [runSwarmCycle]);

  const activeVehicles = vehicles.filter((v) => v.status !== 'IDLE').length;
  const operationalDepots = suppliers.filter(
    (s) => s.status === 'OPERATIONAL'
  ).length;
  const avgSafety =
    orders.length > 0
      ? Math.round(
          orders.reduce((acc, o) => acc + o.routeSafetyScore, 0) / orders.length
        )
      : 100;

  return (
    <div className="w-screen h-[100dvh] flex flex-col overflow-hidden bg-[#070B13] text-slate-100 safe-pt safe-pb">
      <CommandCenterHeader
        selectedCity={selectedCity}
        onSelectCity={setSelectedCity}
        layers={layers}
        onToggleLayer={(key) =>
          setLayers((prev) => ({ ...prev, [key]: !prev[key] }))
        }
        layerOpen={layerOpen}
        onToggleLayerOpen={() => setLayerOpen((o) => !o)}
        mapStyleMode={mapStyleMode}
        onSelectStyleMode={setMapStyleMode}
        weatherTelemetry={weatherTelemetry}
        onRefreshWeather={() => void refreshWeather()}
        geminiStatus={geminiStatus}
        reasoningSource={reasoningSource}
        lastAiLatencyMs={lastAiLatencyMs}
        autoSwarmActive={autoSwarmActive}
        onToggleAutoSwarm={toggleAutoSwarm}
        watchdogCountdownSec={watchdogCountdownSec}
        onResetDemo={() => {
          stopGuidedDemo();
          resetSwarmState();
        }}
        shortcutsOpen={shortcutsOpen}
        onToggleShortcuts={() => setShortcutsOpen((o) => !o)}
        audioMuted={audioMuted}
        onToggleAudio={toggleAudio}
        leftCollapsed={leftCollapsed}
        onToggleLeft={() => setLeftCollapsed((c) => !c)}
        rightCollapsed={rightCollapsed}
        onToggleRight={() => setRightCollapsed((c) => !c)}
      />

      <KeyboardShortcutsModal
        isOpen={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden relative">
        {!leftCollapsed && (
          <CommandCenterLeftRail
            swarmLogs={swarmLogs}
            activeRoleFilter={activeRoleFilter}
            isSwarmRunning={isSwarmRunning}
            reasoningSource={reasoningSource}
            onSelectRoleFilter={handleSelectTopologyRole}
            onTriggerScenario={(scenario) => void runSwarmCycle(scenario)}
            onResetGrid={() => {
              stopGuidedDemo();
              resetSwarmState();
            }}
            isDemoRunning={isDemoRunning}
            demoStageText={demoStageText}
            onStartGuidedDemo={startGuidedDemo}
            onStopGuidedDemo={stopGuidedDemo}
            activeVehicles={activeVehicles}
            totalVehicles={vehicles.length}
            operationalDepots={operationalDepots}
            totalDepots={suppliers.length}
            avgSafety={avgSafety}
          />
        )}

        <section
          aria-label="Tactical Map Workspace"
          className="flex-1 min-w-0 h-full relative z-0 overflow-hidden bg-slate-950"
        >
          {demoToast && (
            <div
              role="status"
              aria-live="polite"
              className="absolute top-14 left-1/2 -translate-x-1/2 z-30 max-w-md w-[90%] px-4 py-2.5 rounded-2xl bg-emerald-950/95 border border-emerald-400/70 text-emerald-100 text-xs font-mono font-bold shadow-2xl flex items-center justify-between gap-3 backdrop-blur-md"
            >
              <span>{demoToast}</span>
              <button
                type="button"
                onClick={dismissDemoToast}
                aria-label="Dismiss demo completion toast"
                className="px-2 py-0.5 rounded bg-emerald-900 hover:bg-emerald-800 text-[10px] cursor-pointer"
              >
                OK
              </button>
            </div>
          )}

          <MapErrorBoundary>
            <LiveResponseMap
              selectedCity={selectedCity}
              suppliers={suppliers}
              hubs={hubs}
              hazards={hazards}
              vehicles={vehicles}
              orders={orders}
              selectedHubId={selectedHubId}
              selectedSupplierId={selectedSupplierId}
              selectedVehicleId={selectedVehicleId}
              layers={layers}
              styleMode={mapStyleMode}
              onStyleModeChange={setMapStyleMode}
              onVehicleArrive={handleVehicleArrive}
              onClearSelection={() => {
                setSelectedHubId(null);
                setSelectedSupplierId(null);
                setSelectedVehicleId(null);
              }}
              onSelectHub={(id) => {
                setSelectedHubId(id);
                setSelectedVehicleId(null);
                setSelectedSupplierId(null);
                setRightCollapsed(false);
                setActiveTab('dispatch');
              }}
              onSelectSupplier={(id) => {
                setSelectedSupplierId(id);
                setSelectedVehicleId(null);
                setSelectedHubId(null);
                setRightCollapsed(false);
                setActiveTab('inventory');
              }}
              onSelectVehicle={(id) => {
                setSelectedVehicleId(id);
                setSelectedHubId(null);
                setSelectedSupplierId(null);
              }}
            />
          </MapErrorBoundary>
        </section>

        {!rightCollapsed && (
          <CommandCenterRightDrawer
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            displayedLogs={displayedLogs}
            allLogs={swarmLogs}
            reasoningSource={reasoningSource}
            suppliers={suppliers}
            orders={orders}
            hubs={hubs}
            vehicles={vehicles}
            auditRecords={auditRecords}
            selectedHub={selectedHub}
            persistenceMode={persistenceMode}
            onSelectSupplier={setSelectedSupplierId}
            onSelectHub={setSelectedHubId}
            onSelectVehicle={setSelectedVehicleId}
          />
        )}
      </div>

      {/* Mobile & Tablet (<1024px) Bottom Drawers */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 px-2 pb-2 safe-pb pointer-events-none">
        {mobileSheet !== 'map' && (
          <section
            aria-label={
              mobileSheet === 'agents'
                ? 'Mobile Swarm Agents Sheet'
                : 'Mobile Commander & Telemetry Sheet'
            }
            className="pointer-events-auto mb-2 max-h-[60dvh] overflow-y-auto rounded-2xl glass-surface border border-slate-700 p-3 shadow-2xl space-y-3 apple-spring"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-[11px] font-mono font-bold uppercase text-cyan-300">
                {mobileSheet === 'agents'
                  ? 'Swarm Agents & Reasoning'
                  : 'Commander & Telemetry'}
              </span>
              <button
                type="button"
                onClick={() => setMobileSheet('map')}
                className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[10px] font-mono text-slate-200 flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <ChevronUp className="w-3 h-3 rotate-180" aria-hidden="true" />
                <span>Minimize</span>
              </button>
            </div>

            {mobileSheet === 'agents' ? (
              <div className="space-y-3">
                <SwarmTopologyHUD
                  logs={swarmLogs}
                  activeRoleFilter={activeRoleFilter}
                  isRunning={isSwarmRunning}
                  onSelectRoleFilter={handleSelectTopologyRole}
                />
                <AIReasoningTrace
                  logs={displayedLogs}
                  reasoningSource={reasoningSource}
                />
                <SupplierInventoryPanel
                  suppliers={suppliers}
                  orders={orders}
                  hubs={hubs}
                  vehicles={vehicles}
                  onSelectSupplier={setSelectedSupplierId}
                  onSelectVehicle={setSelectedVehicleId}
                />
              </div>
            ) : (
              <div className="space-y-3">
                <SwarmDemoController
                  isRunning={isSwarmRunning}
                  reasoningSource={reasoningSource}
                  onTriggerScenario={(scenario) => void runSwarmCycle(scenario)}
                  onResetGrid={() => {
                    stopGuidedDemo();
                    resetSwarmState();
                  }}
                  isDemoRunning={isDemoRunning}
                  demoStageText={demoStageText}
                  onStartGuidedDemo={startGuidedDemo}
                  onStopGuidedDemo={stopGuidedDemo}
                />
                <AICopilot />
              </div>
            )}
          </section>
        )}

        <nav
          aria-label="Mobile Console Drawer Mode Switcher"
          className="pointer-events-auto grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl glass-surface border border-slate-700 shadow-2xl"
        >
          {(
            [
              ['map', 'Map View', MapIcon],
              ['agents', 'Swarm Agents', Radio],
              ['commander', 'Commander & Telemetry', Bot],
            ] as Array<[MobileSheetMode, string, React.ComponentType<{ className?: string }>]>
          ).map(([mode, label, Icon]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setMobileSheet(mode)}
              aria-pressed={mobileSheet === mode}
              className={`py-2 px-2 rounded-xl text-[10px] font-mono font-bold flex items-center justify-center gap-1 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                mobileSheet === mode
                  ? 'bg-cyan-600 text-white shadow'
                  : 'text-slate-300 hover:bg-slate-800/80'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
};
