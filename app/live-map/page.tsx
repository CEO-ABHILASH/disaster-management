'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ChevronLeft, Radio } from 'lucide-react';
import { CITIES_DATA } from '@/data/logisticsData';
import { useEmergency } from '@/context/EmergencyContext';
import { CityPreset } from '@/types';
import { CitySelector } from '@/components/maplibre/CitySelector';
import { MapErrorBoundary } from '@/components/map/MapErrorBoundary';
import { MapLayerControl, MapLayerState } from '@/components/maplibre/MapLayerControl';
import { SwarmDemoController } from '@/components/maplibre/SwarmDemoController';
import { IncidentDetailPanel } from '@/components/maplibre/IncidentDetailPanel';
import { VehicleDetailPanel } from '@/components/maplibre/VehicleDetailPanel';
import { AIReasoningTrace } from '@/components/amicro/AIReasoningTrace';

const LiveResponseMap = dynamic(
  () =>
    import('@/components/maplibre/LiveResponseMap').then(
      (mod) => mod.LiveResponseMap
    ),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full min-h-[540px] rounded-3xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-center gap-3 font-mono text-cyan-300">
        <Radio className="w-8 h-8 animate-spin" aria-hidden="true" />
        <span className="text-xs uppercase tracking-widest">
          INITIALIZING 3D LOGISTICS SWARM MAP...
        </span>
      </div>
    ),
  }
);

