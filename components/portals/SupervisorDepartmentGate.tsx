'use client';

import React from 'react';
import { HeartPulse, ShieldCheck, Siren, Warehouse } from 'lucide-react';
import { FieldTicket, SupervisorDepartment } from '@/types';

export interface DepartmentRoleMeta {
  id: SupervisorDepartment;
  title: string;
  subtitle: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
  cardTone: string;
}

export const DEPARTMENT_ROLES: DepartmentRoleMeta[] = [
  {
    id: 'MEDICAL',
    title: 'Medical & Cold-Chain Department',
    subtitle:
      'Oversee insulin/trauma kit dispatches, 2–8°C ambulance units, and cold-chain thermal TTL deadlines.',
    badge: 'COLD-CHAIN & EMS',
    icon: HeartPulse,
    cardTone: 'border-rose-500/40 hover:border-rose-400 bg-rose-950/20',
  },
  {
    id: 'LOGISTICS',
    title: 'Supply & Warehouse Logistics',
    subtitle:
      'Manage regional depot stock health, heavy cargo convoys, potable water/ration allocations, and replenishment tickets.',
    badge: 'DEPOTS & FLEET',
    icon: Warehouse,
    cardTone: 'border-emerald-500/40 hover:border-emerald-400 bg-emerald-950/20',
  },
  {
    id: 'POLICE',
    title: 'Police & Corridor Security',
    subtitle:
      'Control flood perimeter barricades, weather corridor vetoes, landslide advisories, and police escort patrols.',
    badge: 'ESCORT & CORRIDORS',
    icon: Siren,
    cardTone: 'border-cyan-500/40 hover:border-cyan-400 bg-cyan-950/20',
  },
  {
    id: 'HQ',
    title: 'Disaster Management HQ (All Departments)',
    subtitle:
      'Unified multi-department oversight across medical, supply logistics, hazards, and cross-unit dispatch approvals.',
    badge: 'UNIFIED COMMAND',
    icon: ShieldCheck,
    cardTone: 'border-blue-500/40 hover:border-blue-400 bg-blue-950/20',
  },
];

interface SupervisorDepartmentGateProps {
  fieldTickets: FieldTicket[];
  onSelectDepartment: (dept: SupervisorDepartment) => void;
}

/**
 * Passwordless one-tap role selection gate for the Supervisor Portal.
 */
export const SupervisorDepartmentGate: React.FC<SupervisorDepartmentGateProps> = ({
  fieldTickets,
  onSelectDepartment,
}) => {
  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <section
        aria-labelledby="supervisor-gate-heading"
        className="bg-slate-900/95 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6"
      >
        <div className="space-y-2 max-w-2xl">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950 border border-cyan-500/40 text-cyan-200 text-[11px] font-mono font-bold uppercase">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            One-Tap Passwordless Department Access
          </span>
          <h1
            id="supervisor-gate-heading"
            className="text-2xl sm:text-4xl font-black font-mono text-white"
          >
            SUPERVISOR DEPARTMENT PORTAL
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Select a responder department below to inspect incoming AI swarm recommendations, assign police escorts, approve convoys, and coordinate relief operations.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {DEPARTMENT_ROLES.map((dept) => {
            const Icon = dept.icon;
            const openCount =
              dept.id === 'HQ'
                ? fieldTickets.length
                : fieldTickets.filter((t) => t.department === dept.id).length;

            return (
              <button
                key={dept.id}
                type="button"
                onClick={() => onSelectDepartment(dept.id)}
                className={`text-left p-5 sm:p-6 rounded-2xl border transition space-y-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${dept.cardTone}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[10px] font-mono font-bold text-white">
                    <Icon className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                    <span>{dept.badge}</span>
                  </span>
                  <span className="text-[11px] font-mono font-bold text-cyan-300">
                    {openCount} Active Tickets
                  </span>
                </div>

                <h2 className="text-base sm:text-lg font-black font-mono text-white">
                  {dept.title}
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {dept.subtitle}
                </p>

                <div className="pt-1 text-xs font-mono font-bold text-cyan-300 flex items-center gap-1.5">
                  <span>One-Tap Enter Department Desk</span>
                  <span aria-hidden="true">→</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
