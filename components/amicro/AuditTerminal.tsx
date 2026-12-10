'use client';

import React from 'react';
import { ShieldCheck, Terminal } from 'lucide-react';
import { AuditRecord } from '@/types';
import { formatTimestamp } from '@/lib/utils';

interface AuditTerminalProps {
  records: AuditRecord[];
  persistenceMode?: 'FIRESTORE' | 'IN_MEMORY';
}

export const AuditTerminal: React.FC<AuditTerminalProps> = ({
  records,
  persistenceMode = 'IN_MEMORY',
}) => {
  return (
    <section
      aria-labelledby="audit-terminal-heading"
      className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-xl"
    >
      {/* macOS-style window header */}
      <div className="bg-slate-900 border-b border-slate-800 px-3.5 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
          </div>
          <h3
            id="audit-terminal-heading"
            className="text-[11px] font-mono font-bold text-slate-200 flex items-center gap-1.5 ml-1"
          >
            <Terminal className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
            <span>guardrail-audit.log</span>
          </h3>
        </div>

        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-300">
          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
          <span>{persistenceMode === 'FIRESTORE' ? 'FIRESTORE SYNC' : 'IMMUTABLE LOG'}</span>
        </span>
      </div>

      {/* Live Audit Stream */}
      <div
        role="log"
        aria-live="polite"
        aria-label="Deterministic guardrail audit records"
        className="p-3 font-mono text-[11px] space-y-1.5 max-h-48 overflow-y-auto"
      >
        {records.map((rec) => {
          const tag =
            rec.decisionType === 'ROUTE_VETO'
              ? '[ROUTE_VETO]'
              : rec.decisionType === 'DISPATCH_APPROVED'
              ? '[DISPATCH] [GUARDRAIL PASS]'
              : rec.verdict === 'PASS'
              ? '[GUARDRAIL PASS]'
              : '[GUARDRAIL BLOCK]';
          const tagColor =
            rec.decisionType === 'ROUTE_VETO'
              ? 'text-amber-300'
              : rec.verdict === 'PASS'
              ? 'text-emerald-300'
              : 'text-rose-300';

          return (
            <div key={rec.id} className="leading-snug text-slate-200">
              <span className="text-slate-400 mr-1.5">
                {formatTimestamp(rec.timestamp)}
              </span>
              <span className={`font-bold mr-1.5 ${tagColor}`}>{tag}</span>
              <span className="text-cyan-300 font-semibold mr-1.5">{rec.entityId}</span>
              <span className="text-slate-300">{rec.details}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
};
