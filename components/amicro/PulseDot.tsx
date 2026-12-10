'use client';

import React from 'react';

type PulseTone = 'emerald' | 'cyan' | 'amber' | 'rose';

const TONE_MAP: Record<PulseTone, { ping: string; dot: string }> = {
  emerald: { ping: 'bg-emerald-400', dot: 'bg-emerald-400' },
  cyan: { ping: 'bg-cyan-400', dot: 'bg-cyan-400' },
  amber: { ping: 'bg-amber-400', dot: 'bg-amber-400' },
  rose: { ping: 'bg-rose-500', dot: 'bg-rose-500' },
};

export const PulseDot: React.FC<{
  tone?: PulseTone;
  label?: string;
  size?: 'sm' | 'md';
}> = ({ tone = 'emerald', label, size = 'sm' }) => {
  const palette = TONE_MAP[tone];
  const dim = size === 'md' ? 'h-3 w-3' : 'h-2.5 w-2.5';

  return (
    <span className="relative inline-flex items-center justify-center" aria-label={label}>
      <span
        aria-hidden="true"
        className={`animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full ${palette.ping} opacity-75`}
      />
      <span
        aria-hidden="true"
        className={`relative inline-flex rounded-full ${dim} ${palette.dot}`}
      />
    </span>
  );
};
