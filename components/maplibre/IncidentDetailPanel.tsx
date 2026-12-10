'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  MapPin,
  ShieldCheck,
  Truck,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import { matchBestSupplier } from '@/lib/tools/allocation';
import {
  computeRouteSafetyScore,
  computeSafeDetourWaypoints,
} from '@/lib/tools/hazards';
import {
  LogisticsVehicle,
  ReliefHub,
  SupplierWarehouse,
  SUPPLY_CATEGORIES,
  SupplyCategory,
  WeatherHazardZone,
} from '@/types';

interface IncidentDetailPanelProps {
  hub: ReliefHub;
  suppliers: SupplierWarehouse[];
  vehicles: LogisticsVehicle[];
  hazards: WeatherHazardZone[];
  onClose: () => void;
  onDispatchOrder: (params: {
    supplierId: string;
    hubId: string;
    vehicleId: string;
    category: SupplyCategory;
    quantity: number;
  }) => Promise<boolean>;
}

export const IncidentDetailPanel: React.FC<IncidentDetailPanelProps> = ({
  hub,
  suppliers,
  vehicles,
  hazards,
  onClose,
  onDispatchOrder,
}) => {
  const [category, setCategory] = useState<SupplyCategory>('MEDICAL_KITS');
  const [dispatching, setDispatching] = useState(false);
  const [dispatched, setDispatched] = useState(false);

  const requestedQty = Math.max(100, hub.requiredSupplies[category] || 200);
  const match = useMemo(
    () =>
      matchBestSupplier(hub, category, requestedQty, suppliers, hazards, {
        isColdChain: category === 'MEDICAL_KITS',
        spoilageMinutesRemaining: category === 'MEDICAL_KITS' ? 45 : 240,
      }),
    [hub, category, requestedQty, suppliers, hazards]
  );

  const candidateVehicle =
    vehicles.find((v) => v.status === 'IDLE') || vehicles[0];

  const safetyScore = useMemo(() => {
    if (!match.supplier) return 90;
    const path = computeSafeDetourWaypoints(
      [match.supplier.lng, match.supplier.lat],
      [hub.lng, hub.lat],
      hazards
    );
    return computeRouteSafetyScore(path, hazards);
  }, [match.supplier, hub, hazards]);

  const handleDispatch = async () => {
    if (!match.supplier || !candidateVehicle) return;
    setDispatching(true);
    const ok = await onDispatchOrder({
      supplierId: match.supplier.id,
      hubId: hub.id,
      vehicleId: candidateVehicle.id,
      category,
      quantity: Math.min(requestedQty, match.allocatedQuantity),
    });
    setDispatching(false);
    if (ok) {
      setDispatched(true);
      setTimeout(() => setDispatched(false), 2500);
    }
  };

  return (
    <aside
      aria-label={`Relief hub details for ${hub.name}`}
      className="bg-slate-950 border border-slate-700 rounded-3xl p-5 shadow-2xl max-h-[85vh] overflow-y-auto space-y-4 text-slate-100"
    >
      <div className="flex items-start justify-between border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-mono font-bold text-cyan-300">
              {hub.id}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                hub.urgency === 'CRITICAL'
                  ? 'bg-rose-950 text-rose-200 border-rose-500'
                  : 'bg-amber-950 text-amber-200 border-amber-500'
              }`}
            >
              {hub.urgency}
            </span>
          </div>
          <h2 className="text-base font-black text-white">{hub.name}</h2>
          <p className="text-xs font-mono text-slate-300 flex items-center gap-1 mt-1">
            <MapPin className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
            <span>
              {hub.lat.toFixed(4)}°N, {hub.lng.toFixed(4)}°E
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close relief hub details"
          className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex items-center justify-between text-xs font-mono">
        <span className="text-slate-300 flex items-center gap-1.5">
          <Users className="w-4 h-4 text-amber-300" aria-hidden="true" />
          Population Affected
        </span>
        <span className="font-black text-white">
          {hub.populationAffected.toLocaleString()}
        </span>
      </div>

      <div className="space-y-1.5">
        <span className="text-[11px] font-mono font-bold uppercase text-slate-300 block">
          Supply Deficits
        </span>
        <div className="grid grid-cols-2 gap-2 font-mono text-xs">
          {SUPPLY_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`p-2 rounded-xl border text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                category === cat
                  ? 'bg-cyan-950 border-cyan-400 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-700'
              }`}
            >
              <span className="block text-[10px] text-slate-300">{cat}</span>
              <span className="font-bold">
                {hub.requiredSupplies[cat].toLocaleString()}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-2 text-xs">
        <div className="flex items-center justify-between font-mono">
          <span className="text-emerald-300 font-bold flex items-center gap-1.5">
            <Warehouse className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{match.supplier?.id ?? 'No safe supplier'}</span>
          </span>
          <span className="text-cyan-300 font-bold flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Safety {safetyScore}/100
          </span>
        </div>
        <p className="text-slate-200 leading-relaxed">{match.reasoning}</p>
      </div>

      <button
        type="button"
        disabled={dispatching || !match.supplier || !candidateVehicle}
        onClick={handleDispatch}
        className="w-full py-2.5 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-mono font-bold text-xs uppercase flex items-center justify-center gap-2 transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
      >
        {dispatching ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>Calculating Safe Route...</span>
          </>
        ) : dispatched ? (
          <>
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>Convoy Dispatched</span>
          </>
        ) : (
          <>
            <Truck className="w-4 h-4" aria-hidden="true" />
            <span>Dispatch Safe-Route Order</span>
          </>
        )}
      </button>
    </aside>
  );
};
