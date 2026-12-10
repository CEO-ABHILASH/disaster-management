'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Bot,
  ChevronLeft,
  ChevronUp,
  ClipboardList,
  CloudRain,
  HelpCircle,
  Map as MapIcon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Radio,
  RefreshCw,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CITIES_DATA } from '@/data/logisticsData';
import { useEmergency } from '@/context/EmergencyContext';
import { CityPreset, SwarmAgentRole } from '@/types';
import { AIReasoningTrace } from '@/components/amicro/AIReasoningTrace';
import { AuditTerminal } from '@/components/amicro/AuditTerminal';
import { PulseDot } from '@/components/amicro/PulseDot';
import { TelemetryDonutChart } from '@/components/amicro/TelemetryDonutChart';
import { SwarmDemoController } from '@/components/maplibre/SwarmDemoController';
import { CitySelector } from '@/components/maplibre/CitySelector';
import { MapLayerControl, MapLayerState } from '@/components/maplibre/MapLayerControl';
import { AICopilot } from './AICopilot';
import { RoadConditionsView } from './RoadConditionsView';
import { SmartDispatch } from './SmartDispatch';
import { SupplierInventoryPanel } from './SupplierInventoryPanel';
import { SwarmTopologyHUD } from './SwarmTopologyHUD';
import { IncidentReplayView } from '@/components/analytics/IncidentReplayView';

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

