'use client';

import React from 'react';
import { CheckCircle2, RefreshCw, Siren, Truck } from 'lucide-react';
import { FieldTicket, LogisticsVehicle, ReliefOrder } from '@/types';

type TicketAction = 'APPROVE_DISPATCH' | 'ASSIGN_ESCORT' | 'TRIGGER_REROUTE' | 'RESOLVE';

interface DepartmentTicketCardProps {
  ticket: FieldTicket;
  linkedOrder?: ReliefOrder;
  assignedEscort?: LogisticsVehicle;
  onAction: (ticketId: string, action: TicketAction) => void;
}

/**
 * Actionable supervisor field ticket card showing Gemini counterfactual notes and controls.
 */
export const DepartmentTicketCard: React.FC<DepartmentTicketCardProps> = ({
  ticket,
  linkedOrder,
  assignedEscort,
  onAction,
}) => {
  return (
    <article className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono">
            <span className="text-xs font-black text-white">{ticket.id}</span>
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
          <h3 className="text-sm font-bold text-white mt-1">{ticket.locationLabel}</h3>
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

      <p className="text-xs text-slate-200 leading-relaxed">{ticket.notes}</p>

      {ticket.aiRecommendation && (
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono space-y-1">
          <div className="text-cyan-300 font-bold">Gemini / Swarm Recommendation:</div>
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
          onClick={() => onAction(ticket.id, 'APPROVE_DISPATCH')}
          className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-mono font-bold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
        >
          <Truck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Approve &amp; Dispatch</span>
        </button>

        <button
          type="button"
          onClick={() => onAction(ticket.id, 'ASSIGN_ESCORT')}
          className="px-3 py-1.5 rounded-xl bg-cyan-700 hover:bg-cyan-600 text-white text-[11px] font-mono font-bold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
        >
          <Siren className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Assign Police Escort</span>
        </button>

        <button
          type="button"
          onClick={() => onAction(ticket.id, 'TRIGGER_REROUTE')}
          className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 text-[11px] font-mono font-bold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Trigger Reroute</span>
        </button>

        <button
          type="button"
          onClick={() => onAction(ticket.id, 'RESOLVE')}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-mono font-bold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
          <span>Mark Resolved</span>
        </button>
      </div>
    </article>
  );
};
