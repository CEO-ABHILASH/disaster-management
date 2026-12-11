'use client';

import React, { useState } from 'react';
import {
  Bot,
  Loader2,
  Play,
  RotateCcw,
  ShieldAlert,
  Square,
  Waves,
} from 'lucide-react';
import { SwarmScenarioEvent } from '@/types';
import { PulseDot } from '@/components/amicro/PulseDot';

interface SwarmDemoControllerProps {
  isRunning: boolean;
  reasoningSource: 'GEMINI_SWARM_AI' | 'DETERMINISTIC_SWARM_ENGINE';
  onTriggerScenario: (scenario: SwarmScenarioEvent) => Promise<void> | void;
  onResetGrid: () => void;
  isDemoRunning?: boolean;
  demoStageText?: string | null;
  onStartGuidedDemo?: () => void;
  onStopGuidedDemo?: () => void;
}

const SWARM_PIPELINE_STAGES = [
  { id: 1, label: 'Weather Sentinel' },
  { id: 2, label: 'Supplier Optimizer' },
  { id: 3, label: 'Safe-Route Veto' },
  { id: 4, label: 'Swarm Guardrails' },
];

export const SwarmDemoController: React.FC<SwarmDemoControllerProps> = ({
  isRunning,
  reasoningSource,
  onTriggerScenario,
  onResetGrid,
  isDemoRunning = false,
  demoStageText = null,
  onStartGuidedDemo,
  onStopGuidedDemo,
}) => {
  const [lastTriggered, setLastTriggered] = useState<string>('Ready');

  const handleRun = async (scenario: SwarmScenarioEvent, label: string) => {
    setLastTriggered(label);
    await onTriggerScenario(scenario);
  };

  return (
    <section
      aria-label="Swarm Disruption Simulator Controls"
      className="bg-slate-950/90 border border-slate-800 rounded-2xl p-3.5 shadow-2xl backdrop-blur-md w-full font-mono text-xs space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PulseDot tone={isRunning ? 'cyan' : 'emerald'} />
          <span className="font-bold text-white uppercase tracking-wider text-[11px]">
            Swarm Topology &amp; Simulator
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setLastTriggered('Grid Reset');
            onResetGrid();
          }}
          aria-label="Reset logistics swarm grid to initial state"
          className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[10px] text-slate-300">
          <span>STATE: {lastTriggered}</span>
          <span className="text-cyan-300 font-bold">
            Gemini 3.5 Flash-Lite · {reasoningSource === 'GEMINI_SWARM_AI' ? 'Live' : 'Fallback'}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1">
          {SWARM_PIPELINE_STAGES.map((stage) => (
            <div
              key={stage.id}
              title={stage.label}
              className={`px-1 py-1 rounded text-center text-[9px] font-bold border ${
                isRunning
                  ? 'bg-cyan-950 border-cyan-500/60 text-cyan-200 animate-pulse motion-reduce:animate-none'
                  : 'bg-slate-950 border-slate-800 text-emerald-300'
              }`}
            >
              A{stage.id}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <button
          type="button"
          disabled={isRunning}
          onClick={() => handleRun('FLASH_FLOOD_HIGHWAY', 'Flash Flood on Highway')}
          className="w-full py-2 px-3 rounded-xl bg-rose-900/85 hover:bg-rose-800 border border-rose-500/60 text-white font-bold text-[11px] flex items-center justify-between gap-2 transition disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
        >
          <span className="flex items-center gap-2 text-left">
            {isRunning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Waves className="w-3.5 h-3.5 text-rose-200 shrink-0" aria-hidden="true" />
            )}
            <span>Simulate Flash Flood on Highway</span>
          </span>
          <kbd className="px-1.5 py-0.5 rounded bg-black/40 text-[9px] text-rose-200">1</kbd>
        </button>

        <button
          type="button"
          disabled={isRunning}
          onClick={() =>
            handleRun('CRITICAL_MEDICAL_SHORTAGE', 'Medical Cold-Chain Emergency')
          }
          className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 border border-amber-300 text-slate-950 font-black text-[11px] flex items-center justify-between gap-2 transition disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
        >
          <span className="flex items-center gap-2 text-left">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Trigger Medical Cold-Chain Emergency</span>
          </span>
          <kbd className="px-1.5 py-0.5 rounded bg-black/15 text-[9px] text-slate-950">2</kbd>
        </button>

        <button
          type="button"
          disabled={isRunning}
          onClick={() => handleRun('ROUTINE_CYCLE', 'Full Swarm Cycle')}
          className="w-full py-2 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 border border-cyan-400 text-white font-bold text-[11px] flex items-center justify-between gap-2 transition disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {isRunning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Bot className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>Run Full Swarm Cycle</span>
          </span>
          <kbd className="px-1.5 py-0.5 rounded bg-black/30 text-[9px] text-cyan-100">3</kbd>
        </button>

        {onStartGuidedDemo && (
          <button
            type="button"
            onClick={() =>
              isDemoRunning ? onStopGuidedDemo?.() : onStartGuidedDemo()
            }
            aria-label={
              isDemoRunning ? 'Stop 20 second guided demo' : 'Run 20 second guided crisis demo'
            }
            className={`w-full py-2 px-3 rounded-xl border font-bold text-[11px] flex items-center justify-between gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
              isDemoRunning
                ? 'bg-emerald-950 border-emerald-400 text-emerald-100'
                : 'bg-slate-900 hover:bg-slate-800 border-emerald-500/50 text-emerald-200'
            }`}
          >
            <span className="flex items-center gap-2">
              {isDemoRunning ? (
                <Square className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
              )}
              <span>{isDemoRunning ? 'Stop 20s Demo' : 'Run 20s Demo'}</span>
            </span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-950 text-[9px] text-emerald-300 border border-emerald-500/40">
              AUTO-DEMO
            </span>
          </button>
        )}

        {demoStageText && (
          <div
            role="status"
            aria-live="polite"
            className="p-2 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-[10px] text-emerald-200 leading-snug"
          >
            {demoStageText}
          </div>
        )}
      </div>
    </section>
  );
};
