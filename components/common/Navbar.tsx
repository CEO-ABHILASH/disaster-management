'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Bot,
  ClipboardList,
  Menu,
  Navigation,
  ShieldCheck,
  Truck,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useEmergency } from '@/context/EmergencyContext';
import { PulseDot } from '@/components/amicro/PulseDot';

export const Navbar: React.FC = () => {
  const pathname = usePathname();
  const {
    activeView,
    setActiveView,
    audioMuted,
    toggleAudio,
    isOffline,
    toggleOfflineMode,
    orders,
    geminiStatus,
    reasoningSource,
  } = useEmergency();

  const isGeminiLive =
    Boolean(geminiStatus?.configured) || reasoningSource === 'GEMINI_SWARM_AI';

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Full-viewport Command Center route provides its own glassmorphic HUD bar
  if (pathname === '/command-center') {
    return null;
  }

  const activeOrderCount = orders.filter((o) => o.status !== 'DELIVERED').length;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/90 glass-surface safe-pt">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 min-h-[3.75rem] py-2 flex items-center justify-between gap-3">
        <Link
          href="/"
          onClick={() => {
            setActiveView('LANDING');
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-2 text-left rounded-xl p-1 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          aria-label="RESQAI Autonomous Logistics Swarm Home"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-600 to-blue-700 flex items-center justify-center shadow-lg border border-cyan-400/40">
            <Bot className="w-4 h-4 text-white" aria-hidden="true" />
          </div>
          <div className="leading-none">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold tracking-wider text-sm sm:text-base text-white font-mono">
                RESQAI SWARM
              </span>
              <PulseDot tone="emerald" />
            </div>
            <p className="text-[9px] font-mono tracking-wider uppercase font-bold text-cyan-300 mt-0.5">
              AUTONOMOUS LOGISTICS GRID
            </p>
          </div>
        </Link>

        {/* Primary Desktop & 13"/14" Retina Horizontal Navigation */}
        <nav
          className="hidden lg:flex items-center gap-1 overflow-x-auto no-scrollbar"
          aria-label="Primary Navigation"
        >
          <Link
            href="/"
            onClick={() => setActiveView('LANDING')}
            aria-current={
              pathname === '/' && activeView === 'LANDING' ? 'page' : undefined
            }
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-bold whitespace-nowrap apple-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              pathname === '/' && activeView === 'LANDING'
                ? 'bg-slate-800 text-white border border-slate-700'
                : 'text-slate-200 hover:text-white hover:bg-slate-900'
            }`}
          >
            Overview
          </Link>

          <Link
            href="/command-center"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-mono font-bold whitespace-nowrap bg-cyan-700 hover:bg-cyan-600 text-white border border-cyan-500/60 shadow apple-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Activity className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Swarm Console</span>
            {activeOrderCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[9px] bg-slate-950/75 text-cyan-200">
                {activeOrderCount}
              </span>
            )}
          </Link>

          <Link
            href="/user-portal"
            aria-current={pathname === '/user-portal' ? 'page' : undefined}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-bold whitespace-nowrap apple-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              pathname === '/user-portal'
                ? 'bg-cyan-600 text-white border border-cyan-400'
                : 'text-slate-200 hover:text-white hover:bg-slate-900'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
            <span>User Request Portal</span>
          </Link>

          <Link
            href="/supervisor"
            aria-current={pathname === '/supervisor' ? 'page' : undefined}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-bold whitespace-nowrap apple-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              pathname === '/supervisor'
                ? 'bg-emerald-700 text-white border border-emerald-400'
                : 'text-slate-200 hover:text-white hover:bg-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
            <span>Supervisor Portal</span>
          </Link>

          <Link
            href="/"
            onClick={() => setActiveView('FLEET')}
            aria-current={pathname === '/' && activeView === 'FLEET' ? 'page' : undefined}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-bold whitespace-nowrap apple-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              pathname === '/' && activeView === 'FLEET'
                ? 'bg-blue-700 text-white border border-blue-500'
                : 'text-slate-200 hover:text-white hover:bg-slate-900'
            }`}
          >
            <Truck className="w-3.5 h-3.5 text-blue-300 shrink-0" aria-hidden="true" />
            <span>Fleet Grid</span>
          </Link>

          <Link
            href="/live-map"
            aria-current={pathname === '/live-map' ? 'page' : undefined}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold font-mono whitespace-nowrap border apple-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              pathname === '/live-map'
                ? 'bg-cyan-600 text-white border-cyan-400'
                : 'text-cyan-200 bg-cyan-950/70 border-cyan-500/40 hover:bg-cyan-900/70 hover:text-white'
            }`}
          >
            <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>3D Tactical Map</span>
          </Link>

          <Link
            href="/trust"
            aria-current={pathname === '/trust' ? 'page' : undefined}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold font-mono whitespace-nowrap apple-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              pathname === '/trust'
                ? 'bg-emerald-700 text-white border border-emerald-400'
                : 'text-emerald-200 hover:text-white hover:bg-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
            <span>Trust &amp; Guardrails</span>
          </Link>
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            role="status"
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono font-semibold ${
              isGeminiLive
                ? 'bg-cyan-950/90 border-cyan-500/50 text-cyan-200'
                : 'bg-slate-900 border-slate-700 text-slate-200'
            }`}
            aria-label={`AI Engine: ${geminiStatus?.model ?? 'gemini-3.5-flash-lite'} (${
              isGeminiLive ? 'Live' : 'Fallback'
            })`}
          >
            <PulseDot tone={isGeminiLive ? 'cyan' : 'amber'} />
            <span className="hidden xl:inline">
              {geminiStatus?.model ?? 'Gemini 3.5 Flash-Lite'}
            </span>
            <span className={isGeminiLive ? 'text-emerald-300' : 'text-amber-300'}>
              {isGeminiLive ? 'Live' : 'Fallback'}
            </span>
          </span>

          <button
            type="button"
            onClick={toggleOfflineMode}
            className="p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:text-white hover:bg-slate-800 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
            aria-label={isOffline ? 'Restore online swarm sync' : 'Simulate offline buffer'}
            aria-pressed={isOffline}
          >
            {isOffline ? (
              <WifiOff className="w-4 h-4 text-amber-300" aria-hidden="true" />
            ) : (
              <Wifi className="w-4 h-4 text-emerald-300" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleAudio}
            className="p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:text-white hover:bg-slate-800 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
            aria-label={audioMuted ? 'Unmute audio cues' : 'Mute audio cues'}
            aria-pressed={audioMuted}
          >
            {audioMuted ? (
              <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4 text-slate-200" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((o) => !o)}
            className="lg:hidden p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Horizontally Scrollable Pill Strip on Mobile & Tablet */}
      <nav
        aria-label="Quick Mobile Navigation Strip"
        className="lg:hidden border-t border-slate-800/80 px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-slate-950/90"
      >
        <Link
          href="/"
          onClick={() => setActiveView('LANDING')}
          className={`px-3 py-1 rounded-full text-[11px] font-mono font-bold whitespace-nowrap border ${
            pathname === '/' && activeView === 'LANDING'
              ? 'bg-slate-800 text-white border-slate-600'
              : 'bg-slate-900 text-slate-300 border-slate-800'
          }`}
        >
          Overview
        </Link>
        <Link
          href="/command-center"
          className="px-3 py-1 rounded-full text-[11px] font-mono font-bold whitespace-nowrap bg-cyan-700 text-white border border-cyan-500"
        >
          Swarm Console
        </Link>
        <Link
          href="/user-portal"
          className={`px-3 py-1 rounded-full text-[11px] font-mono font-bold whitespace-nowrap border ${
            pathname === '/user-portal'
              ? 'bg-cyan-600 text-white border-cyan-400'
              : 'bg-slate-900 text-cyan-200 border-slate-800'
          }`}
        >
          User Request Portal
        </Link>
        <Link
          href="/supervisor"
          className={`px-3 py-1 rounded-full text-[11px] font-mono font-bold whitespace-nowrap border ${
            pathname === '/supervisor'
              ? 'bg-emerald-700 text-white border-emerald-400'
              : 'bg-slate-900 text-emerald-200 border-slate-800'
          }`}
        >
          Supervisor Portal
        </Link>
        <Link
          href="/"
          onClick={() => setActiveView('FLEET')}
          className={`px-3 py-1 rounded-full text-[11px] font-mono font-bold whitespace-nowrap border ${
            pathname === '/' && activeView === 'FLEET'
              ? 'bg-blue-700 text-white border-blue-500'
              : 'bg-slate-900 text-slate-300 border-slate-800'
          }`}
        >
          Fleet Grid
        </Link>
        <Link
          href="/live-map"
          className={`px-3 py-1 rounded-full text-[11px] font-mono font-bold whitespace-nowrap border ${
            pathname === '/live-map'
              ? 'bg-cyan-600 text-white border-cyan-400'
              : 'bg-slate-900 text-cyan-200 border-slate-800'
          }`}
        >
          3D Tactical Map
        </Link>
        <Link
          href="/trust"
          className={`px-3 py-1 rounded-full text-[11px] font-mono font-bold whitespace-nowrap border ${
            pathname === '/trust'
              ? 'bg-emerald-700 text-white border-emerald-400'
              : 'bg-slate-900 text-emerald-200 border-slate-800'
          }`}
        >
          Trust &amp; Guardrails
        </Link>
      </nav>

      {/* Collapsible Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="lg:hidden border-t border-slate-800 bg-slate-950 px-4 py-3 space-y-1.5"
        >
          <Link
            href="/"
            onClick={() => {
              setActiveView('LANDING');
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-mono font-bold text-slate-100 hover:bg-slate-900"
          >
            <span>Overview</span>
          </Link>
          <Link
            href="/command-center"
            onClick={() => setMobileMenuOpen(false)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-mono font-bold bg-cyan-700 text-white"
          >
            <Activity className="w-4 h-4" aria-hidden="true" />
            <span>Swarm Console</span>
          </Link>
          <Link
            href="/user-portal"
            onClick={() => setMobileMenuOpen(false)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-mono font-bold text-cyan-200 hover:bg-slate-900"
          >
            <ClipboardList className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            <span>User Request Portal</span>
          </Link>
          <Link
            href="/supervisor"
            onClick={() => setMobileMenuOpen(false)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-mono font-bold text-emerald-200 hover:bg-slate-900"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-300" aria-hidden="true" />
            <span>Supervisor Portal</span>
          </Link>
          <Link
            href="/"
            onClick={() => {
              setActiveView('FLEET');
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-mono font-bold text-slate-100 hover:bg-slate-900"
          >
            <Truck className="w-4 h-4 text-blue-300" aria-hidden="true" />
            <span>Fleet Grid</span>
          </Link>
          <Link
            href="/live-map"
            onClick={() => setMobileMenuOpen(false)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-mono font-bold text-cyan-200 hover:bg-slate-900"
          >
            <Navigation className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            <span>3D Tactical Map</span>
          </Link>
          <Link
            href="/trust"
            onClick={() => setMobileMenuOpen(false)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-mono font-bold text-emerald-200 hover:bg-slate-900"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-300" aria-hidden="true" />
            <span>Trust &amp; Guardrails</span>
          </Link>
        </nav>
      )}
    </header>
  );
};
