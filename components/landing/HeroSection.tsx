'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ClipboardList,
  Navigation,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useEmergency } from '@/context/EmergencyContext';
import { FadeUp } from '@/components/amicro/MotionPrimitives';
import { PulseDot } from '@/components/amicro/PulseDot';
import { RadarSweep, RadarVectorKind } from '@/components/amicro/RadarSweep';
import { GuidedSpotlightTour } from './GuidedSpotlightTour';
import { HeroKpiStrip } from './HeroKpiStrip';
import { HeroWalkthroughStrip } from './HeroWalkthroughStrip';

interface HoverPreviewState {
  vector: RadarVectorKind;
  caption: string;
}

const DEFAULT_PREVIEW: HoverPreviewState = {
  vector: null,
  caption: 'Hover or focus a module button below to inspect live vector telemetry',
};

const HERO_CTAS: Array<{
  href: string;
  label: string;
  tourStep?: string;
  vector: Exclude<RadarVectorKind, null>;
  caption: string;
  className: string;
  icon: React.ComponentType<{ className?: string }>;
  iconClass?: string;
}> = [
  {
    href: '/command-center',
    label: 'Launch Live Swarm Console',
    tourStep: '1',
    vector: 'console',
    caption: 'Real-time 4-agent swarm orchestration, ROUTE_VETO & 20s crisis demo',
    className:
      'relative overflow-hidden px-5 py-3.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-mono font-black text-sm tracking-wide shadow-xl shadow-cyan-950/60 border border-cyan-300/70 transition flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cta-shimmer-glow',
    icon: Activity,
  },
  {
    href: '/user-portal',
    label: 'User Request Portal',
    tourStep: '2',
    vector: 'portal',
    caption: 'Submit field supply requests & Gemini Vision road hazard scans',
    className:
      'px-5 py-3.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-cyan-200 font-mono font-bold text-sm border border-cyan-500/40 transition flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400',
    icon: ClipboardList,
  },
  {
    href: '/supervisor',
    label: 'Supervisor Portal',
    tourStep: '3',
    vector: 'supervisor',
    caption: 'One-tap Medical, Logistics & Police Escort dispatch queue',
    className:
      'px-5 py-3.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-emerald-200 font-mono font-bold text-sm border border-emerald-500/40 transition flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400',
    icon: ShieldCheck,
  },
  {
    href: '/live-map',
    label: 'Open 3D Tactical Map',
    vector: 'map',
    caption: 'Inspect Satellite, Street & Dark Leaflet corridors with live convoys',
    className:
      'px-5 py-3.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-100 font-mono font-bold text-sm border border-slate-700 transition flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400',
    icon: Navigation,
    iconClass: 'text-blue-300',
  },
];

/**
 * Interactive landing hero featuring hover-reactive Radar Sentinel feedback,
 * guided walkthrough cards, animated KPI counters, and a non-blocking spotlight tour.
 */
export const HeroSection: React.FC = () => {
  const { suppliers, hubs, vehicles, hazards, orders, geminiStatus } =
    useEmergency();
  const isGeminiLive = Boolean(geminiStatus?.configured);

  const [preview, setPreview] = useState<HoverPreviewState>(DEFAULT_PREVIEW);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative overflow-hidden border-b border-slate-800/80 bg-transparent py-10 sm:py-14"
    >
      <GuidedSpotlightTour
        isOpen={tourOpen}
        onClose={() => setTourOpen(false)}
        stepIndex={tourStep}
        onStepChange={setTourStep}
      />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-5 text-center lg:text-left">
            <FadeUp>
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                <div className="inline-flex flex-wrap items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900/90 border border-cyan-500/40 text-slate-100 text-xs font-mono shadow-xl">
                  <PulseDot tone={isGeminiLive ? 'emerald' : 'cyan'} />
                  <span className="font-semibold text-white">GEMINI 3.5 FLASH-LITE</span>
                  <span className="text-slate-400" aria-hidden="true">•</span>
                  <span className="text-cyan-300 font-bold">
                    {isGeminiLive ? 'GOOGLE AI STUDIO LIVE' : 'DETERMINISTIC + AI READY'}
                  </span>
                </div>

                <button
                  type="button"
                  aria-expanded={tourOpen}
                  onClick={() => {
                    setTourStep(0);
                    setTourOpen((o) => !o);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-400/50 text-cyan-200 text-xs font-mono font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer shadow-lg"
                >
                  <Sparkles className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                  <span>Interactive Guide</span>
                </button>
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

            <FadeUp delayMs={160}>
              <div
                onMouseLeave={() => setPreview(DEFAULT_PREVIEW)}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1"
              >
                {HERO_CTAS.map((cta) => {
                  const Icon = cta.icon;
                  const activatePreview = () =>
                    setPreview({ vector: cta.vector, caption: cta.caption });
                  return (
                    <Link
                      key={cta.href}
                      href={cta.href}
                      data-tour-step={cta.tourStep}
                      onMouseEnter={activatePreview}
                      onFocus={activatePreview}
                      className={cta.className}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${cta.iconClass ?? ''}`}
                        aria-hidden="true"
                      />
                      <span>{cta.label}</span>
                    </Link>
                  );
                })}
              </div>
            </FadeUp>

            <FadeUp delayMs={200}>
              <HeroWalkthroughStrip />
            </FadeUp>
          </div>

          <div className="lg:col-span-4 flex flex-col items-center justify-center">
            <FadeUp delayMs={140}>
              <div
                data-tour-step="4"
                className="bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-3xl p-5 flex flex-col items-center space-y-3 shadow-2xl w-full max-w-[320px]"
              >
                <RadarSweep
                  activeHazards={hazards.length}
                  activeConvoys={vehicles.filter((v) => v.status !== 'IDLE').length}
                  highlightedVector={preview.vector}
                />
                <div className="text-center font-mono space-y-1.5">
                  <div className="text-xs font-bold text-cyan-300 uppercase">
                    Corridor Sentinel Radar
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {hazards.length} Hazard Polygons · {orders.length} Coordinated Orders
                  </div>
                  <p
                    aria-live="polite"
                    className="min-h-[2.25rem] px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-800 text-[10px] text-cyan-200 leading-snug flex items-center justify-center"
                  >
                    {preview.caption}
                  </p>
                </div>
              </div>
            </FadeUp>
          </div>
        </div>

        <HeroKpiStrip
          suppliersCount={suppliers.length}
          hubsCount={hubs.length}
          vehiclesCount={vehicles.length}
          hazardsCount={hazards.length}
          ordersCount={orders.length}
        />
      </div>
    </section>
  );
};
