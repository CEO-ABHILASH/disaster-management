'use client';

import React from 'react';

export type RadarVectorKind = 'console' | 'portal' | 'supervisor' | 'map' | null;

interface RadarSweepProps {
  activeHazards?: number;
  activeConvoys?: number;
  highlightedVector?: RadarVectorKind;
  className?: string;
}

export const RadarSweep: React.FC<RadarSweepProps> = ({
  activeHazards = 3,
  activeConvoys = 4,
  highlightedVector = null,
  className = '',
}) => {
  const vectorColor =
    highlightedVector === 'supervisor'
      ? '#34d399'
      : highlightedVector === 'portal'
      ? '#f59e0b'
      : highlightedVector === 'map'
      ? '#60a5fa'
      : '#22d3ee';
  return (
    <div
      className={`relative flex items-center justify-center ${className}`}
      role="img"
      aria-label={`Live corridor radar sweep monitoring ${activeHazards} weather hazards and ${activeConvoys} active supply convoys`}
    >
      <svg viewBox="0 0 220 220" className="w-44 h-44 sm:w-52 sm:h-52">
        <defs>
          <radialGradient id="radar-sweep-grad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.02" />
          </radialGradient>
        </defs>

        <circle cx="110" cy="110" r="100" fill="#070d19" stroke="#1e293b" strokeWidth="1.5" />
        <circle cx="110" cy="110" r="72" fill="none" stroke="#1e293b" strokeDasharray="4 4" />
        <circle cx="110" cy="110" r="42" fill="none" stroke="#1e293b" strokeDasharray="3 3" />
        <line x1="110" y1="10" x2="110" y2="210" stroke="#1e293b" strokeWidth="1" />
        <line x1="10" y1="110" x2="210" y2="110" stroke="#1e293b" strokeWidth="1" />

        {/* Rotating Radar Sweep Wedge */}
        <g className="radar-sweep-anim motion-reduce:animate-none">
          <path
            d="M 110 110 L 110 10 A 100 100 0 0 1 196 60 Z"
            fill="url(#radar-sweep-grad)"
          />
          <line x1="110" y1="110" x2="110" y2="10" stroke="#22d3ee" strokeWidth="1.5" />
        </g>

        {/* Hazard Blips */}
        <circle cx="152" cy="72" r="11" fill="#ef4444" fillOpacity="0.24" stroke="#ef4444" strokeWidth="1.5" />
        <circle cx="152" cy="72" r="3.5" fill="#f87171" />
        <circle cx="74" cy="144" r="9" fill="#f59e0b" fillOpacity="0.22" stroke="#f59e0b" strokeWidth="1.5" />
        <circle cx="74" cy="144" r="3" fill="#fbbf24" />

        {/* Safe Detour Route Arc & Convoy Nodes */}
        <path
          d="M 46 156 Q 108 48 176 130"
          fill="none"
          stroke={highlightedVector ? vectorColor : '#10b981'}
          strokeWidth={highlightedVector ? '3' : '2'}
          strokeDasharray={highlightedVector ? undefined : '5 4'}
        />
        <circle cx="46" cy="156" r={highlightedVector ? '5.5' : '4'} fill="#34d399" />
        <circle cx="114" cy="88" r={highlightedVector ? '6' : '4.5'} fill={vectorColor} />
        <circle cx="176" cy="130" r={highlightedVector ? '5.5' : '4'} fill="#38bdf8" />
        <circle cx="110" cy="110" r="3" fill="#22d3ee" />
      </svg>
    </div>
  );
};
