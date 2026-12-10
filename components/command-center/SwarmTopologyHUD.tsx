'use client';

import React from 'react';
import {
  ArrowRight,
  Bot,
  CloudLightning,
  Route,
  ShieldAlert,
  Warehouse,
} from 'lucide-react';
import { SwarmAgentLog, SwarmAgentRole } from '@/types';
import { PulseDot } from '@/components/amicro/PulseDot';

interface SwarmTopologyHUDProps {
  logs: SwarmAgentLog[];
  activeRoleFilter: SwarmAgentRole | null;
  isRunning: boolean;
  onSelectRoleFilter: (role: SwarmAgentRole | null) => void;
}

const TOPOLOGY_NODES: Array<{
  role: SwarmAgentRole;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: 'amber' | 'emerald' | 'cyan' | 'cyan';
  colorClass: string;
}> = [
  {
    role: 'WEATHER_SENTINEL',
    title: 'Weather Sentinel',
    subtitle: 'Hazards & Floods',
    icon: CloudLightning,
    tone: 'amber',
    colorClass: 'border-amber-500/50 text-amber-200 bg-amber-950/50',
  },
  {
    role: 'SUPPLIER_OPTIMIZER',
    title: 'Supplier Optimizer',
    subtitle: 'Stock & Cold-Chain',
    icon: Warehouse,
    tone: 'emerald',
    colorClass: 'border-emerald-500/50 text-emerald-200 bg-emerald-950/50',
  },
  {
    role: 'SAFE_ROUTE_NAVIGATOR',
    title: 'Safe-Route Nav',
    subtitle: 'Veto & Detours',
    icon: Route,
    tone: 'cyan',
    colorClass: 'border-cyan-500/50 text-cyan-200 bg-cyan-950/50',
  },
  {
    role: 'SWARM_COORDINATOR',
    title: 'Swarm Coordinator',
    subtitle: 'VRP & Guardrails',
    icon: Bot,
    tone: 'cyan',
    colorClass: 'border-blue-500/50 text-blue-200 bg-blue-950/50',
  },
];

export const SwarmTopologyHUD: React.FC<SwarmTopologyHUDProps> = ({
  logs,
  activeRoleFilter,
  isRunning,
  onSelectRoleFilter,
}) => {
  const vetoCount = logs.filter(
    (l) => l.eventType === 'ROUTE_VETO' || l.action === 'ROUTE_VETO'
  ).length;

  return (
    <section
      aria-labelledby="swarm-topology-heading"
      className="bg-slate-950/85 backdrop-blur-md border border-slate-800 rounded-2xl p-3 shadow-2xl space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="swarm-topology-heading"
          className="text-[11px] font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2"
        >
          <PulseDot tone={isRunning ? 'cyan' : 'emerald'} />
          <span>4-Agent Swarm Topology</span>
        </h2>

        <div className="flex items-center gap-1.5">
          {vetoCount > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-950 border border-rose-500/50 text-rose-200 text-[10px] font-mono font-bold">
              <ShieldAlert className="w-3 h-3" aria-hidden="true" />
              <span>{vetoCount} ROUTE_VETO</span>
            </span>
          )}
          {activeRoleFilter && (
            <button
              type="button"
              onClick={() => onSelectRoleFilter(null)}
              className="text-[10px] font-mono text-cyan-300 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded cursor-pointer"
            >
              Clear Filter
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {TOPOLOGY_NODES.map((node, index) => {
          const Icon = node.icon;
          const active = activeRoleFilter === node.role;
          const roleLogs = logs.filter((l) => l.agentRole === node.role);
          const latestLatency = roleLogs[0]?.latencyMs;

          return (
            <button
              key={node.role}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectRoleFilter(active ? null : node.role)}
              className={`text-left p-2.5 rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                active
                  ? 'ring-2 ring-cyan-400 bg-slate-900 border-cyan-400'
                  : 'bg-slate-900/75 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold ${node.colorClass}`}
                >
                  <Icon className="w-3 h-3" aria-hidden="true" />
                  <span>A{index + 1}</span>
                </span>
                {typeof latestLatency === 'number' && (
                  <span className="text-[9px] font-mono text-cyan-300">
                    {latestLatency}ms
                  </span>
                )}
              </div>
              <div className="text-[11px] font-mono font-bold text-white truncate">
                {node.title}
              </div>
              <div className="text-[10px] font-mono text-slate-300 truncate flex items-center gap-1">
                <span>{node.subtitle}</span>
                {index < 3 && (
                  <ArrowRight className="w-2.5 h-2.5 text-slate-400 ml-auto shrink-0" aria-hidden="true" />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
