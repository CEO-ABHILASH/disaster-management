import React from 'react';
import { Radio } from 'lucide-react';

/** Lightweight dark skeleton loader displayed during Next.js route transitions. */
export default function AppLoadingSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading RESQAI Operations Module"
      className="min-h-[80dvh] bg-[#070B13] text-slate-200 p-4 sm:p-6 max-w-7xl mx-auto space-y-5"
    >
      <div className="flex items-center gap-2.5 text-xs font-mono text-cyan-300">
        <Radio className="w-4 h-4 animate-spin" aria-hidden="true" />
        <span>Synchronizing Swarm Telemetry...</span>
      </div>

      <div className="h-28 rounded-3xl bg-slate-900/80 border border-slate-800 animate-pulse motion-reduce:animate-none" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 h-72 rounded-3xl bg-slate-900/70 border border-slate-800 animate-pulse motion-reduce:animate-none" />
        <div className="lg:col-span-8 h-72 rounded-3xl bg-slate-900/70 border border-slate-800 animate-pulse motion-reduce:animate-none" />
      </div>
    </div>
  );
}
