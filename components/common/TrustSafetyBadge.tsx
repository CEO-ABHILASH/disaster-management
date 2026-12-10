import React from 'react';
import {
  AlertCircle,
  Database,
  Radio,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export type TrustTag =
  | 'LIVE_DATA'
  | 'SIMULATION'
  | 'AI_ANALYSIS'
  | 'HAZARD_ALERT'
  | 'VERIFIED';

interface Props {
  type: TrustTag;
  label?: string;
  className?: string;
  showIcon?: boolean;
}

export const TrustSafetyBadge: React.FC<Props> = ({
  type,
  label,
  className = '',
  showIcon = true,
}) => {
  const configs = {
    LIVE_DATA: {
      text: label || 'LIVE TELEMETRY',
      icon: Radio,
      classes: 'bg-emerald-950 text-emerald-200 border-emerald-500/50',
      dot: 'bg-emerald-400',
    },
    SIMULATION: {
      text: label || 'SWARM SIMULATION MODE',
      icon: Database,
      classes: 'bg-amber-950 text-amber-200 border-amber-500/50',
      dot: 'bg-amber-400',
    },
    AI_ANALYSIS: {
      text: label || 'SWARM AI OPTIMIZED',
      icon: Sparkles,
      classes: 'bg-cyan-950 text-cyan-200 border-cyan-500/50',
      dot: 'bg-cyan-400',
    },
    HAZARD_ALERT: {
      text: label || 'ACTIVE WEATHER HAZARD',
      icon: AlertCircle,
      classes: 'bg-rose-950 text-rose-200 border-rose-500/50',
      dot: 'bg-rose-400',
    },
    VERIFIED: {
      text: label || 'SAFE CORRIDOR VERIFIED',
      icon: ShieldCheck,
      classes: 'bg-blue-950 text-blue-200 border-blue-500/50',
      dot: 'bg-blue-400',
    },
  };

  const current = configs[type];
  const Icon = current.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold tracking-wide border ${current.classes} ${className}`}
      role="status"
    >
      <span className={`w-1.5 h-1.5 rounded-full ${current.dot} animate-pulse`} aria-hidden="true" />
      {showIcon && <Icon className="w-3 h-3" aria-hidden="true" />}
      <span>{current.text}</span>
    </span>
  );
};
