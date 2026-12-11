import React from 'react';
import Link from 'next/link';
import { Activity, ClipboardList, Home, ShieldAlert, ShieldCheck } from 'lucide-react';

/** Branded 404 Not Found recovery view with zero dead ends across active portals. */
export default function NotFoundPage() {
  return (
    <div className="min-h-[80dvh] bg-[#070B13] text-slate-100 flex items-center justify-center p-6">
      <section
        aria-labelledby="not-found-heading"
        className="max-w-xl w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-6 font-mono"
      >
        <div className="w-14 h-14 rounded-2xl bg-amber-950 border border-amber-500/40 text-amber-300 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-7 h-7" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-full bg-slate-950 border border-slate-700 text-cyan-300 text-[11px] font-bold uppercase">
            HTTP 404 · Sector Route Unassigned
          </span>
          <h1 id="not-found-heading" className="text-2xl sm:text-3xl font-black text-white">
            CORRIDOR ROUTE NOT FOUND
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            The requested URL does not match an active operations desk. Navigate directly to an active module below.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
          <Link
            href="/"
            className="py-3 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-100 flex items-center justify-center gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Home className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            <span>Overview</span>
          </Link>

          <Link
            href="/command-center"
            className="py-3 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white flex items-center justify-center gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Activity className="w-4 h-4" aria-hidden="true" />
            <span>Swarm Console</span>
          </Link>

          <Link
            href="/user-portal"
            className="py-3 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-cyan-500/40 text-cyan-200 flex items-center justify-center gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <ClipboardList className="w-4 h-4" aria-hidden="true" />
            <span>User Portal</span>
          </Link>

          <Link
            href="/supervisor"
            className="py-3 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-emerald-500/40 text-emerald-200 flex items-center justify-center gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Supervisor Portal</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
