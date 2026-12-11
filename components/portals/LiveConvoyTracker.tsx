'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
import {
  Clock,
  MapPin,
  Navigation,
  Radio,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { CITIES_DATA } from '@/data/logisticsData';
import { MapErrorBoundary } from '@/components/map/MapErrorBoundary';
import {
  LogisticsVehicle,
  MapStyleMode,
  ReliefHub,
  ReliefOrder,
  SupplierWarehouse,
  WeatherHazardZone,
} from '@/types';

const LiveResponseMap = dynamic(
  () =>
    import('@/components/maplibre/LiveResponseMap').then(
      (mod) => mod.LiveResponseMap
    ),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[320px] rounded-2xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-center gap-2 font-mono text-cyan-300 text-xs">
        <Radio className="w-5 h-5 animate-spin" aria-hidden="true" />
        <span>Loading Live Convoy Tracker Map...</span>
      </div>
    ),
  }
);

const TRACKING_STEPS = [
  'Request Received',
  'AI Swarm Matched Supplier',
  'Safe Route Verified',
  'Convoy En Route',
  'Delivered',
];

function getOrderStepIndex(order?: ReliefOrder): number {
  if (!order) return 1;
  if (order.status === 'DELIVERED') return 5;
  if (order.status === 'IN_TRANSIT' || order.status === 'REROUTED') return 4;
  if (order.status === 'APPROVED_BY_SWARM') return 3;
  return 2;
}

interface LiveConvoyTrackerProps {
  orders: ReliefOrder[];
  vehicles: LogisticsVehicle[];
  hubs: ReliefHub[];
  suppliers: SupplierWarehouse[];
  hazards: WeatherHazardZone[];
  trackingQuery: string;
  onTrackingQueryChange: (val: string) => void;
  miniStyleMode: MapStyleMode;
  onMiniStyleModeChange: (mode: MapStyleMode) => void;
}

/**
 * Live order milestone tracker and interactive convoy approach mini-map for responders.
 */
