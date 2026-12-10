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

interface NavLinkItem {
  href: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  tone: 'neutral' | 'primary' | 'cyan' | 'emerald' | 'blue';
}

const NAV_LINKS: NavLinkItem[] = [
  { href: '/', label: 'Overview', tone: 'neutral' },
  { href: '/command-center', label: 'Swarm Console', icon: Activity, tone: 'primary' },
  { href: '/user-portal', label: 'User Request Portal', icon: ClipboardList, tone: 'cyan' },
  { href: '/supervisor', label: 'Supervisor Portal', icon: ShieldCheck, tone: 'emerald' },
  { href: '/fleet', label: 'Fleet Grid', icon: Truck, tone: 'blue' },
  { href: '/live-map', label: '3D Tactical Map', icon: Navigation, tone: 'cyan' },
  { href: '/trust', label: 'Trust & Guardrails', icon: ShieldCheck, tone: 'emerald' },
];

/** Global responsive header bar supporting Desktop Retina, mobile collapsible menu, and swipe strip. */
export const Navbar: React.FC = () => {
  const pathname = usePathname();
  const {
    audioMuted,
    toggleAudio,
    isOffline,
    toggleOfflineMode,
    orders,
    geminiStatus,
    reasoningSource,
  } = useEmergency();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (pathname === '/command-center') {
    return null;
  }

  const isGeminiLive =
    Boolean(geminiStatus?.configured) || reasoningSource === 'GEMINI_SWARM_AI';
  const activeOrderCount = orders.filter((o) => o.status !== 'DELIVERED').length;

  const getDesktopClass = (item: NavLinkItem, active: boolean) => {
    if (item.tone === 'primary') {
      return 'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-mono font-bold whitespace-nowrap bg-cyan-700 hover:bg-cyan-600 text-white border border-cyan-500/60 shadow apple-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';
    }
    if (active) {
      return 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-bold whitespace-nowrap bg-cyan-600 text-white border border-cyan-400 apple-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400';
    }
    return 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-bold whitespace-nowrap text-slate-200 hover:text-white hover:bg-slate-900 apple-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400';
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/90 glass-surface safe-pt">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 min-h-[3.75rem] py-2 flex items-center justify-between gap-3">
        <Link
          href="/"
          onClick={() => setMobileMenuOpen(false)}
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

        <nav
          className="hidden lg:flex items-center gap-1 overflow-x-auto no-scrollbar"
          aria-label="Primary Navigation"
        >
          {NAV_LINKS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={getDesktopClass(item, active)}
              >
                {Icon && <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                <span>{item.label}</span>
                {item.tone === 'primary' && activeOrderCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] bg-slate-950/75 text-cyan-200">
                    {activeOrderCount}
                  </span>
                )}
              </Link>
            );
          })}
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

      {/* Mobile Horizontally Scrollable Navigation Pill Strip */}
      <nav
        aria-label="Quick Mobile Navigation Strip"
        className="lg:hidden border-t border-slate-800/80 px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-slate-950/90"
      >
        {NAV_LINKS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`px-3 py-1 rounded-full text-[11px] font-mono font-bold whitespace-nowrap border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                active || item.tone === 'primary'
                  ? 'bg-cyan-700 text-white border-cyan-500'
                  : 'bg-slate-900 text-slate-200 border-slate-800'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Collapsible Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="lg:hidden border-t border-slate-800 bg-slate-950 px-4 py-3 space-y-1.5"
        >
          {NAV_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-mono font-bold text-slate-100 hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                {Icon && <Icon className="w-4 h-4 text-cyan-300" aria-hidden="true" />}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
};
