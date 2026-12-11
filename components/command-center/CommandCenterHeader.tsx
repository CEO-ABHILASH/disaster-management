'use client';

import React from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ClipboardList,
  CloudRain,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CityPreset, GeminiTelemetryStatus, MapStyleMode, WeatherTelemetry } from '@/types';
import { PulseDot } from '@/components/amicro/PulseDot';
import { CitySelector } from '@/components/maplibre/CitySelector';
import { MapLayerControl, MapLayerState } from '@/components/maplibre/MapLayerControl';

export interface CommandCenterHeaderProps {
  selectedCity: CityPreset;
  onSelectCity: (city: CityPreset) => void;
  layers: MapLayerState;
  onToggleLayer: (key: keyof MapLayerState) => void;
  layerOpen: boolean;
  onToggleLayerOpen: () => void;
  mapStyleMode: MapStyleMode;
  onSelectStyleMode: (mode: MapStyleMode) => void;
  weatherTelemetry: WeatherTelemetry | null;
  onRefreshWeather: () => void;
  geminiStatus: GeminiTelemetryStatus | null;
  reasoningSource: 'GEMINI_SWARM_AI' | 'DETERMINISTIC_SWARM_ENGINE';
  lastAiLatencyMs: number | null;
  autoSwarmActive: boolean;
  onToggleAutoSwarm: () => void;
  watchdogCountdownSec: number;
  onResetDemo: () => void;
  shortcutsOpen: boolean;
  onToggleShortcuts: () => void;
  audioMuted: boolean;
  onToggleAudio: () => void;
  leftCollapsed: boolean;
  onToggleLeft: () => void;
  rightCollapsed: boolean;
  onToggleRight: () => void;
}

/** Top navigation & live telemetry bar for the 3-column Operations Console. */
export const CommandCenterHeader: React.FC<CommandCenterHeaderProps> = ({
  selectedCity,
  onSelectCity,
  layers,
  onToggleLayer,
  layerOpen,
  onToggleLayerOpen,
  mapStyleMode,
  onSelectStyleMode,
  weatherTelemetry,
  onRefreshWeather,
  geminiStatus,
  reasoningSource,
  lastAiLatencyMs,
  autoSwarmActive,
  onToggleAutoSwarm,
  watchdogCountdownSec,
  onResetDemo,
  shortcutsOpen,
  onToggleShortcuts,
  audioMuted,
  onToggleAudio,
  leftCollapsed,
  onToggleLeft,
  rightCollapsed,
  onToggleRight,
}) => {
  const isGeminiLive =
    Boolean(geminiStatus?.configured) || reasoningSource === 'GEMINI_SWARM_AI';

  return (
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

        <button
          type="button"
          onClick={onToggleAutoSwarm}
          aria-pressed={autoSwarmActive}
          aria-label={
            autoSwarmActive
              ? `Auto-Swarm Watchdog active, next scan in ${watchdogCountdownSec} seconds. Click to pause.`
              : 'Auto-Swarm Watchdog paused. Click to activate continuous monitoring.'
          }
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
            autoSwarmActive
              ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-200'
              : 'bg-slate-900 border-slate-700 text-slate-300'
          }`}
        >
          <PulseDot tone={autoSwarmActive ? 'emerald' : 'amber'} />
          <span>
            {autoSwarmActive
              ? `AUTO-SWARM: ACTIVE (${watchdogCountdownSec}s)`
              : 'AUTO-SWARM: PAUSED'}
          </span>
        </button>

        {weatherTelemetry && (
          <button
            type="button"
            onClick={onRefreshWeather}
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

        <CitySelector selectedCity={selectedCity} onSelectCity={onSelectCity} />
        <MapLayerControl
          layers={layers}
          onToggleLayer={onToggleLayer}
          isOpen={layerOpen}
          onToggleOpen={onToggleLayerOpen}
          styleMode={mapStyleMode}
          onSelectStyleMode={onSelectStyleMode}
        />

        <button
          type="button"
          onClick={onResetDemo}
          aria-label="Reset demo state to initial Hyderabad seed data"
          title="Reset Demo"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-white text-[10px] font-mono font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
          <span className="hidden xl:inline">Reset Demo</span>
        </button>

        <button
          type="button"
          onClick={onToggleShortcuts}
          aria-expanded={shortcutsOpen}
          aria-label="Toggle keyboard shortcuts legend"
          title="Keyboard shortcuts (?)"
          className="hidden sm:inline-flex p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
        >
          <HelpCircle className="w-4 h-4 text-cyan-300" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleAudio}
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
          onClick={onToggleLeft}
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
          onClick={onToggleRight}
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
  );
};
