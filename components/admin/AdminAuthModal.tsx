'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldCheck, X } from 'lucide-react';
import { useEmergency } from '@/context/EmergencyContext';

/**
 * Auto-authenticated evaluator dialog component.
 * Operations Console is directly accessible without blocking authentication walls.
 */
export const AdminAuthModal: React.FC = () => {
  const { adminAuthModalOpen, setAdminAuthModalOpen } = useEmergency();

  if (!adminAuthModalOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="swarm-access-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
    >
      <div className="w-full max-w-md bg-slate-900 border border-cyan-500/50 rounded-2xl p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-cyan-300 font-mono text-xs font-bold uppercase">
            <ShieldCheck className="w-5 h-5 text-emerald-400" aria-hidden="true" />
            <span id="swarm-access-title">Evaluator Console Access Active</span>
          </div>
          <button
            type="button"
            onClick={() => setAdminAuthModalOpen(false)}
            aria-label="Close access dialog"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-sm text-slate-200 leading-relaxed">
          Evaluator session is auto-authenticated for immediate Operations Console access.
        </p>

        <Link
          href="/command-center"
          onClick={() => setAdminAuthModalOpen(false)}
          className="block text-center w-full py-2.5 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-mono font-bold text-xs uppercase tracking-wider focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          Launch Live Swarm Console
        </Link>
      </div>
    </div>
  );
};