export default function LiveMapPage() {
  const {
    suppliers,
    hubs,
    hazards,
    vehicles,
    orders,
    swarmLogs,
    reasoningSource,
    isSwarmRunning,
    runSwarmCycle,
    resetSwarmState,
    recalculateSafeRoute,
    dispatchManualReliefOrder,
    selectedHubId,
    setSelectedHubId,
    selectedSupplierId,
    setSelectedSupplierId,
    selectedVehicleId,
    setSelectedVehicleId,
    mapStyleMode,
    setMapStyleMode,
  } = useEmergency();

  const fallbackCity: CityPreset = CITIES_DATA[0] ?? {
    id: 'hyderabad',
    name: 'Hyderabad Metro',
    center: [78.4867, 17.385],
    zoom: 11.4,
    regionLabel: 'Telangana Flood & Logistics Sector',
  };
  const [selectedCity, setSelectedCity] = useState<CityPreset>(fallbackCity);
  const [layerControlOpen, setLayerControlOpen] = useState(false);
  const [layers, setLayers] = useState<MapLayerState>({
    suppliers: true,
    hubs: true,
    vehicles: true,
    hazardZones: true,
    safeRoutes: true,
    blockedRoutes: true,
  });

  const handleToggleLayer = (key: keyof MapLayerState) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const selectedHub = hubs.find((h) => h.id === selectedHubId) || null;
  const selectedVehicle =
    vehicles.find((v) => v.id === selectedVehicleId) || null;

  return (
    <div className="min-h-screen bg-[#070B13] text-slate-100 flex flex-col font-sans">
      <div className="border-b border-slate-800 bg-slate-950/90 px-4 sm:px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/command-center"
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Swarm Console</span>
              </Link>
              <h1 className="text-lg sm:text-2xl font-black font-mono text-white flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                AUTONOMOUS LOGISTICS 3D MAP
              </h1>
            </div>
            <p className="text-xs text-slate-300 font-mono mt-0.5">
              Live regional suppliers, disaster hubs, flood hazard perimeters &amp; cold-chain vehicle trajectories
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CitySelector
              selectedCity={selectedCity}
              onSelectCity={setSelectedCity}
            />
            <MapLayerControl
              layers={layers}
              onToggleLayer={handleToggleLayer}
              isOpen={layerControlOpen}
              onToggleOpen={() => setLayerControlOpen((o) => !o)}
              styleMode={mapStyleMode}
              onSelectStyleMode={setMapStyleMode}
            />
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row gap-4 p-4 max-w-[1600px] w-full mx-auto">
        <aside
          aria-label="Relief hubs and swarm reasoning trace"
          className="w-full lg:w-80 space-y-4 shrink-0"
        >
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-2">
            <h2 className="text-xs font-mono font-bold uppercase text-slate-200">
              Relief Hubs ({hubs.length})
            </h2>
            <div className="space-y-1.5">
              {hubs.map((hub) => (
                <button
                  key={hub.id}
                  type="button"
                  onClick={() => {
                    setSelectedHubId(hub.id);
                    setSelectedVehicleId(null);
                  }}
                  className={`w-full text-left p-2.5 rounded-xl border text-xs font-mono transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                    selectedHubId === hub.id
                      ? 'bg-slate-900 border-cyan-400 text-white'
                      : 'bg-slate-900/50 border-slate-800 text-slate-200 hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold">{hub.id}</span>
                    <span
                      className={
                        hub.urgency === 'CRITICAL'
                          ? 'text-rose-300 font-bold'
                          : 'text-amber-300'
                      }
                    >
                      {hub.urgency}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">{hub.name}</div>
                </button>
              ))}
            </div>
          </div>

          <AIReasoningTrace
            logs={swarmLogs}
            reasoningSource={reasoningSource}
          />
        </aside>

        <div className="flex-1 relative min-h-[540px] lg:min-h-[680px] rounded-3xl overflow-hidden border border-slate-800">
          <MapErrorBoundary>
            <LiveResponseMap
              selectedCity={selectedCity}
              suppliers={suppliers}
              hubs={hubs}
              hazards={hazards}
              vehicles={vehicles}
              orders={orders}
              selectedHubId={selectedHubId}
              selectedSupplierId={selectedSupplierId}
              selectedVehicleId={selectedVehicleId}
              layers={layers}
              styleMode={mapStyleMode}
              onStyleModeChange={setMapStyleMode}
              onClearSelection={() => {
                setSelectedHubId(null);
                setSelectedSupplierId(null);
                setSelectedVehicleId(null);
              }}
              onSelectHub={(id) => {
                setSelectedHubId(id);
                setSelectedVehicleId(null);
                setSelectedSupplierId(null);
              }}
              onSelectSupplier={(id) => {
                setSelectedSupplierId(id);
                setSelectedVehicleId(null);
                setSelectedHubId(null);
              }}
              onSelectVehicle={(id) => {
                setSelectedVehicleId(id);
                setSelectedHubId(null);
                setSelectedSupplierId(null);
              }}
            />
          </MapErrorBoundary>

          <div className="absolute bottom-5 left-4 z-20 max-w-[330px]">
            <SwarmDemoController
              isRunning={isSwarmRunning}
              reasoningSource={reasoningSource}
              onTriggerScenario={(scenario) => {
                void runSwarmCycle(scenario);
              }}
              onResetGrid={resetSwarmState}
            />
          </div>
        </div>

        {(selectedHub || selectedVehicle) && (
          <div className="w-full lg:w-96 shrink-0">
            {selectedVehicle ? (
              <VehicleDetailPanel
                vehicle={selectedVehicle}
                assignedOrder={orders.find(
                  (o) => o.id === selectedVehicle.assignedOrderId
                )}
                destinationHub={hubs.find(
                  (h) =>
                    h.id ===
                    orders.find((o) => o.id === selectedVehicle.assignedOrderId)
                      ?.hubId
                )}
                onClose={() => setSelectedVehicleId(null)}
                onRecalculateSafeRoute={async (vId, dest) => {
                  await recalculateSafeRoute(vId, dest);
                }}
              />
            ) : (
              selectedHub && (
                <IncidentDetailPanel
                  hub={selectedHub}
                  suppliers={suppliers}
                  vehicles={vehicles}
                  hazards={hazards}
                  onClose={() => setSelectedHubId(null)}
                  onDispatchOrder={dispatchManualReliefOrder}
                />
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}
