'use client';

import React from 'react';

interface DonutMetric {
  label: string;
  value: number;
  max?: number;
  color: string;
  detail: string;
}

interface TelemetryDonutChartProps {
  metrics: DonutMetric[];
}

export const TelemetryDonutChart: React.FC<TelemetryDonutChartProps> = ({
  metrics,
}) => {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;

  return (
    <section
      aria-label="Logistics swarm telemetry KPIs"
      className="grid grid-cols-3 gap-2.5"
    >
      {metrics.map((metric) => {
        const pct = Math.max(
          0,
          Math.min(100, Math.round((metric.value / Math.max(1, metric.max ?? 100)) * 100))
        );
        const offset = circumference - (pct / 100) * circumference;

        return (
          <div
            key={metric.label}
            className="bg-slate-950/90 border border-slate-800 rounded-2xl p-3 flex flex-col items-center text-center space-y-1.5"
          >
            <div className="relative w-16 h-16 flex items-center justify-center">
              <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90" aria-hidden="true">
                <circle
                  cx="32"
                  cy="32"
                  r={radius}
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="6"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={radius}
                  fill="none"
                  stroke={metric.color}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={offset}
                  className="transition-all duration-700 motion-reduce:transition-none"
                />
              </svg>
              <span className="absolute text-xs font-mono font-black text-white">
                {pct}%
              </span>
            </div>

            <div className="text-[11px] font-mono font-bold text-slate-100 leading-tight">
              {metric.label}
            </div>
            <div className="text-[10px] font-mono text-slate-300">{metric.detail}</div>
          </div>
        );
      })}
    </section>
  );
};
