'use client';

import React from 'react';
import Link from 'next/link';
import {
  Activity,
  CheckCircle2,
  HeartPulse,
  LogOut,
  Navigation,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Sparkles,
  Truck,
  Warehouse,
} from 'lucide-react';
import { useEmergency } from '@/context/EmergencyContext';
import { FieldTicket, SupervisorDepartment } from '@/types';

const DEPARTMENT_ROLES: Array<{
  id: SupervisorDepartment;
  title: string;
  subtitle: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
  cardTone: string;
}> = [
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

export const SupervisorPortal: React.FC = () => {
  const {
    activeDepartment,
    loginSupervisorDepartment,
    logoutSupervisorDepartment,
    fieldTickets,
    orders,
    vehicles,
    hazards,
    suppliers,
    performSupervisorTicketAction,
  } = useEmergency();

  if (!activeDepartment) {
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
                  onClick={() => loginSupervisorDepartment(dept.id)}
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
  }

  const activeRoleMeta =
    DEPARTMENT_ROLES.find((r) => r.id === activeDepartment) || DEPARTMENT_ROLES[3];

  const visibleTickets: FieldTicket[] =
    activeDepartment === 'HQ'
      ? fieldTickets
      : fieldTickets.filter((t) => t.department === activeDepartment);

  const visibleVehicles =
    activeDepartment === 'MEDICAL'
      ? vehicles.filter((v) => v.type === 'MEDICAL_COLD_CHAIN')
      : activeDepartment === 'LOGISTICS'
      ? vehicles.filter(
          (v) => v.type === 'HEAVY_TRUCK' || v.type === 'ALL_TERRAIN_VAN'
        )
      : activeDepartment === 'POLICE'
      ? vehicles.filter((v) => v.type === 'POLICE_ESCORT')
      : vehicles;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Supervisor Header + Department Quick-Switch */}
      <section
        aria-labelledby="active-dept-heading"
        className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-500/50 text-emerald-200 text-[10px] font-mono font-bold uppercase">
              {activeRoleMeta.badge} ACTIVE
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              Synced Live with Swarm Operations Console
            </span>
          </div>
          <h1
            id="active-dept-heading"
            className="text-xl sm:text-3xl font-black font-mono text-white"
          >
            {activeRoleMeta.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="supervisor-dept-switch" className="sr-only">
            Switch active supervisor department
          </label>
          <select
            id="supervisor-dept-switch"
            aria-label="Switch active supervisor department"
            value={activeDepartment}
            onChange={(e) =>
              loginSupervisorDepartment(e.target.value as SupervisorDepartment)
            }
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono font-bold text-cyan-200 focus:outline-none focus:ring-2 focus:ring-cyan-400 cursor-pointer"
          >
            {DEPARTMENT_ROLES.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.title}
              </option>
            ))}
          </select>

          <Link
            href="/command-center"
            className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-mono font-bold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Activity className="w-3.5 h-3.5" aria-hidden="true" />
            <span>View on Swarm Console</span>
          </Link>

          <button
            type="button"
            onClick={logoutSupervisorDepartment}
            className="px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white text-xs font-mono font-bold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Switch Gate</span>
          </button>
        </div>
      </section>

      {/* Department KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <span className="text-[11px] text-slate-400 uppercase block">
            Department Queue
          </span>
          <span className="text-2xl font-black text-white">
            {visibleTickets.length} Tickets
          </span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <span className="text-[11px] text-cyan-300 uppercase block">
            Assigned Fleet Units
          </span>
          <span className="text-2xl font-black text-cyan-200">
            {visibleVehicles.length} Units
          </span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <span className="text-[11px] text-rose-300 uppercase block">
            Active Weather Hazards
          </span>
          <span className="text-2xl font-black text-rose-200">
            {hazards.length} Zones
          </span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <span className="text-[11px] text-emerald-300 uppercase block">
            Operational Depots
          </span>
          <span className="text-2xl font-black text-emerald-200">
            {suppliers.filter((s) => s.status === 'OPERATIONAL').length}/{suppliers.length}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Incoming Department Ticket Queue */}
        <section
          aria-labelledby="dept-ticket-queue-heading"
          className="lg:col-span-8 space-y-4"
        >
          <h2
            id="dept-ticket-queue-heading"
            className="text-sm font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            <span>Department Ticket Queue &amp; AI Swarm Recommendations</span>
          </h2>

          {visibleTickets.length === 0 ? (
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-xs font-mono text-slate-300">
              No active tickets pending for {activeRoleMeta.title}. Switch to HQ or submit a request via the User Request Portal.
            </div>
          ) : (
            <div className="space-y-4">
              {visibleTickets.map((ticket) => {
                const linkedOrder = ticket.linkedOrderId
                  ? orders.find((o) => o.id === ticket.linkedOrderId)
                  : undefined;
                const assignedEscort = ticket.assignedEscortId
                  ? vehicles.find((v) => v.id === ticket.assignedEscortId)
                  : undefined;

                return (
                  <article
                    key={ticket.id}
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-lg"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 font-mono">
                          <span className="text-xs font-black text-white">
                            {ticket.id}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-950 border border-slate-700 text-[10px] text-cyan-200">
                            {ticket.department}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              ticket.urgency === 'CRITICAL'
                                ? 'bg-rose-950 text-rose-200 border-rose-500/50'
                                : ticket.urgency === 'HIGH'
                                ? 'bg-amber-950 text-amber-200 border-amber-500/50'
                                : 'bg-cyan-950 text-cyan-200 border-cyan-500/50'
                            }`}
                          >
                            {ticket.urgency}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-white mt-1">
                          {ticket.locationLabel}
                        </h3>
                        <p className="text-[11px] font-mono text-slate-400">
                          Reporter: {ticket.requesterName}
                          {ticket.category && ticket.quantity
                            ? ` · ${ticket.quantity} ${ticket.category}`
                            : ticket.hazardType
                            ? ` · ${ticket.hazardType}`
                            : ''}
                        </p>
                      </div>

                      <span className="px-2.5 py-1 rounded-full bg-slate-950 border border-cyan-500/40 text-cyan-200 text-[10px] font-mono font-bold">
                        {ticket.status}
                      </span>
                    </div>

                    <p className="text-xs text-slate-200 leading-relaxed">
                      {ticket.notes}
                    </p>

                    {ticket.aiRecommendation && (
                      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono space-y-1">
                        <div className="text-cyan-300 font-bold">
                          Gemini / Swarm Recommendation:
                        </div>
                        <div className="text-slate-200">{ticket.aiRecommendation}</div>
                        {ticket.counterfactual && (
                          <div className="text-emerald-300">
                            Counterfactual: {ticket.counterfactual}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-300">
                      {linkedOrder && (
                        <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800">
                          Order: <strong className="text-white">{linkedOrder.id}</strong> (Safety{' '}
                          {linkedOrder.routeSafetyScore}/100)
                        </span>
                      )}
                      {assignedEscort && (
                        <span className="px-2 py-0.5 rounded bg-cyan-950/70 border border-cyan-500/40 text-cyan-200">
                          Escort: {assignedEscort.callsign}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
                      <button
                        type="button"
                        onClick={() =>
                          void performSupervisorTicketAction(
                            ticket.id,
                            'APPROVE_DISPATCH'
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-mono font-bold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                      >
                        <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Approve &amp; Dispatch</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void performSupervisorTicketAction(
                            ticket.id,
                            'ASSIGN_ESCORT'
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-cyan-700 hover:bg-cyan-600 text-white text-[11px] font-mono font-bold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                      >
                        <Siren className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Assign Police Escort</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void performSupervisorTicketAction(
                            ticket.id,
                            'TRIGGER_REROUTE'
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 text-[11px] font-mono font-bold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Trigger Reroute</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void performSupervisorTicketAction(ticket.id, 'RESOLVE')
                        }
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-mono font-bold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Mark Resolved</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Department Live Unit & Hazard Watchlist */}
        <aside
          aria-label="Department units and corridor status"
          className="lg:col-span-4 space-y-4"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-mono font-bold uppercase text-white flex items-center gap-2">
              <Navigation className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
              <span>Department Units ({visibleVehicles.length})</span>
            </h3>

            <div className="space-y-2">
              {visibleVehicles.map((veh) => (
                <div
                  key={veh.id}
                  className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-white">{veh.callsign}</div>
                    <div className="text-[10px] text-slate-400">
                      {veh.type.replace(/_/g, ' ')}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-[10px] text-cyan-200">
                    {veh.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-mono font-bold uppercase text-white flex items-center gap-2">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
              <span>Active Corridor Hazards ({hazards.length})</span>
            </h3>

            <div className="space-y-2">
              {hazards.map((hz) => (
                <div
                  key={hz.id}
                  className="p-2.5 rounded-xl bg-slate-950 border border-rose-500/30 font-mono text-[11px] space-y-1"
                >
                  <div className="flex justify-between">
                    <span className="font-bold text-white">{hz.id}</span>
                    <span className="text-rose-300 font-bold">{hz.severity}</span>
                  </div>
                  <p className="text-[10px] text-slate-300 leading-relaxed">
                    {hz.advisory}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
