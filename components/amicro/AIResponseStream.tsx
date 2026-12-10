'use client';

import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { usePrefersReducedMotion } from './MotionPrimitives';

interface AIResponseStreamProps {
  text: string;
  counterfactual?: string;
  intentLabel?: string;
  source?: 'GEMINI_SWARM_AI' | 'DETERMINISTIC_SWARM_ENGINE';
}

export const AIResponseStream: React.FC<AIResponseStreamProps> = ({
  text,
  counterfactual,
  intentLabel,
  source = 'DETERMINISTIC_SWARM_ENGINE',
}) => {
  const reduced = usePrefersReducedMotion();
  const [displayed, setDisplayed] = useState(reduced ? text : '');

  useEffect(() => {
    if (!text || reduced) {
      setDisplayed(text);
      return;
    }

    setDisplayed('');
    const words = text.split(' ');
    let idx = 0;

    const timer = setInterval(() => {
      idx += 2;
      if (idx >= words.length) {
        setDisplayed(text);
        clearInterval(timer);
      } else {
        setDisplayed(words.slice(0, idx).join(' '));
      }
    }, 28);

    return () => clearInterval(timer);
  }, [text, reduced]);

  if (!text) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-slate-950/95 border border-cyan-500/40 rounded-xl p-3 space-y-2 text-xs"
    >
      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
        <span className="text-cyan-300 font-bold flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{intentLabel || 'COMMANDER COPILOT'}</span>
        </span>
        <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200">
          {source === 'GEMINI_SWARM_AI'
            ? 'Gemini 3.5 Flash-Lite · Live'
            : 'Gemini 3.5 Flash-Lite · Fallback'}
        </span>
      </div>

      <p className="text-slate-100 leading-relaxed">{displayed}</p>

      {counterfactual && (
        <p className="text-[11px] font-mono text-emerald-300 border-t border-slate-800 pt-1.5">
          <strong>Why:</strong> {counterfactual}
        </p>
      )}
    </div>
  );
};
