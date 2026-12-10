'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Info,
  Loader2,
  ShieldCheck,
  Truck,
  Warehouse,
} from 'lucide-react';
import { useEmergency } from '@/context/EmergencyContext';
import { matchBestSupplier } from '@/lib/tools/allocation';
import {
  computeRouteSafetyScore,
  computeSafeDetourWaypoints,
} from '@/lib/tools/hazards';
import { haversineDistanceKm } from '@/lib/tools/geo';
import { ReliefHub, SUPPLY_CATEGORIES, SupplyCategory } from '@/types';
import { TrustSafetyBadge } from '../common/TrustSafetyBadge';

interface SmartDispatchProps {
  hub: ReliefHub;
}

export const SmartDispatch: React.FC<SmartDispatchProps> = ({ hub }) => {
  const { suppliers, vehicles, hazards, dispatchManualReliefOrder } =
    useEmergency();

  const [category, setCategory] = useState<SupplyCategory>('MEDICAL_KITS');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [isDispatching, setIsDispatching] = useState(false);
  const [dispatchSuccess, setDispatchSuccess] = useState(false);

  const requestedQty = Math.max(100, hub.requiredSupplies[category] || 200);

  const supplierRecommendation = useMemo(
    () =>
      matchBestSupplier(hub, category, requestedQty, suppliers, hazards, {
        isColdChain: category === 'MEDICAL_KITS',
        spoilageMinutesRemaining: category === 'MEDICAL_KITS' ? 45 : 240,
      }),
    [hub, category, requestedQty, suppliers, hazards]
  );

  const availableVehicles = useMemo(() => {
    const idle = vehicles.filter((v) => v.status === 'IDLE');
    return idle.length > 0 ? idle : vehicles;
  }, [vehicles]);

  const activeVehicle =
    availableVehicles.find((v) => v.id === selectedVehicleId) ||
    availableVehicles[0];

  const routeSafetyPreview = useMemo(() => {
    if (!supplierRecommendation.supplier) return 95;
    const waypoints = computeSafeDetourWaypoints(
      [supplierRecommendation.supplier.lng, supplierRecommendation.supplier.lat],
      [hub.lng, hub.lat],
      hazards
    );
    return computeRouteSafetyScore(waypoints, hazards);
  }, [supplierRecommendation.supplier, hub, hazards]);

  const handleDispatch = async () => {
    if (!supplierRecommendation.supplier || !activeVehicle) return;
    setIsDispatching(true);
    const ok = await dispatchManualReliefOrder({
      supplierId: supplierRecommendation.supplier.id,
      hubId: hub.id,
      vehicleId: activeVehicle.id,
      category,
      quantity: Math.min(requestedQty, supplierRecommendation.allocatedQuantity),
    });
    setIsDispatching(false);
    if (ok) {
      setDispatchSuccess(true);
      setTimeout(() => setDispatchSuccess(false), 3000);
    }
  };

  return (
    <section
      aria-labelledby="smart-dispatch-heading"
      className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4 shadow-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <span className="text-[10px] font-mono text-cyan-300 uppercase tracking-wider block">
            SUPPLIER &amp; SAFE-ROUTE DISPATCH SOLVER
          </span>
          <h3 id="smart-dispatch-heading" className="text-sm font-bold text-white">
            {hub.name} ({hub.id})
          </h3>
        </div>
        <TrustSafetyBadge type="AI_ANALYSIS" label="SWARM OPTIMIZED" />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="dispatch-supply-category"
          className="text-[11px] font-mono font-bold text-slate-200 uppercase block"
        >
          Supply Category
        </label>
        <select
          id="dispatch-supply-category"
          value={category}
          onChange={(e) => setCategory(e.target.value as SupplyCategory)}
          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          {SUPPLY_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat} — Deficit: {hub.requiredSupplies[cat]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="dispatch-vehicle-select"
          className="text-[11px] font-mono font-bold text-slate-200 uppercase block"
        >
          Assigned Fleet Vehicle
        </label>
        <select
          id="dispatch-vehicle-select"
          value={activeVehicle?.id ?? ''}
          onChange={(e) => setSelectedVehicleId(e.target.value)}
          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          {availableVehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.callsign} ({v.type}, {v.status}, cap {v.capacityUnits})
            </option>
          ))}
        </select>
      </div>

      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-mono font-bold text-emerald-300 flex items-center gap-1.5">
            <Warehouse className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {supplierRecommendation.supplier?.name ?? 'No safe supplier found'}
            </span>
          </span>
          <span className="font-mono text-cyan-300 font-bold flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Safety {routeSafetyPreview}/100
          </span>
        </div>

        <div className="flex items-start gap-2 text-slate-200">
          <Info className="w-3.5 h-3.5 text-cyan-300 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">{supplierRecommendation.reasoning}</p>
        </div>

        {supplierRecommendation.counterfactual && (
          <div className="text-[11px] font-mono text-emerald-300">
            Counterfactual: {supplierRecommendation.counterfactual}
          </div>
        )}

        {supplierRecommendation.supplier && (
          <div className="text-[11px] font-mono text-slate-300 pt-1 border-t border-slate-800 flex justify-between">
            <span>
              Distance:{' '}
              {haversineDistanceKm(supplierRecommendation.supplier, hub).toFixed(1)} km
            </span>
            <span>Match Score: {supplierRecommendation.score}</span>
          </div>
        )}
      </div>

      <button
        type="button"
        disabled={
          isDispatching ||
          !supplierRecommendation.supplier ||
          !activeVehicle ||
          supplierRecommendation.allocatedQuantity <= 0
        }
        onClick={handleDispatch}
        className={`w-full py-3 px-4 rounded-xl text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer disabled:opacity-50 ${
          dispatchSuccess
            ? 'bg-emerald-600 text-white'
            : 'bg-cyan-600 hover:bg-cyan-500 text-white'
        }`}
      >
        {isDispatching ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>Computing Safe Route...</span>
          </>
        ) : dispatchSuccess ? (
          <>
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>Relief Order Dispatched</span>
          </>
        ) : (
          <>
            <Truck className="w-4 h-4" aria-hidden="true" />
            <span>Dispatch Safe-Route Convoy</span>
          </>
        )}
      </button>
    </section>
  );
};
