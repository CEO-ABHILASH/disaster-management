'use client';

import React from 'react';
import {
  Clock,
  LocateFixed,
  MapPin,
  ShieldCheck,
  Snowflake,
  Truck,
  Warehouse,
  X,
} from 'lucide-react';
import { COLD_CHAIN_SAFE_TEMP_RANGE_C } from '@/lib/constants';
import {
  LogisticsVehicle,
  ReliefHub,
  ReliefOrder,
  SupplierWarehouse,
} from '@/types';

interface SelectedEntityCardProps {
  vehicle: LogisticsVehicle | null;
  linkedOrder: ReliefOrder | null;
  supplier: SupplierWarehouse | null;
  hub: ReliefHub | null;
  isNormalLight: boolean;
  isFollowing?: boolean;
  onToggleFollow?: (vehicleId: string) => void;
  onDismiss: () => void;
}

/**
 * High-contrast floating telemetry card summarizing whichever vehicle, depot,
 * or relief hub was clicked on the Leaflet map, with a "Follow Unit" toggle.
 */
export const SelectedEntityCard: React.FC<SelectedEntityCardProps> = ({
  vehicle,
  linkedOrder,
  supplier,
  hub,
  isNormalLight,
  isFollowing = false,
  onToggleFollow,
  onDismiss,
}) => {
  if (!vehicle && !supplier && !hub) return null;

  const surfaceClass = isNormalLight
    ? 'bg-white/95 text-slate-900 border-slate-300 shadow-xl'
    : 'bg-slate-950/95 text-slate-100 border-slate-700 shadow-2xl';
  const mutedClass = isNormalLight ? 'text-slate-600' : 'text-slate-400';
  const badgeClass = isNormalLight
    ? 'bg-slate-100 border-slate-300 text-slate-800'
    : 'bg-slate-900 border-slate-700 text-cyan-200';

  return (
    <aside
      aria-label="Selected map entity status"
      className={`pointer-events-auto absolute bottom-10 left-3 z-20 w-[268px] sm:w-[292px] rounded-2xl border p-3 font-mono text-[11px] backdrop-blur-md space-y-2 apple-spring ${surfaceClass}`}
    >
      <div className="flex items-start justify-between gap-2 border-b border-slate-700/40 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          {vehicle ? (
            <Truck className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
          ) : supplier ? (
            <Warehouse className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          ) : (
            <MapPin className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <div className="font-black truncate">
              {vehicle?.callsign ?? supplier?.name ?? hub?.name}
            </div>
            <div className={`text-[10px] uppercase ${mutedClass}`}>
              {vehicle
                ? `${vehicle.type.replace(/_/g, ' ')} · ${vehicle.status}`
                : supplier
                ? `${supplier.region} · ${supplier.status}`
                : `${hub?.id} · ${hub?.urgency}`}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close entity telemetry card"
          className="p-1 rounded-lg hover:bg-slate-800/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {vehicle && (
        <div className="space-y-1.5">
          <div className="flex justify-between">
            <span className={mutedClass}>Coordinates:</span>
            <span>
              {vehicle.lat.toFixed(4)}°, {vehicle.lng.toFixed(4)}°
            </span>
          </div>
          <div className="flex justify-between">
            <span className={mutedClass}>Speed / ETA:</span>
            <span className="flex items-center gap-1 font-bold">
              <Clock className="w-3 h-3 text-cyan-400" aria-hidden="true" />
              {vehicle.speedKmh ?? 46} km/h ·{' '}
              {vehicle.etaMinutes > 0 ? `${vehicle.etaMinutes}m ETA` : 'Standby'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className={mutedClass}>Route Safety:</span>
            <span className="flex items-center gap-1 font-bold text-emerald-400">
              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              {linkedOrder?.routeSafetyScore ?? vehicle.routeSafetyScore ?? 96}/100
            </span>
          </div>
          {(vehicle.type === 'MEDICAL_COLD_CHAIN' || linkedOrder?.isColdChain) && (
            <div
              className={`flex items-center justify-between px-2 py-1 rounded-lg border text-[10px] font-bold ${badgeClass}`}
            >
              <span className="flex items-center gap-1">
                <Snowflake className="w-3 h-3 text-cyan-400" aria-hidden="true" />
                Cold-Chain Temp:
              </span>
              <span>
                {(vehicle.cargoTempC ?? COLD_CHAIN_SAFE_TEMP_RANGE_C.target).toFixed(1)}
                °C · TTL {linkedOrder?.spoilageMinutesRemaining ?? 45}m
              </span>
            </div>
          )}
          {onToggleFollow && (
            <button
              type="button"
              onClick={() => onToggleFollow(vehicle.id)}
              aria-pressed={isFollowing}
              className={`w-full py-1.5 px-2.5 rounded-xl border text-[10px] font-bold flex items-center justify-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                isFollowing
                  ? 'bg-cyan-600 border-cyan-400 text-white'
                  : badgeClass
              }`}
            >
              <LocateFixed className="w-3 h-3" aria-hidden="true" />
              <span>{isFollowing ? 'Following Unit (Pan to Stop)' : 'Follow Unit'}</span>
            </button>
          )}
        </div>
      )}

      {!vehicle && supplier && (
        <div className="space-y-1.5">
          <div className="flex justify-between">
            <span className={mutedClass}>Coordinates:</span>
            <span>
              {supplier.lat.toFixed(4)}°, {supplier.lng.toFixed(4)}°
            </span>
          </div>
          <div className="flex justify-between">
            <span className={mutedClass}>Medical Kits:</span>
            <span className="font-bold">{supplier.inventory.MEDICAL_KITS} units</span>
          </div>
          <div className="flex justify-between">
            <span className={mutedClass}>Water / Rations:</span>
            <span className="font-bold">
              {supplier.inventory.WATER} / {supplier.inventory.FOOD_RATIONS}
            </span>
          </div>
          <div className={`px-2 py-1 rounded-lg border text-[10px] ${badgeClass}`}>
            Cold-Chain Bay: {supplier.coldChainCapable ? 'Certified (2–8°C)' : 'Standard Dry'}
          </div>
        </div>
      )}

      {!vehicle && !supplier && hub && (
        <div className="space-y-1.5">
          <div className="flex justify-between">
            <span className={mutedClass}>Coordinates:</span>
            <span>
              {hub.lat.toFixed(4)}°, {hub.lng.toFixed(4)}°
            </span>
          </div>
          <div className="flex justify-between">
            <span className={mutedClass}>Population Affected:</span>
            <span className="font-bold">{hub.populationAffected.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className={mutedClass}>Medical / Water Need:</span>
            <span className="font-bold text-rose-400">
              {hub.requiredSupplies.MEDICAL_KITS} kits · {hub.requiredSupplies.WATER}L
            </span>
          </div>
        </div>
      )}
    </aside>
  );
};
