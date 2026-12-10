'use client';

import React, { useState } from 'react';
import {
  Clock,
  Fuel,
  Gauge,
  Loader2,
  MapPin,
  Route,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { LogisticsVehicle, ReliefHub, ReliefOrder } from '@/types';

interface VehicleDetailPanelProps {
  vehicle: LogisticsVehicle;
  assignedOrder?: ReliefOrder;
  destinationHub?: ReliefHub;
  onClose: () => void;
  onRecalculateSafeRoute: (
    vehicleId: string,
    destination: [number, number]
  ) => Promise<void>;
}

export const VehicleDetailPanel: React.FC<VehicleDetailPanelProps> = ({
  vehicle,
  assignedOrder,
  destinationHub,
  onClose,
  onRecalculateSafeRoute,
}) => {
  const [rerouting, setRerouting] = useState(false);

  const handleReroute = async () => {
    const targetCoords: [number, number] = destinationHub
      ? [destinationHub.lng, destinationHub.lat]
      : vehicle.currentRoute[vehicle.currentRoute.length - 1] ?? [78.474, 17.361];
    setRerouting(true);
    await onRecalculateSafeRoute(vehicle.id, targetCoords);
    setRerouting(false);
  };

  return (
    <aside
      aria-label={`Vehicle telemetry for ${vehicle.callsign}`}
      className="bg-slate-950 border border-slate-700 rounded-3xl p-5 shadow-2xl max-h-[85vh] overflow-y-auto space-y-4 text-slate-100"
    >
      <div className="flex items-start justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-cyan-950 border border-cyan-500/40 flex items-center justify-center text-cyan-300">
            <Truck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-black font-mono text-white">
              {vehicle.callsign}
            </h2>
            <p className="text-xs font-mono text-slate-300">
              {vehicle.type.replace(/_/g, ' ')} · {vehicle.status}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close vehicle details"
          className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
        <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
          <span className="text-slate-300 block text-[10px] uppercase">Speed</span>
          <span className="text-white font-bold flex items-center gap-1 mt-0.5">
            <Gauge className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
            {vehicle.speedKmh ?? 0} km/h
          </span>
        </div>
        <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
          <span className="text-slate-300 block text-[10px] uppercase">ETA</span>
          <span className="text-white font-bold flex items-center gap-1 mt-0.5">
            <Clock className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
            {vehicle.etaMinutes} min
          </span>
        </div>
        <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
          <span className="text-slate-300 block text-[10px] uppercase">Safety Score</span>
          <span className="text-emerald-300 font-bold flex items-center gap-1 mt-0.5">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            {vehicle.routeSafetyScore ?? 100}/100
          </span>
        </div>
        <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
          <span className="text-slate-300 block text-[10px] uppercase">Fuel</span>
          <span className="text-amber-300 font-bold flex items-center gap-1 mt-0.5">
            <Fuel className="w-3.5 h-3.5" aria-hidden="true" />
            {vehicle.fuelPercent ?? 90}%
          </span>
        </div>
      </div>

      <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 text-xs font-mono space-y-1">
        <div className="text-slate-300 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
          <span>
            {vehicle.lat.toFixed(5)}°N, {vehicle.lng.toFixed(5)}°E
          </span>
        </div>
        {assignedOrder && (
          <div className="text-cyan-300 pt-1 border-t border-slate-800">
            Assigned: {assignedOrder.id} ({assignedOrder.status})
          </div>
        )}
      </div>

      <button
        type="button"
        disabled={rerouting}
        onClick={handleReroute}
        className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-mono font-bold text-xs uppercase flex items-center justify-center gap-2 transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
      >
        {rerouting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>Recomputing via /api/routes...</span>
          </>
        ) : (
          <>
            <Route className="w-4 h-4" aria-hidden="true" />
            <span>Recalculate Hazard-Free Route</span>
          </>
        )}
      </button>
    </aside>
  );
};
