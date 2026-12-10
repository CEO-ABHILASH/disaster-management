'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Package,
  ShieldCheck,
  Truck,
  Warehouse,
} from 'lucide-react';
import {
  LogisticsVehicle,
  ReliefHub,
  ReliefOrder,
  SupplierWarehouse,
  SUPPLY_CATEGORIES,
} from '@/types';

interface SupplierInventoryPanelProps {
  suppliers: SupplierWarehouse[];
  orders: ReliefOrder[];
  hubs: ReliefHub[];
  vehicles: LogisticsVehicle[];
  onSelectSupplier?: (supplierId: string) => void;
  onSelectVehicle?: (vehicleId: string) => void;
}

const SHORT_CATEGORY_LABELS = {
  WATER: 'Water',
  FOOD_RATIONS: 'Food',
  MEDICAL_KITS: 'Medical',
  GENERATORS: 'Gen',
  FUEL: 'Fuel',
};

export const SupplierInventoryPanel: React.FC<SupplierInventoryPanelProps> = ({
  suppliers,
  orders,
  hubs,
  vehicles,
  onSelectSupplier,
  onSelectVehicle,
}) => {
  const getSupplierStatusBadge = (status: SupplierWarehouse['status']) => {
    switch (status) {
      case 'OPERATIONAL':
        return 'bg-emerald-950 text-emerald-200 border-emerald-500/50';
      case 'LOW_STOCK':
        return 'bg-amber-950 text-amber-200 border-amber-500/50';
      case 'WEATHER_RISK':
        return 'bg-rose-950 text-rose-200 border-rose-500/50';
    }
  };

  const getOrderBadge = (status: ReliefOrder['status']) => {
    switch (status) {
      case 'REROUTED':
        return 'bg-amber-950 text-amber-200 border-amber-500/50';
      case 'IN_TRANSIT':
      case 'APPROVED_BY_SWARM':
        return 'bg-cyan-950 text-cyan-200 border-cyan-500/50';
      case 'DELIVERED':
        return 'bg-emerald-950 text-emerald-200 border-emerald-500/50';
      default:
        return 'bg-slate-800 text-slate-200 border-slate-600';
    }
  };

  return (
    <div className="space-y-4">
      {/* Regional Supplier Inventory Matrix */}
      <section
        aria-labelledby="supplier-matrix-heading"
        className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <h3
            id="supplier-matrix-heading"
            className="text-xs font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2"
          >
            <Warehouse className="w-4 h-4 text-emerald-300" aria-hidden="true" />
            <span>Regional Supplier Inventory ({suppliers.length})</span>
          </h3>
          <span className="text-[11px] font-mono text-emerald-300">
            {suppliers.filter((s) => s.status === 'OPERATIONAL').length} Operational
          </span>
        </div>

        <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
          {suppliers.map((sup) => (
            <div
              key={sup.id}
              className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectSupplier?.(sup.id)}
                    className="text-left text-xs font-bold text-white hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
                  >
                    {sup.name}
                  </button>
                  <p className="text-[11px] font-mono text-slate-300">
                    {sup.id} • {sup.region} • Cap: {sup.dispatchCapacity} bays
                  </p>
                </div>

                <span
                  className={`px-2 py-0.5 rounded-full border text-[10px] font-mono font-bold shrink-0 ${getSupplierStatusBadge(
                    sup.status
                  )}`}
                >
                  {sup.status.replace('_', ' ')}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5 text-center font-mono">
                {SUPPLY_CATEGORIES.map((cat) => (
                  <div
                    key={cat}
                    className="bg-slate-900 border border-slate-800 rounded-lg py-1.5 px-1"
                  >
                    <span className="block text-[9px] text-slate-300 uppercase">
                      {SHORT_CATEGORY_LABELS[cat]}
                    </span>
                    <span className="block text-[11px] font-bold text-white">
                      {sup.inventory[cat].toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Active Relief Orders & ETAs */}
      <section
        aria-labelledby="relief-orders-heading"
        className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <h3
            id="relief-orders-heading"
            className="text-xs font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2"
          >
            <Package className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            <span>Active Relief Orders ({orders.length})</span>
          </h3>
          <span className="text-[11px] font-mono text-cyan-300">
            Swarm Coordinated
          </span>
        </div>

        <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
          {orders.map((ord) => {
            const hub = hubs.find((h) => h.id === ord.hubId);
            const veh = vehicles.find((v) => v.id === ord.vehicleId);
            const itemEntries = Object.entries(ord.items).filter(
              ([, qty]) => typeof qty === 'number' && qty > 0
            );

            return (
              <article
                key={ord.id}
                className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono">
                    <span className="font-bold text-cyan-300">{ord.id}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${getOrderBadge(
                        ord.status
                      )}`}
                    >
                      {ord.status.replace(/_/g, ' ')}
                    </span>
                    {ord.isColdChain && (
                      <span className="px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-200 border border-cyan-500/50 text-[10px] font-bold">
                        TTL {ord.spoilageMinutesRemaining}m
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-mono font-bold text-emerald-300 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Safety {ord.routeSafetyScore}/100
                  </span>
                </div>

                <div className="text-slate-200 font-medium">
                  {ord.supplierId} → {hub?.name ?? ord.hubId}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-blue-300" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => veh && onSelectVehicle?.(veh.id)}
                      className="text-blue-300 hover:text-blue-200 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
                    >
                      {veh?.callsign ?? ord.vehicleId}
                    </button>
                  </span>
                  <span className="flex items-center gap-1 text-slate-200">
                    <Clock className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                    ETA {ord.etaMinutes ?? veh?.etaMinutes ?? 10} min
                  </span>
                </div>

                {itemEntries.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {itemEntries.map(([cat, qty]) => (
                      <span
                        key={cat}
                        className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-mono text-slate-200"
                      >
                        {cat}: {qty}
                      </span>
                    ))}
                  </div>
                )}

                {ord.reasoning && (
                  <p className="text-[11px] text-slate-300 leading-snug pt-0.5">
                    {ord.reasoning}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
