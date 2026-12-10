'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Clock,
  ExternalLink,
  Fuel,
  MapPin,
  Navigation,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useEmergency } from '@/context/EmergencyContext';
import { LogisticsVehicle } from '@/types';

export const AdminFleetMovementView: React.FC = () => {
  const { vehicles, orders, updateVehicleStatus } = useEmergency();

  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    vehicles[0]?.id ?? ''
  );

  const filteredVehicles =
    selectedType === 'ALL'
      ? vehicles
      : vehicles.filter((v) => v.type === selectedType);

  const selectedVehicle =
    vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0] || null;

  const enRouteCount = vehicles.filter((v) => v.status === 'EN_ROUTE').length;
  const reroutingCount = vehicles.filter((v) => v.status === 'REROUTING').length;
  const deliveringCount = vehicles.filter((v) => v.status === 'DELIVERING').length;
  const idleCount = vehicles.filter((v) => v.status === 'IDLE').length;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <section
        aria-labelledby="fleet-heading"
        className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-cyan-950 text-cyan-200 border border-cyan-500/40 text-[11px] font-mono font-bold uppercase">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" aria-hidden="true" />
              Real-Time Logistics Convoy Grid
            </span>
            <h1 id="fleet-heading" className="text-2xl sm:text-3xl font-black font-mono text-white">
              SUPPLY FLEET &amp; SAFE-ROUTE TELEMETRY
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              Live coordinates, cold-chain thermal status, hazard detour status, and route safety scores for all relief transport units.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/command-center"
              className="flex items-center gap-2 px-4 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-mono font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Activity className="w-4 h-4" aria-hidden="true" />
              <span>Swarm Console</span>
            </Link>

            <Link
              href="/live-map"
              className="flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-cyan-200 rounded-xl text-xs font-mono font-bold border border-cyan-500/40 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <Navigation className="w-4 h-4" aria-hidden="true" />
              <span>3D Tactical Map</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-slate-800 font-mono">
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5">
            <span className="text-[11px] text-slate-300 uppercase block">Total Fleet</span>
            <span className="text-2xl font-black text-white">{vehicles.length}</span>
          </div>
          <div className="bg-slate-950 border border-cyan-500/40 rounded-2xl p-3.5">
            <span className="text-[11px] text-cyan-300 uppercase block">En Route</span>
            <span className="text-2xl font-black text-cyan-200">{enRouteCount}</span>
          </div>
          <div className="bg-slate-950 border border-amber-500/40 rounded-2xl p-3.5">
            <span className="text-[11px] text-amber-300 uppercase block">Hazard Rerouting</span>
            <span className="text-2xl font-black text-amber-200">{reroutingCount}</span>
          </div>
          <div className="bg-slate-950 border border-blue-500/40 rounded-2xl p-3.5">
            <span className="text-[11px] text-blue-300 uppercase block">Delivering</span>
            <span className="text-2xl font-black text-blue-200">{deliveringCount}</span>
          </div>
          <div className="bg-slate-950 border border-emerald-500/40 rounded-2xl p-3.5 col-span-2 sm:col-span-1">
            <span className="text-[11px] text-emerald-300 uppercase block">Idle Standby</span>
            <span className="text-2xl font-black text-emerald-200">{idleCount}</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section aria-label="Logistics Fleet Units" className="lg:col-span-2 space-y-4">
          <div
            role="tablist"
            aria-label="Filter vehicles by class"
            className="flex flex-wrap items-center gap-2 p-2 bg-slate-900 border border-slate-800 rounded-2xl"
          >
            {['ALL', 'HEAVY_TRUCK', 'ALL_TERRAIN_VAN', 'MEDICAL_COLD_CHAIN', 'POLICE_ESCORT'].map(
              (type) => (
                <button
                  key={type}
                  id={`fleet-tab-${type}`}
                  type="button"
                  role="tab"
                  aria-selected={selectedType === type}
                  aria-controls="fleet-units-grid"
                  onClick={() => setSelectedType(type)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                    selectedType === type
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {type.replace(/_/g, ' ')}
                </button>
              )
            )}
          </div>

          <div
            id="fleet-units-grid"
            role="tabpanel"
            aria-labelledby={`fleet-tab-${selectedType}`}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
          >
            {filteredVehicles.map((veh) => {
              const isSelected = selectedVehicle?.id === veh.id;
              const order = veh.assignedOrderId
                ? orders.find((o) => o.id === veh.assignedOrderId)
                : null;

              return (
                <button
                  key={veh.id}
                  type="button"
                  onClick={() => setSelectedVehicleId(veh.id)}
                  className={`text-left p-4 rounded-2xl border transition space-y-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 border-cyan-400 ring-1 ring-cyan-400'
                      : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-cyan-950 border border-cyan-500/40 text-cyan-300 flex items-center justify-center">
                        <Truck className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div>
                        <div className="text-xs font-mono font-bold text-white">
                          {veh.callsign}
                        </div>
                        <div className="text-[11px] font-mono text-slate-300">
                          {veh.type.replace(/_/g, ' ')}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                        veh.status === 'REROUTING'
                          ? 'bg-amber-950 text-amber-200 border-amber-500/50'
                          : veh.status === 'EN_ROUTE'
                          ? 'bg-cyan-950 text-cyan-200 border-cyan-500/50'
                          : veh.status === 'DELIVERING'
                          ? 'bg-emerald-950 text-emerald-200 border-emerald-500/50'
                          : 'bg-slate-800 text-slate-200 border-slate-700'
                      }`}
                    >
                      {veh.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-slate-200 bg-slate-900 p-2.5 rounded-xl border border-slate-800">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-emerald-300" aria-hidden="true" />
                      {veh.lat.toFixed(3)}°, {veh.lng.toFixed(3)}°
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-cyan-300" aria-hidden="true" />
                      {veh.etaMinutes > 0 ? `ETA ${veh.etaMinutes}m` : 'Standby'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Fuel className="w-3 h-3 text-amber-300" aria-hidden="true" />
                      Fuel {veh.fuelPercent ?? 90}%
                    </span>
                    <span className="flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-emerald-300" aria-hidden="true" />
                      Safety {veh.routeSafetyScore ?? 100}
                    </span>
                  </div>

                  {order && (
                    <div className="text-[11px] font-mono text-cyan-300 border-t border-slate-800 pt-2 flex flex-wrap items-center justify-between gap-1">
                      <span>
                        {order.id} → {order.hubId}
                      </span>
                      {(order.isColdChain || veh.type === 'MEDICAL_COLD_CHAIN') && (
                        <span className="px-2 py-0.5 rounded-full bg-cyan-950 border border-cyan-500/50 text-cyan-200 text-[10px] font-bold">
                          TEMP: {(veh.cargoTempC ?? 2.4).toFixed(1)}°C | TTL: {order.spoilageMinutesRemaining}m
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <aside aria-label="Selected vehicle telemetry">
          {selectedVehicle && (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4 sticky top-20">
              <div className="border-b border-slate-800 pb-3">
                <span className="text-[10px] font-mono font-bold text-cyan-300 uppercase">
                  CONVOY TELEMETRY &amp; OVERRIDE
                </span>
                <h2 className="text-lg font-black font-mono text-white">
                  {selectedVehicle.callsign}
                </h2>
                <p className="text-xs font-mono text-slate-300">
                  ID: {selectedVehicle.id} · Capacity: {selectedVehicle.capacityUnits} units
                </p>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 font-mono text-xs space-y-1">
                <div className="flex justify-between text-slate-300">
                  <span>Coordinates:</span>
                  <span className="text-emerald-300">
                    {selectedVehicle.lat.toFixed(5)}°, {selectedVehicle.lng.toFixed(5)}°
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Route Safety Score:</span>
                  <span className="text-cyan-300 font-bold">
                    {selectedVehicle.routeSafetyScore ?? 100}/100
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Active Waypoints:</span>
                  <span className="text-white">{selectedVehicle.currentRoute.length}</span>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-mono text-slate-300 uppercase block">
                  Manual Status Override
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    ['EN_ROUTE', 'REROUTING', 'DELIVERING', 'IDLE'] as LogisticsVehicle['status'][]
                  ).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => updateVehicleStatus(selectedVehicle.id, status)}
                      className={`py-2 px-3 rounded-xl text-xs font-mono font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                        selectedVehicle.status === status
                          ? 'bg-cyan-600 text-white'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              <Link
                href="/command-center"
                className="w-full py-2.5 px-4 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-mono font-bold uppercase flex items-center justify-center gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>Open in Swarm Console</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
