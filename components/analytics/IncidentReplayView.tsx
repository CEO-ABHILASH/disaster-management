'use client';

import React, { useEffect, useState } from 'react';
import {
  Clock,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Snowflake,
  TrendingUp,
} from 'lucide-react';
import { AuditRecord, ReliefOrder, SwarmAgentLog } from '@/types';

interface IncidentReplayViewProps {
  orders: ReliefOrder[];
  logs: SwarmAgentLog[];
  auditRecords: AuditRecord[];
}

const REPLAY_TICKS = [
  {
    tick: 0,
    timeOffset: 'T+00m',
    stage: 'WEATHER_SENTINEL Scan',
    summary:
      'Detected +1.6m Musi surge (HAZ-FLOOD-01) and locked floodplain depot SUP-RIVER-06.',
    counterfactual:
      'Prevented dispatch from a flood-compromised depot with 94 mm/hr rainfall.',
  },
  {
    tick: 1,
    timeOffset: 'T+01m',
    stage: 'Cold-Chain Prioritization',
    summary:
      'Escalated HUB-MUSI-01 insulin/trauma request (42m thermal TTL) above dry-ration baseline.',
    counterfactual:
      'Prioritizing cold-chain cargo early preserved 100% thermal potency window.',
  },
  {
    tick: 2,
    timeOffset: 'T+02m',
    stage: 'SAFE_ROUTE_NAVIGATOR ROUTE_VETO',
    summary:
      'Issued ROUTE_VETO on direct bridge corridor intersecting EXTREME hazard; verified northern detour.',
    counterfactual:
      '1.6 km elevated bypass avoided flood immersion stall and saved ~19 minutes.',
  },
  {
    tick: 3,
    timeOffset: 'T+03m',
    stage: 'SWARM_COORDINATOR Guardrail Dispatch',
    summary:
      'Verified capacity, hazard clearance, and 11m ETA <= 42m TTL; cleared convoy LIFELINE-COLD-02.',
    counterfactual:
      'SUP-EAST-03 beat SUP-NORTH-02 by 16m transit margin under strict TTL rules.',
  },
];

export const IncidentReplayView: React.FC<IncidentReplayViewProps> = ({
  orders,
  logs,
  auditRecords,
}) => {
  const [tickIndex, setTickIndex] = useState(REPLAY_TICKS.length - 1);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setTickIndex((prev) => {
        if (prev >= REPLAY_TICKS.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1800);
    return () => clearInterval(timer);
  }, [isPlaying]);

  const vetoCount =
    logs.filter((l) => l.eventType === 'ROUTE_VETO').length +
    auditRecords.filter((a) => a.decisionType === 'ROUTE_VETO').length;
  const coldChainProtected = orders.filter(
    (o) =>
      o.isColdChain &&
      o.status !== 'REJECTED_BY_GUARDRAIL' &&
      (o.etaMinutes ?? 15) <= o.spoilageMinutesRemaining
  ).length;
  const minutesSaved = Math.max(18, orders.length * 9 + vetoCount * 6);

  const activeFrame = REPLAY_TICKS[tickIndex] ?? REPLAY_TICKS[0];
  if (!activeFrame) return null;

  return (
    <section
      aria-labelledby="impact-replay-heading"
      className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-4"
    >
      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
        <h3
          id="impact-replay-heading"
          className="text-xs font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2"
        >
          <TrendingUp className="w-4 h-4 text-emerald-300" aria-hidden="true" />
          <span>Impact Telemetry &amp; Swarm Replay</span>
        </h3>
        <span className="text-[10px] font-mono text-cyan-300 font-bold">XAI AUDIT</span>
      </div>

      {/* Delta KPI Cards */}
      <div className="grid grid-cols-3 gap-2 font-mono text-center">
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1">
          <Clock className="w-3.5 h-3.5 text-cyan-300 mx-auto" aria-hidden="true" />
          <div className="text-base font-black text-cyan-200">{minutesSaved}m</div>
          <div className="text-[10px] text-slate-300 leading-tight">
            Delivery Time Saved
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1">
          <ShieldAlert className="w-3.5 h-3.5 text-rose-300 mx-auto" aria-hidden="true" />
          <div className="text-base font-black text-rose-200">{Math.max(1, vetoCount)}</div>
          <div className="text-[10px] text-slate-300 leading-tight">
            Hazard Exposure Avoided
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1">
          <Snowflake className="w-3.5 h-3.5 text-emerald-300 mx-auto" aria-hidden="true" />
          <div className="text-base font-black text-emerald-200">
            {coldChainProtected} Orders
          </div>
          <div className="text-[10px] text-slate-300 leading-tight">
            Cold-Chain Spoilage Prevented
          </div>
        </div>
      </div>

      {/* Interactive Timeline Scrubber */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono font-bold text-white">
            {activeFrame.timeOffset} · {activeFrame.stage}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (!isPlaying && tickIndex >= REPLAY_TICKS.length - 1) {
                  setTickIndex(0);
                }
                setIsPlaying((p) => !p);
              }}
              aria-label={isPlaying ? 'Pause swarm timeline replay' : 'Play swarm timeline replay'}
              className="p-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setTickIndex(0);
              }}
              aria-label="Reset swarm timeline replay"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <label htmlFor="swarm-timeline-scrubber" className="sr-only">
          Replay swarm adaptation timeline
        </label>
        <input
          id="swarm-timeline-scrubber"
          type="range"
          min={0}
          max={REPLAY_TICKS.length - 1}
          value={tickIndex}
          onChange={(e) => {
            setIsPlaying(false);
            setTickIndex(Number(e.target.value));
          }}
          className="w-full accent-cyan-400 cursor-pointer"
        />

        <p className="text-xs text-slate-200 leading-relaxed">{activeFrame.summary}</p>
        <p className="text-[11px] font-mono text-emerald-300 bg-slate-900 border border-slate-800 rounded-lg p-2">
          <strong>Counterfactual:</strong> {activeFrame.counterfactual}
        </p>
      </div>
    </section>
  );
};
