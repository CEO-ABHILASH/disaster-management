'use client';

import React from 'react';
import {
  AuditRecord,
  LogisticsVehicle,
  ReliefHub,
  ReliefOrder,
  SupplierWarehouse,
  SwarmAgentLog,
} from '@/types';
import { AIReasoningTrace } from '@/components/amicro/AIReasoningTrace';
import { AuditTerminal } from '@/components/amicro/AuditTerminal';
import { IncidentReplayView } from '@/components/analytics/IncidentReplayView';
import { RoadConditionsView } from './RoadConditionsView';
import { SmartDispatch } from './SmartDispatch';
import { SupplierInventoryPanel } from './SupplierInventoryPanel';

export type ConsoleTab =
  | 'reasoning'
  | 'replay'
  | 'inventory'
  | 'audit'
  | 'weather'
  | 'dispatch';

export interface CommandCenterRightDrawerProps {
  activeTab: ConsoleTab;
  onSelectTab: (tab: ConsoleTab) => void;
  displayedLogs: SwarmAgentLog[];
  allLogs: SwarmAgentLog[];
  reasoningSource: 'GEMINI_SWARM_AI' | 'DETERMINISTIC_SWARM_ENGINE';
  suppliers: SupplierWarehouse[];
  orders: ReliefOrder[];
  hubs: ReliefHub[];
  vehicles: LogisticsVehicle[];
  auditRecords: AuditRecord[];
  selectedHub: ReliefHub;
  persistenceMode: 'FIRESTORE' | 'IN_MEMORY';
  onSelectSupplier: (id: string) => void;
  onSelectHub: (id: string) => void;
  onSelectVehicle: (id: string) => void;
}

const DRAWER_TABS: Array<[ConsoleTab, string, string]> = [
  ['reasoning', 'Reasoning', 'Reasoning'],
  ['replay', 'Replay', 'Replay & KPIs'],
  ['inventory', 'Inventory', 'Inventory'],
  ['audit', 'Audit', 'Audit Log'],
  ['weather', 'Weather', 'Weather'],
  ['dispatch', 'Dispatch', 'Dispatch'],
];

/** Right intelligence drawer exposing accessible tab panels for swarm reasoning, replay, stock, audit, weather, and dispatch. */
export const CommandCenterRightDrawer: React.FC<CommandCenterRightDrawerProps> = ({
  activeTab,
  onSelectTab,
  displayedLogs,
  allLogs,
  reasoningSource,
  suppliers,
  orders,
  hubs,
  vehicles,
  auditRecords,
  selectedHub,
  persistenceMode,
  onSelectSupplier,
  onSelectHub,
  onSelectVehicle,
}) => {
  return (
    <aside
      aria-label="Swarm Reasoning, Replay, Inventory, and Audit Drawer"
      className="hidden lg:flex flex-col w-[380px] xl:w-[410px] shrink-0 h-full overflow-hidden relative z-20 border-l border-slate-800 bg-slate-950 apple-spring"
    >
      <div
        role="tablist"
        aria-label="Console Drawer Tabs"
        className="shrink-0 p-2 border-b border-slate-800 flex items-center gap-1 overflow-x-auto no-scrollbar bg-slate-950"
      >
        {DRAWER_TABS.map(([tabId, label, ariaTitle]) => {
          const isSelected = activeTab === tabId;
          return (
            <button
              key={tabId}
              id={`console-tab-${tabId}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls="console-drawer-tabpanel"
              aria-label={ariaTitle}
              onClick={() => onSelectTab(tabId)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-bold whitespace-nowrap shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                isSelected
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div
        id="console-drawer-tabpanel"
        role="tabpanel"
        aria-labelledby={`console-tab-${activeTab}`}
        className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-4"
      >
        {activeTab === 'reasoning' && (
          <AIReasoningTrace
            logs={displayedLogs}
            reasoningSource={reasoningSource}
            onSelectEntity={(id) => {
              if (suppliers.some((s) => s.id === id)) onSelectSupplier(id);
              else if (hubs.some((h) => h.id === id)) onSelectHub(id);
              else if (vehicles.some((v) => v.id === id)) onSelectVehicle(id);
            }}
          />
        )}

        {activeTab === 'replay' && (
          <IncidentReplayView
            orders={orders}
            logs={allLogs}
            auditRecords={auditRecords}
          />
        )}

        {activeTab === 'inventory' && (
          <SupplierInventoryPanel
            suppliers={suppliers}
            orders={orders}
            hubs={hubs}
            vehicles={vehicles}
            onSelectSupplier={onSelectSupplier}
            onSelectVehicle={onSelectVehicle}
          />
        )}
        {activeTab === 'audit' && <AuditTerminal records={auditRecords} />}
        {activeTab === 'weather' && <RoadConditionsView />}
        {activeTab === 'dispatch' && <SmartDispatch hub={selectedHub} />}
      </div>

      <footer className="shrink-0 px-3.5 py-2 border-t border-slate-800 bg-slate-950 flex items-center justify-between text-[10px] font-mono text-slate-300">
        <span>STORE: {persistenceMode}</span>
        <span>SPACE: SWARM · 1/2/3: SCENARIOS · ESC: MAP</span>
      </footer>
    </aside>
  );
};