type ConsoleTab =
  | 'reasoning'
  | 'replay'
  | 'inventory'
  | 'audit'
  | 'weather'
  | 'dispatch';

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

  const [selectedCity, setSelectedCity] = useState<CityPreset>(CITIES_DATA[0]);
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

  const selectedHub = useMemo(
    () => hubs.find((h) => h.id === selectedHubId) || hubs[0],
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
        if (event.key === 'Escape') {
          target?.blur();
        }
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

  const isGeminiLive =
    Boolean(geminiStatus?.configured) || reasoningSource === 'GEMINI_SWARM_AI';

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
      {/* Top Flow Command Header (Never overlaps left/right drawers) */}
      <header className="shrink-0 relative z-30 border-b border-slate-800 bg-slate-950/95 backdrop-blur-md px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xl">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono font-bold text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Overview</span>
          </Link>

          <Link
            href="/user-portal"
            className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono font-bold text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <ClipboardList className="w-3 h-3" aria-hidden="true" />
            <span>User Portal</span>
          </Link>

          <Link
            href="/supervisor"
            className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono font-bold text-emerald-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
            <span>Supervisor</span>
          </Link>

          <div className="flex items-center gap-2">
            <PulseDot tone="emerald" />
            <h1 className="text-xs sm:text-sm font-black font-mono tracking-wider text-white">
              RESQAI SWARM OPERATIONS CONSOLE
            </h1>
          </div>

          {weatherTelemetry && (
            <button
              type="button"
              onClick={() => void refreshWeather()}
              aria-label="Refresh Open-Meteo regional weather telemetry"
              className="hidden 2xl:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900/90 border border-slate-700 text-[11px] font-mono text-cyan-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
            >
              <CloudRain className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
              <span>
                {weatherTelemetry.temperatureC}°C · {weatherTelemetry.windSpeedKmh} km/h ·{' '}
                {weatherTelemetry.precipitationMm} mm
              </span>
              <RefreshCw className="w-3 h-3 text-slate-300" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span
            role="status"
            aria-label={`AI Engine status: ${
              isGeminiLive
                ? `${geminiStatus?.model ?? 'gemini-3.5-flash-lite'} Live`
                : 'Fallback Mode — Add GEMINI_API_KEY'
            }`}
            className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono font-bold ${
              isGeminiLive
                ? 'bg-cyan-950/90 border-cyan-500/50 text-cyan-200'
                : 'bg-slate-900 border-slate-700 text-slate-200'
            }`}
          >
            <PulseDot tone={isGeminiLive ? 'cyan' : 'amber'} />
            <span>
              {isGeminiLive
                ? `${geminiStatus?.model ?? 'Gemini 3.5 Flash-Lite'} • Live`
                : 'Fallback Mode • Add GEMINI_API_KEY'}
            </span>
            {lastAiLatencyMs !== null && (
              <span className="text-slate-300">({lastAiLatencyMs}ms)</span>
            )}
          </span>

          <CitySelector selectedCity={selectedCity} onSelectCity={setSelectedCity} />
          <MapLayerControl
            layers={layers}
            onToggleLayer={(key) =>
              setLayers((prev) => ({ ...prev, [key]: !prev[key] }))
            }
            isOpen={layerOpen}
            onToggleOpen={() => setLayerOpen((o) => !o)}
            styleMode={mapStyleMode}
            onSelectStyleMode={setMapStyleMode}
          />

          <button
            type="button"
            onClick={() => setShortcutsOpen((o) => !o)}
            aria-expanded={shortcutsOpen}
            aria-label="Toggle keyboard shortcuts legend"
            title="Keyboard shortcuts (?)"
            className="hidden sm:inline-flex p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-cyan-300" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={toggleAudio}
            aria-label={audioMuted ? 'Unmute audio cues' : 'Mute audio cues'}
            aria-pressed={audioMuted}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
          >
            {audioMuted ? (
              <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setLeftCollapsed((c) => !c)}
            aria-label={leftCollapsed ? 'Expand swarm HUD panel' : 'Collapse swarm HUD panel'}
            className="hidden lg:inline-flex p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
          >
            {leftCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setRightCollapsed((c) => !c)}
            aria-label={rightCollapsed ? 'Expand intelligence drawer' : 'Collapse intelligence drawer'}
            className="hidden lg:inline-flex p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
          >
            {rightCollapsed ? (
              <PanelRightOpen className="w-4 h-4" aria-hidden="true" />
            ) : (
              <PanelRightClose className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Keyboard Shortcuts Legend Dialog */}
      {shortcutsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="shortcuts-legend-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm bg-slate-950 border border-slate-700 rounded-2xl p-5 shadow-2xl space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h2 id="shortcuts-legend-title" className="font-bold text-white uppercase">
                Console Keyboard Shortcuts
              </h2>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                aria-label="Close shortcuts legend"
                className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <ul className="space-y-2 text-slate-200">
              <li className="flex justify-between">
                <span>Run Full Swarm Cycle</span>
                <kbd className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300">Space / 3</kbd>
              </li>
              <li className="flex justify-between">
                <span>Simulate Highway Flash Flood</span>
                <kbd className="px-2 py-0.5 rounded bg-slate-800 text-rose-300">1</kbd>
              </li>
              <li className="flex justify-between">
                <span>Trigger Cold-Chain Emergency</span>
                <kbd className="px-2 py-0.5 rounded bg-slate-800 text-amber-300">2</kbd>
              </li>
              <li className="flex justify-between">
                <span>Toggle Shortcuts Legend</span>
                <kbd className="px-2 py-0.5 rounded bg-slate-800 text-slate-100">?</kbd>
              </li>
              <li className="flex justify-between">
                <span>Collapse Drawers</span>
                <kbd className="px-2 py-0.5 rounded bg-slate-800 text-slate-100">Esc</kbd>
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Non-Overlapping 3-Column Flex Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden relative">
        {/* Left Column: Swarm Topology, Simulator, Telemetry & AI Commander */}
        {!leftCollapsed && (
          <aside
            aria-label="Swarm Topology HUD and AI Commander"
            className="hidden lg:flex flex-col w-[340px] xl:w-[360px] shrink-0 h-full overflow-y-auto relative z-20 border-r border-slate-800 bg-slate-950 p-3 space-y-2.5 apple-spring"
          >
            <SwarmTopologyHUD
              logs={swarmLogs}
              activeRoleFilter={activeRoleFilter}
              isRunning={isSwarmRunning}
              onSelectRoleFilter={handleSelectTopologyRole}
            />

            <SwarmDemoController
              isRunning={isSwarmRunning}
              reasoningSource={reasoningSource}
              onTriggerScenario={(scenario) => {
                void runSwarmCycle(scenario);
              }}
              onResetGrid={resetSwarmState}
            />

            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-2.5 shadow-xl">
              <TelemetryDonutChart
                metrics={[
                  {
                    label: 'Fleet Active',
                    value: activeVehicles,
                    max: vehicles.length,
                    color: '#22d3ee',
                    detail: `${activeVehicles}/${vehicles.length}`,
                  },
                  {
                    label: 'Stock Clear',
                    value: operationalDepots,
                    max: suppliers.length,
                    color: '#10b981',
                    detail: `${operationalDepots}/${suppliers.length}`,
                  },
                  {
                    label: 'Route Safety',
                    value: avgSafety,
                    max: 100,
                    color: '#a855f7',
                    detail: `${avgSafety}/100`,
                  },
                ]}
              />
            </div>

            <AICopilot />
          </aside>
        )}

        {/* Center Map Column: Strictly Clipped (z-0 overflow-hidden) so HTML markers never bleed onto sidebars */}
        <section
          aria-label="Tactical Map Workspace"
          className="flex-1 min-w-0 h-full relative z-0 overflow-hidden bg-slate-950"
        >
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
            onSelectHub={(id) => {
              setSelectedHubId(id);
              setSelectedVehicleId(null);
              setRightCollapsed(false);
              setActiveTab('dispatch');
            }}
            onSelectSupplier={(id) => {
              setSelectedSupplierId(id);
              setSelectedVehicleId(null);
              setRightCollapsed(false);
              setActiveTab('inventory');
            }}
            onSelectVehicle={(id) => {
              setSelectedVehicleId(id);
              setSelectedHubId(null);
            }}
          />
        </section>

        {/* Right Column: Swarm Reasoning, Replay, Inventory, Audit, Weather & Dispatch */}
        {!rightCollapsed && (
          <aside
            aria-label="Swarm Reasoning, Replay, Inventory, and Audit Drawer"
            className="hidden lg:flex flex-col w-[380px] xl:w-[410px] shrink-0 h-full overflow-hidden relative z-20 border-l border-slate-800 bg-slate-950 apple-spring"
          >
            <nav
              aria-label="Console Drawer Tabs"
              className="shrink-0 p-2 border-b border-slate-800 flex items-center gap-1 overflow-x-auto no-scrollbar bg-slate-950"
            >
              {(
                [
                  ['reasoning', 'Reasoning', 'Reasoning'],
                  ['replay', 'Replay', 'Replay & KPIs'],
                  ['inventory', 'Inventory', 'Inventory'],
                  ['audit', 'Audit', 'Audit Log'],
                  ['weather', 'Weather', 'Weather'],
                  ['dispatch', 'Dispatch', 'Dispatch'],
                ] as Array<[ConsoleTab, string, string]>
              ).map(([tabId, label, ariaTitle]) => (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setActiveTab(tabId)}
                  aria-label={ariaTitle}
                  aria-current={activeTab === tabId ? 'page' : undefined}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-bold whitespace-nowrap shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                    activeTab === tabId
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>

            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-4">
              {activeTab === 'reasoning' && (
                <AIReasoningTrace
                  logs={displayedLogs}
                  reasoningSource={reasoningSource}
                  onSelectEntity={(id) => {
                    if (suppliers.some((s) => s.id === id)) setSelectedSupplierId(id);
                    else if (hubs.some((h) => h.id === id)) setSelectedHubId(id);
                    else if (vehicles.some((v) => v.id === id)) setSelectedVehicleId(id);
                  }}
                />
              )}

              {activeTab === 'replay' && (
                <IncidentReplayView
                  orders={orders}
                  logs={swarmLogs}
                  auditRecords={auditRecords}
                />
              )}

              {activeTab === 'inventory' && (
                <SupplierInventoryPanel
                  suppliers={suppliers}
                  orders={orders}
                  hubs={hubs}
                  vehicles={vehicles}
                  onSelectSupplier={setSelectedSupplierId}
                  onSelectVehicle={setSelectedVehicleId}
                />
              )}
              {activeTab === 'audit' && <AuditTerminal records={auditRecords} />}
              {activeTab === 'weather' && <RoadConditionsView />}
              {activeTab === 'dispatch' && <SmartDispatch hub={selectedHub} />}
            </div>

            <footer className="shrink-0 px-3.5 py-2 border-t border-slate-800 bg-slate-950 flex items-center justify-between text-[10px] font-mono text-slate-300">
              <span>STORE: {persistenceMode}</span>
              <span>SPACE: SWARM · 1/2/3: SCENARIOS · ESC: MAP</span>
            </footer>
          </aside>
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
                className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[10px] font-mono text-slate-200 flex items-center gap-1"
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
                  onTriggerScenario={(scenario) => {
                    void runSwarmCycle(scenario);
                  }}
                  onResetGrid={resetSwarmState}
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
              className={`py-2 px-2 rounded-xl text-[10px] font-mono font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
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
