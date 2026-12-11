'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { logger } from '@/lib/logger';

/** Global Next.js App Router tactical recovery boundary. */
export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error('RESQAI App Router runtime error captured', error);
  }, [error]);

  return (
    <div className="min-h-[80dvh] bg-[#070B13] text-slate-100 flex items-center justify-center p-6">
      <section
        role="alert"
        aria-labelledby="app-error-heading"
        className="max-w-lg w-full bg-slate-900 border border-rose-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-5 font-mono"
      >
        <div className="w-14 h-14 rounded-2xl bg-rose-950 border border-rose-500/50 text-rose-300 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-7 h-7" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-full bg-rose-950 border border-rose-500/40 text-rose-200 text-[10px] font-bold uppercase">
            Fault Isolation Triggered
          </span>
          <h1 id="app-error-heading" className="text-2xl font-black text-white">
            OPERATIONS RECOVERY MODE
          </h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            {error.message ||
              'A transient module interruption occurred. Deterministic swarm solvers remain unaffected.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 py-3 px-4 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Retry Operations Console</span>
          </button>

          <Link
            href="/"
            className="flex-1 py-3 px-4 bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>Return to Overview</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
