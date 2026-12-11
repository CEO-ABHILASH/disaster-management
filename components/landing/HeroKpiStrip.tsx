'use client';

import React, { useEffect, useState } from 'react';
import { Activity, CloudRain, Route, Truck, Warehouse } from 'lucide-react';

interface HeroKpiStripProps {
  suppliersCount: number;
  hubsCount: number;
  vehiclesCount: number;
  hazardsCount: number;
  ordersCount: number;
}

/**
 * Live 5-metric telemetry strip with smooth reduced-motion-safe count-up transition.
 */
export const HeroKpiStrip: React.FC<HeroKpiStripProps> = ({
  suppliersCount,
  hubsCount,
  vehiclesCount,
  hazardsCount,
  ordersCount,
}) => {
  const [ratio, setRatio] = useState(1);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setRatio(1);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const durationMs = 520;
    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setRatio(eased);
      if (elapsed < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const fmt = (target: number) => Math.max(0, Math.round(target * ratio));

  return (
    <div className="pt-8 border-t border-slate-800/80 grid grid-cols-2 sm:grid-cols-5 gap-3 text-left font-mono">
      <div className="bg-slate-900/75 backdrop-blur-sm border border-slate-800 p-3.5 rounded-xl">
        <span className="text-[11px] text-slate-300 uppercase flex items-center gap-1.5">
          <Warehouse className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
          Suppliers
        </span>
        <span className="text-xl font-black text-emerald-300 block mt-1 tabular-nums">
          {fmt(suppliersCount)} Depots
        </span>
      </div>
      <div className="bg-slate-900/75 backdrop-blur-sm border border-slate-800 p-3.5 rounded-xl">
        <span className="text-[11px] text-slate-300 uppercase flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
          Relief Hubs
        </span>
        <span className="text-xl font-black text-rose-300 block mt-1 tabular-nums">
          {fmt(hubsCount)} Active
        </span>
      </div>
      <div className="bg-slate-900/75 backdrop-blur-sm border border-slate-800 p-3.5 rounded-xl">
        <span className="text-[11px] text-slate-300 uppercase flex items-center gap-1.5">
          <Truck className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
          Fleet Units
        </span>
        <span className="text-xl font-black text-cyan-300 block mt-1 tabular-nums">
          {fmt(vehiclesCount)} Vehicles
        </span>
      </div>
      <div className="bg-slate-900/75 backdrop-blur-sm border border-slate-800 p-3.5 rounded-xl">
        <span className="text-[11px] text-slate-300 uppercase flex items-center gap-1.5">
          <CloudRain className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
          Hazard Zones
        </span>
        <span className="text-xl font-black text-amber-300 block mt-1 tabular-nums">
          {fmt(hazardsCount)} Tracked
        </span>
      </div>
      <div className="bg-slate-900/75 backdrop-blur-sm border border-slate-800 p-3.5 rounded-xl col-span-2 sm:col-span-1">
        <span className="text-[11px] text-slate-300 uppercase flex items-center gap-1.5">
          <Route className="w-3.5 h-3.5 text-blue-300" aria-hidden="true" />
          Relief Orders
        </span>
        <span className="text-xl font-black text-blue-300 block mt-1 tabular-nums">
          {fmt(ordersCount)} Active
        </span>
      </div>
    </div>
  );
};
