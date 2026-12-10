'use client';

import React from 'react';
import Link from 'next/link';
import {
  Activity,
  CloudRain,
  Navigation,
  Route,
  Truck,
  Warehouse,
} from 'lucide-react';
import { useEmergency } from '@/context/EmergencyContext';
import { FadeUp } from '@/components/amicro/MotionPrimitives';
import { PulseDot } from '@/components/amicro/PulseDot';
import { RadarSweep } from '@/components/amicro/RadarSweep';

export const LandingHero: React.FC = () => {
  const { setActiveView, suppliers, hubs, vehicles, hazards, orders, geminiStatus } =
    useEmergency();
  const isGeminiLive = Boolean(geminiStatus?.configured);

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative overflow-hidden border-b border-slate-800 bg-[#070B13] py-12 sm:py-16"
    >
      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Copy & CTAs */}
          <div className="lg:col-span-8 space-y-6 text-center lg:text-left">
            <FadeUp>
              <div className="inline-flex flex-wrap items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900 border border-cyan-500/40 text-slate-100 text-xs font-mono shadow-xl">
                <PulseDot tone={isGeminiLive ? 'emerald' : 'cyan'} />
                <span className="font-semibold text-white">GEMINI 3.5 FLASH-LITE</span>
                <span className="text-slate-400" aria-hidden="true">•</span>
                <span className="text-cyan-300 font-bold">
                  {isGeminiLive ? 'GOOGLE AI STUDIO LIVE' : 'DETERMINISTIC + AI READY'}
                </span>
              </div>
            </FadeUp>

            <FadeUp delayMs={60}>
              <h1
                id="hero-heading"
                className="text-4xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-tight"
              >
                AUTONOMOUS EMERGENCY{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-emerald-300 to-blue-400">
                  SUPPLY CHAIN SWARM
                </span>
              </h1>
            </FadeUp>

            <FadeUp delayMs={120}>
              <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto lg:mx-0 leading-relaxed">
                Deterministic VRP &amp; cold-chain spoilage solvers paired with Gemini multi-agent reasoning, hard safety guardrails, and hazard-avoiding Google Routes navigation.
              </p>
            </FadeUp>

            <FadeUp delayMs={180}>
              <div className="flex flex-col sm:flex-row items-center lg:justify-start justify-center gap-3.5 pt-2">
                <Link
                  href="/command-center"
                  className="w-full sm:w-auto px-7 py-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-mono font-black text-sm tracking-wider shadow-xl shadow-cyan-950/60 border border-cyan-400/50 transition flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <Activity className="w-4 h-4" aria-hidden="true" />
                  <span>Launch Live Swarm Console</span>
                </Link>

                <Link
                  href="/live-map"
                  className="w-full sm:w-auto px-6 py-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-cyan-200 font-mono font-bold text-sm tracking-wide border border-cyan-500/40 transition flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <Navigation className="w-4 h-4" aria-hidden="true" />
                  <span>Open 3D Tactical Map</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setActiveView('FLEET')}
                  className="w-full sm:w-auto px-6 py-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-100 font-mono font-bold text-sm tracking-wide border border-slate-700 transition flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
                >
                  <Truck className="w-4 h-4 text-blue-300" aria-hidden="true" />
                  <span>Inspect Fleet Grid</span>
                </button>
              </div>
            </FadeUp>
          </div>

          {/* Right Live Radar Sweep Telemetry */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center">
            <FadeUp delayMs={140}>
              <div className="bg-slate-900/70 border border-slate-800 rounded-3xl p-6 flex flex-col items-center space-y-3 shadow-2xl">
                <RadarSweep
                  activeHazards={hazards.length}
                  activeConvoys={vehicles.filter((v) => v.status !== 'IDLE').length}
                />
                <div className="text-center font-mono">
                  <div className="text-xs font-bold text-cyan-300 uppercase">
                    Corridor Sentinel Radar
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {hazards.length} Hazard Polygons · {orders.length} Coordinated Orders
                  </div>
                </div>
              </div>
            </FadeUp>
          </div>
        </div>

        {/* Live Telemetry Summary Strip */}
        <div className="pt-8 border-t border-slate-800/80 grid grid-cols-2 sm:grid-cols-5 gap-3 text-left font-mono">
          <div className="bg-slate-900/70 border border-slate-800 p-3.5 rounded-xl">
            <span className="text-[11px] text-slate-300 uppercase flex items-center gap-1.5">
              <Warehouse className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
              Suppliers
            </span>
            <span className="text-xl font-black text-emerald-300 block mt-1">
              {suppliers.length} Depots
            </span>
          </div>
          <div className="bg-slate-900/70 border border-slate-800 p-3.5 rounded-xl">
            <span className="text-[11px] text-slate-300 uppercase flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
              Relief Hubs
            </span>
            <span className="text-xl font-black text-rose-300 block mt-1">
              {hubs.length} Active
            </span>
          </div>
          <div className="bg-slate-900/70 border border-slate-800 p-3.5 rounded-xl">
            <span className="text-[11px] text-slate-300 uppercase flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
              Fleet Units
            </span>
            <span className="text-xl font-black text-cyan-300 block mt-1">
              {vehicles.length} Vehicles
            </span>
          </div>
          <div className="bg-slate-900/70 border border-slate-800 p-3.5 rounded-xl">
            <span className="text-[11px] text-slate-300 uppercase flex items-center gap-1.5">
              <CloudRain className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              Hazard Zones
            </span>
            <span className="text-xl font-black text-amber-300 block mt-1">
              {hazards.length} Tracked
            </span>
          </div>
          <div className="bg-slate-900/70 border border-slate-800 p-3.5 rounded-xl col-span-2 sm:col-span-1">
            <span className="text-[11px] text-slate-300 uppercase flex items-center gap-1.5">
              <Route className="w-3.5 h-3.5 text-blue-300" aria-hidden="true" />
              Relief Orders
            </span>
            <span className="text-xl font-black text-blue-300 block mt-1">
              {orders.length} Active
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
