'use client';

import React from 'react';
import {
  SwarmAgentLog,
  SwarmAgentRole,
  SwarmScenarioEvent,
} from '@/types';
import { TelemetryDonutChart } from '@/components/amicro/TelemetryDonutChart';
import { SwarmDemoController } from '@/components/maplibre/SwarmDemoController';
import { AICopilot } from './AICopilot';
import { SwarmTopologyHUD } from './SwarmTopologyHUD';

export interface CommandCenterLeftRailProps {
  swarmLogs: SwarmAgentLog[];
  activeRoleFilter: SwarmAgentRole | null;
  isSwarmRunning: boolean;
  reasoningSource: 'GEMINI_SWARM_AI' | 'DETERMINISTIC_SWARM_ENGINE';
  onSelectRoleFilter: (role: SwarmAgentRole | null) => void;
  onTriggerScenario: (scenario: SwarmScenarioEvent) => void;
  onResetGrid: () => void;
  isDemoRunning?: boolean;
  demoStageText?: string | null;
  onStartGuidedDemo?: () => void;
  onStopGuidedDemo?: () => void;
  activeVehicles: number;
  totalVehicles: number;
  operationalDepots: number;
  totalDepots: number;
  avgSafety: number;
}

/** Left HUD column hosting the 4-agent topology, disruption simulator, telemetry donuts, and AI Commander. */
export const CommandCenterLeftRail: React.FC<CommandCenterLeftRailProps> = ({
  swarmLogs,
  activeRoleFilter,
  isSwarmRunning,
  reasoningSource,
  onSelectRoleFilter,
  onTriggerScenario,
  onResetGrid,
  isDemoRunning,
  demoStageText,
  onStartGuidedDemo,
  onStopGuidedDemo,
  activeVehicles,
  totalVehicles,
  operationalDepots,
  totalDepots,
  avgSafety,
}) => {
  return (
    <aside
      aria-label="Swarm Topology HUD and AI Commander"
      className="hidden lg:flex flex-col w-[340px] xl:w-[360px] shrink-0 h-full overflow-y-auto relative z-20 border-r border-slate-800 bg-slate-950 p-3 space-y-2.5 apple-spring"
    >
      <SwarmTopologyHUD
        logs={swarmLogs}
        activeRoleFilter={activeRoleFilter}
        isRunning={isSwarmRunning}
        onSelectRoleFilter={onSelectRoleFilter}
      />

      <SwarmDemoController
        isRunning={isSwarmRunning}
        reasoningSource={reasoningSource}
        onTriggerScenario={onTriggerScenario}
        onResetGrid={onResetGrid}
        isDemoRunning={isDemoRunning}
        demoStageText={demoStageText}
        onStartGuidedDemo={onStartGuidedDemo}
        onStopGuidedDemo={onStopGuidedDemo}
      />

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-2.5 shadow-xl">
        <TelemetryDonutChart
          metrics={[
            {
              label: 'Fleet Active',
              value: activeVehicles,
              max: totalVehicles,
              color: '#22d3ee',
              detail: `${activeVehicles}/${totalVehicles}`,
            },
            {
              label: 'Stock Clear',
              value: operationalDepots,
              max: totalDepots,
              color: '#10b981',
              detail: `${operationalDepots}/${totalDepots}`,
            },
            {
              label: 'Route Safety',
              value: avgSafety,
              max: 100,
              color: '#a855f7',
              detail: `${avgSafety}/100`,
            },
          ]}
        />
      </div>

      <AICopilot />
    </aside>
  );
};
