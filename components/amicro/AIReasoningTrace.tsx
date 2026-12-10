'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Bot,
  ChevronDown,
  ChevronUp,
  CloudLightning,
  Route,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Warehouse,
} from 'lucide-react';
import { SwarmAgentLog, SwarmAgentRole } from '@/types';
import { formatTimestamp } from '@/lib/utils';

interface AIReasoningTraceProps {
  logs: SwarmAgentLog[];
  reasoningSource?: 'GEMINI_SWARM_AI' | 'DETERMINISTIC_SWARM_ENGINE';
  onSelectEntity?: (entityId: string) => void;
}

const ROLE_STYLES: Record<
  SwarmAgentRole,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    pill: string;
  }
> = {
  WEATHER_SENTINEL: {
    label: 'Weather Sentinel',
    icon: CloudLightning,
    pill: 'bg-amber-950 text-amber-200 border-amber-500/60',
  },
  SUPPLIER_OPTIMIZER: {
    label: 'Supplier Optimizer',
    icon: Warehouse,
    pill: 'bg-emerald-950 text-emerald-200 border-emerald-500/60',
  },
  SAFE_ROUTE_NAVIGATOR: {
    label: 'Safe-Route Navigator',
    icon: Route,
    pill: 'bg-cyan-950 text-cyan-200 border-cyan-500/60',
  },
  SWARM_COORDINATOR: {
    label: 'Swarm Coordinator',
    icon: Bot,
    pill: 'bg-blue-950 text-blue-200 border-blue-500/60',
  },
};

export const AIReasoningTrace: React.FC<AIReasoningTraceProps> = ({
  logs,
  reasoningSource = 'DETERMINISTIC_SWARM_ENGINE',
  onSelectEntity,
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [roleFilter, setRoleFilter] = useState<SwarmAgentRole | 'ALL'>('ALL');

  const toggleItem = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }));
  };

  const visibleLogs =
    roleFilter === 'ALL'
      ? logs
      : logs.filter((log) => log.agentRole === roleFilter);

  return (
    <section
      aria-labelledby="ai-reasoning-trace-heading"
      className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <h3
            id="ai-reasoning-trace-heading"
            className="text-xs font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2"
          >
            <Bot className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            <span>Multi-Agent Swarm Reasoning Trace</span>
          </h3>
          <p className="text-[11px] font-mono text-slate-300 mt-0.5 flex flex-wrap items-center gap-1">
            <span>WEATHER_SENTINEL</span>
            <ArrowRight className="w-3 h-3 text-slate-400" aria-hidden="true" />
            <span>SUPPLIER_OPTIMIZER</span>
            <ArrowRight className="w-3 h-3 text-slate-400" aria-hidden="true" />
            <span>SAFE_ROUTE_NAVIGATOR</span>
            <ArrowRight className="w-3 h-3 text-slate-400" aria-hidden="true" />
            <span>SWARM_COORDINATOR</span>
          </p>
        </div>

        <span
          className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border ${
            reasoningSource === 'GEMINI_SWARM_AI'
              ? 'bg-cyan-950 text-cyan-200 border-cyan-500/50'
              : 'bg-slate-950 text-slate-200 border-slate-700'
          }`}
        >
          {reasoningSource === 'GEMINI_SWARM_AI'
            ? 'Gemini 3.5 Flash-Lite · Live'
            : 'Gemini 3.5 Flash-Lite · Fallback'}
        </span>
      </div>

      {/* Role Filter Pills */}
      <div
        role="group"
        aria-label="Filter reasoning steps by agent role"
        className="flex flex-wrap gap-1.5"
      >
        <button
          type="button"
          onClick={() => setRoleFilter('ALL')}
          aria-pressed={roleFilter === 'ALL'}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
            roleFilter === 'ALL'
              ? 'bg-cyan-600 text-white border-cyan-400'
              : 'bg-slate-950 text-slate-200 border-slate-700 hover:bg-slate-800'
          }`}
        >
          All ({logs.length})
        </button>
        {(Object.keys(ROLE_STYLES) as SwarmAgentRole[]).map((role) => (
          <button
            key={role}
            type="button"
            onClick={() => setRoleFilter(role)}
            aria-pressed={roleFilter === role}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
              roleFilter === role
                ? 'bg-cyan-600 text-white border-cyan-400'
                : 'bg-slate-950 text-slate-200 border-slate-700 hover:bg-slate-800'
            }`}
          >
            {ROLE_STYLES[role].label.split(' ')[0]}
          </button>
        ))}
      </div>

      {/* Accordion Trace List */}
      <div
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        aria-label="Live collaborative swarm reasoning steps"
        className="space-y-2 max-h-[360px] overflow-y-auto pr-1"
      >
        {visibleLogs.map((log) => {
          const style = ROLE_STYLES[log.agentRole];
          const Icon = style.icon;
          const isExpanded = expandedIds[log.id] ?? true;
          const isVeto =
            log.eventType === 'ROUTE_VETO' || log.action === 'ROUTE_VETO';
          const isColdChain = log.eventType === 'COLD_CHAIN_PRIORITY';
          const isGuardrailBlock = log.eventType === 'GUARDRAIL_BLOCK';

          return (
            <article
              key={log.id}
              className={`rounded-xl border p-3 transition ${
                isVeto
                  ? 'bg-rose-950/35 border-rose-500/60'
                  : isGuardrailBlock
                  ? 'bg-amber-950/35 border-amber-500/60'
                  : 'bg-slate-950/90 border-slate-800'
              }`}
            >
              <button
                type="button"
                onClick={() => toggleItem(log.id)}
                aria-expanded={isExpanded}
                className="w-full flex items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded cursor-pointer"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold ${style.pill}`}
                  >
                    <Icon className="w-3 h-3" aria-hidden="true" />
                    <span>{log.agentRole}</span>
                  </span>

                  {isVeto && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-mono font-black">
                      <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                      ROUTE_VETO
                    </span>
                  )}

                  {isColdChain && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-900 text-cyan-100 border border-cyan-400/50 text-[10px] font-mono font-bold">
                      <Snowflake className="w-3 h-3" aria-hidden="true" />
                      COLD-CHAIN
                    </span>
                  )}

                  {log.eventType === 'GUARDRAIL_PASS' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950 text-emerald-200 border border-emerald-500/50 text-[10px] font-mono font-bold">
                      <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                      PASS
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0 text-[10px] font-mono text-slate-300">
                  {typeof log.latencyMs === 'number' && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300">
                      {log.latencyMs}ms
                    </span>
                  )}
                  <span className="font-bold text-emerald-300">
                    {Math.round(log.confidence * 100)}%
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="mt-2.5 pt-2 border-t border-slate-800/80 space-y-2 text-xs">
                  <p className="text-slate-100 leading-relaxed">{log.reasoning}</p>

                  {log.counterfactual && (
                    <div className="bg-slate-900/90 border border-slate-700/80 rounded-lg px-2.5 py-2 text-[11px] font-mono text-cyan-200">
                      <span className="font-bold text-cyan-300">Counterfactual: </span>
                      <span>{log.counterfactual}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
                    <span>
                      Entity:{' '}
                      {onSelectEntity ? (
                        <button
                          type="button"
                          onClick={() => onSelectEntity(log.targetEntityId)}
                          className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
                        >
                          {log.targetEntityId}
                        </button>
                      ) : (
                        <span className="text-cyan-300 font-bold">{log.targetEntityId}</span>
                      )}
                    </span>
                    <time dateTime={log.timestamp}>{formatTimestamp(log.timestamp)}</time>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
};
