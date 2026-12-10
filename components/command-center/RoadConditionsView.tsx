'use client';

import React from 'react';
import {
  CloudRain,
  Navigation,
  RefreshCw,
  ShieldAlert,
  Wind,
} from 'lucide-react';
import { useEmergency } from '@/context/EmergencyContext';

export const RoadConditionsView: React.FC = () => {
  const {
    hazards,
    weatherTelemetry,
    toggleHazardZone,
    refreshWeather,
    runSwarmCycle,
    isSwarmRunning,
  } = useEmergency();

  return (
    <section
      aria-labelledby="weather-corridors-heading"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3
            id="weather-corridors-heading"
            className="text-xs font-mono uppercase tracking-wider text-white font-bold"
          >
            Weather Hazards &amp; Corridor Risk ({hazards.length} Active)
          </h3>
          <p className="text-xs text-slate-300 mt-0.5">
            Live Open-Meteo telemetry merged with active flood, storm, and landslide avoidance polygons.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refreshWeather()}
          aria-label="Refresh live Open-Meteo weather telemetry"
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-200 border border-cyan-500/40 text-xs font-mono font-bold flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Sync Weather</span>
        </button>
      </div>

      {/* Live Weather Telemetry Summary */}
      {weatherTelemetry && (
        <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
          <div>
            <span className="text-[10px] text-slate-300 uppercase block">Condition</span>
            <span className="text-white font-bold">{weatherTelemetry.conditionSummary}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-300 uppercase block">Temperature</span>
            <span className="text-cyan-300 font-bold">{weatherTelemetry.temperatureC}°C</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-300 uppercase block">Wind Speed</span>
            <span className="text-amber-300 font-bold">{weatherTelemetry.windSpeedKmh} km/h</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-300 uppercase block">Precipitation</span>
            <span className="text-rose-300 font-bold">{weatherTelemetry.precipitationMm} mm</span>
          </div>
        </div>
      )}

      {/* Active Hazard Zones */}
      <div className="space-y-3">
        {hazards.map((hazard) => (
          <article
            key={hazard.id}
            className="bg-slate-900 border border-rose-800/70 rounded-2xl p-4 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-bold text-rose-300">
                  {hazard.id}
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-950 text-rose-200 border border-rose-600 font-bold">
                  {hazard.severity} {hazard.type}
                </span>
                <span className="text-[11px] font-mono text-slate-300">
                  Radius: {hazard.radiusKm} km
                </span>
              </div>

              <h4 className="text-sm font-bold text-white">
                {hazard.name || hazard.type}
              </h4>

              <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-300">
                <span className="flex items-center gap-1">
                  <Wind className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  {hazard.windSpeedKmh} km/h
                </span>
                <span className="flex items-center gap-1">
                  <CloudRain className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                  {hazard.precipitationMm} mm
                </span>
              </div>

              <div className="text-xs text-cyan-200 font-mono bg-slate-950/80 p-2.5 rounded-lg border border-slate-800 flex items-start gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-cyan-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{hazard.advisory}</span>
              </div>
            </div>

            <div className="shrink-0 flex sm:flex-col gap-2">
              <button
                type="button"
                onClick={() => toggleHazardZone(hazard.id)}
                className="px-3.5 py-2 rounded-xl text-xs font-mono font-bold bg-emerald-700 hover:bg-emerald-600 text-white transition flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear Zone</span>
              </button>
              <button
                type="button"
                disabled={isSwarmRunning}
                onClick={() => runSwarmCycle('ROUTINE_CYCLE')}
                className="px-3.5 py-2 rounded-xl text-xs font-mono font-bold bg-cyan-700 hover:bg-cyan-600 text-white transition flex items-center justify-center gap-1.5 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Recalculate Routes</span>
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