export const LiveConvoyTracker: React.FC<LiveConvoyTrackerProps> = ({
  orders,
  vehicles,
  hubs,
  suppliers,
  hazards,
  trackingQuery,
  onTrackingQueryChange,
  miniStyleMode,
  onMiniStyleModeChange,
}) => {
  const trackedOrder = useMemo(() => {
    const cleanQuery = trackingQuery.trim().toUpperCase();
    return (
      orders.find((o) => o.id.toUpperCase() === cleanQuery) ||
      orders.find((o) => o.id.toUpperCase().includes(cleanQuery)) ||
      orders[0]
    );
  }, [orders, trackingQuery]);

  const trackedVehicle = useMemo(
    () =>
      trackedOrder
        ? vehicles.find((v) => v.id === trackedOrder.vehicleId) ?? null
        : null,
    [trackedOrder, vehicles]
  );

  const trackedHub = useMemo(
    () =>
      trackedOrder
        ? hubs.find((h) => h.id === trackedOrder.hubId) ?? hubs[0]
        : hubs[0],
    [trackedOrder, hubs]
  );

  const trackedSupplier = useMemo(
    () =>
      trackedOrder
        ? suppliers.find((s) => s.id === trackedOrder.supplierId) ?? null
        : null,
    [trackedOrder, suppliers]
  );

  const activeStep = getOrderStepIndex(trackedOrder);
  const fallbackCenter: [number, number] = CITIES_DATA[0]?.center ?? [78.4867, 17.385];
  const trackerHubLat = trackedHub?.lat ?? fallbackCenter[1];
  const trackerHubLng = trackedHub?.lng ?? fallbackCenter[0];
  const trackerHubName = trackedHub?.name ?? 'Hyderabad Metro';
  const trackerCityPreset = useMemo(
    () => ({
      id: 'tracker-focus',
      name: trackerHubName,
      center: [trackerHubLng, trackerHubLat] as [number, number],
      zoom: 11.4,
      regionLabel: 'Convoy Approach Preview',
    }),
    [trackerHubName, trackerHubLng, trackerHubLat]
  );

  return (
    <section
      aria-labelledby="live-convoy-tracker-heading"
      className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2
            id="live-convoy-tracker-heading"
            className="text-sm font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2"
          >
            <Truck className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            <span>Live Order &amp; Convoy Tracker</span>
          </h2>
          <p id="tracking-id-help" className="text-[11px] font-mono text-slate-400">
            Click any Order ID chip or enter a Tracking ID to follow real-time dispatch progress.
          </p>
        </div>

        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <label htmlFor="tracking-id-input" className="sr-only">
            Search tracking order ID
          </label>
          <input
            id="tracking-id-input"
            type="text"
            value={trackingQuery}
            aria-describedby="tracking-id-help"
            onChange={(e) => onTrackingQueryChange(e.target.value)}
            placeholder="Track ID (e.g. ORD-SWM-1001)"
            className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
          />
        </div>
      </div>

      <div
        className="flex flex-wrap gap-1.5"
        role="group"
        aria-label="Quick select active tracking order"
      >
        {orders.slice(0, 6).map((ord) => (
          <button
            key={ord.id}
            type="button"
            onClick={() => onTrackingQueryChange(ord.id)}
            aria-pressed={trackedOrder?.id === ord.id}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
              trackedOrder?.id === ord.id
                ? 'bg-cyan-600 text-white border-cyan-400'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            {ord.id}
          </button>
        ))}
      </div>

      {trackedOrder && (
        <div className="space-y-4">
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono">
                <span className="text-xs font-black text-cyan-300">
                  {trackedOrder.id}
                </span>
                <span className="mx-2 text-slate-600">·</span>
                <span className="text-xs text-white font-bold">
                  {trackedHub?.name ?? trackedOrder.hubId}
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-500/50 text-emerald-200 text-[10px] font-mono font-bold">
                {trackedOrder.status}
              </span>
            </div>

            <ol
              className="grid grid-cols-1 sm:grid-cols-5 gap-2"
              aria-label="Order fulfillment milestones"
            >
              {TRACKING_STEPS.map((stepLabel, idx) => {
                const stepNum = idx + 1;
                const done = stepNum <= activeStep;
                return (
                  <li
                    key={stepLabel}
                    className={`p-2 rounded-xl border text-[10px] font-mono transition ${
                      done
                        ? 'bg-cyan-950/70 border-cyan-500/60 text-cyan-100'
                        : 'bg-slate-900 border-slate-800 text-slate-500'
                    }`}
                  >
                    <div className="font-bold mb-0.5">0{stepNum}</div>
                    <div className="leading-tight">{stepLabel}</div>
                  </li>
                );
              })}
            </ol>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800 text-[11px] font-mono">
              <div className="bg-slate-900 rounded-xl p-2">
                <span className="text-slate-400 text-[10px] block">Assigned Unit</span>
                <span className="text-white font-bold">
                  {trackedVehicle?.callsign ?? trackedOrder.vehicleId}
                </span>
              </div>
              <div className="bg-slate-900 rounded-xl p-2">
                <span className="text-slate-400 text-[10px] block">Depot Origin</span>
                <span className="text-emerald-300 font-bold">
                  {trackedSupplier?.id ?? trackedOrder.supplierId}
                </span>
              </div>
              <div className="bg-slate-900 rounded-xl p-2 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
                <div>
                  <span className="text-slate-400 text-[10px] block">Live ETA</span>
                  <span className="text-cyan-200 font-bold">
                    {trackedVehicle?.etaMinutes ?? trackedOrder.etaMinutes ?? 12} mins
                  </span>
                </div>
              </div>
              <div className="bg-slate-900 rounded-xl p-2 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                <div>
                  <span className="text-slate-400 text-[10px] block">Route Safety</span>
                  <span className="text-emerald-200 font-bold">
                    {trackedOrder.routeSafetyScore}/100
                  </span>
                </div>
              </div>
            </div>

            {trackedOrder.reasoning && (
              <p className="text-xs text-slate-300 font-mono bg-slate-900/90 border border-slate-800 rounded-xl p-2.5">
                <strong className="text-cyan-300">Swarm Route Note:</strong>{' '}
                {trackedOrder.reasoning}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
              <span className="flex items-center gap-1.5 font-bold text-white">
                <Navigation className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                Live Approach Map Preview ({trackedHub?.name ?? trackedOrder.hubId})
              </span>
              <span className="flex items-center gap-1 text-emerald-300">
                <MapPin className="w-3 h-3" aria-hidden="true" />
                Real-Time Trajectory
              </span>
            </div>

            <div className="h-[320px] rounded-2xl overflow-hidden border border-slate-800">
              <MapErrorBoundary fallbackHeightClass="h-[320px]">
                <LiveResponseMap
                  selectedCity={trackerCityPreset}
                  suppliers={suppliers}
                  hubs={hubs}
                  hazards={hazards}
                  vehicles={vehicles}
                  orders={orders}
                  selectedHubId={trackedOrder.hubId}
                  selectedSupplierId={trackedOrder.supplierId}
                  selectedVehicleId={trackedOrder.vehicleId}
                  layers={{
                    suppliers: true,
                    hubs: true,
                    vehicles: true,
                    hazardZones: true,
                    safeRoutes: true,
                    blockedRoutes: true,
                  }}
                  styleMode={miniStyleMode}
                  onStyleModeChange={onMiniStyleModeChange}
                  onSelectHub={() => undefined}
                  onSelectSupplier={() => undefined}
                  onSelectVehicle={() => undefined}
                  compactControls={true}
                />
              </MapErrorBoundary>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
