'use client';

import React from 'react';
import Link from 'next/link';
import { Activity, LogOut, Navigation, ShieldAlert, Sparkles } from 'lucide-react';
import { useEmergency } from '@/context/EmergencyContext';
import { FieldTicket, SupervisorDepartment } from '@/types';
import {
  DEPARTMENT_ROLES,
  SupervisorDepartmentGate,
} from '@/components/portals/SupervisorDepartmentGate';
import { DepartmentTicketCard } from '@/components/portals/DepartmentTicketCard';

/**
 * Passwordless department supervisor operations workspace and live ticket approval desk.
 */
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
      <SupervisorDepartmentGate
        fieldTickets={fieldTickets}
        onSelectDepartment={loginSupervisorDepartment}
      />
    );
  }

  const activeRoleMeta =
    DEPARTMENT_ROLES.find((r) => r.id === activeDepartment) ??
    DEPARTMENT_ROLES[3]!;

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
            aria-describedby="supervisor-dept-switch-help"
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
          <span id="supervisor-dept-switch-help" className="sr-only">
            Filters queue tickets and fleet units by responder department.
          </span>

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
              {visibleTickets.map((ticket) => (
                <DepartmentTicketCard
                  key={ticket.id}
                  ticket={ticket}
                  linkedOrder={
                    ticket.linkedOrderId
                      ? orders.find((o) => o.id === ticket.linkedOrderId)
                      : undefined
                  }
                  assignedEscort={
                    ticket.assignedEscortId
                      ? vehicles.find((v) => v.id === ticket.assignedEscortId)
                      : undefined
                  }
                  onAction={(id, action) =>
                    void performSupervisorTicketAction(id, action)
                  }
                />
              ))}
            </div>
          )}
        </section>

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
