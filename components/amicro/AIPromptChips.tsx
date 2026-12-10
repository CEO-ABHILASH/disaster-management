'use client';

import React from 'react';
import { Zap } from 'lucide-react';

interface AIPromptChipsProps {
  disabled?: boolean;
  onSelectPrompt: (directive: string) => void;
}

const DEFAULT_PROMPTS = [
  'Inject flash flood on primary corridor',
  'Prioritize cold-chain medical kits for HUB-HITEC-02',
  'Explain latest ROUTE_VETO and warehouse match',
  'Run full autonomous swarm cycle',
];

export const AIPromptChips: React.FC<AIPromptChipsProps> = ({
  disabled = false,
  onSelectPrompt,
}) => {
  return (
    <div
      role="group"
      aria-label="Quick tactical commander directives"
      className="flex flex-wrap gap-1.5"
    >
      {DEFAULT_PROMPTS.map((prompt) => (
        <button
          key={prompt}
          type="button"
          disabled={disabled}
          onClick={() => onSelectPrompt(prompt)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono text-slate-200 hover:text-white transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
        >
          <Zap className="w-3 h-3 text-cyan-300 shrink-0" aria-hidden="true" />
          <span>{prompt}</span>
        </button>
      ))}
    </div>
  );
};
