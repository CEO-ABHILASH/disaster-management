'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Navigation,
  PackageCheck,
  Radio,
  Search,
  Send,
  ShieldCheck,
  Truck,
  Upload,
} from 'lucide-react';
import { CITIES_DATA } from '@/data/logisticsData';
import { useEmergency } from '@/context/EmergencyContext';
import {
  MapStyleMode,
  ReliefOrder,
  SUPPLY_CATEGORIES,
  SUPPLY_LABELS,
  SupplyCategory,
  VisionHazardAssessment,
  VisionPresetId,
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

export const UserRequestPortal: React.FC = () => {
  const {
    hubs,
    suppliers,
    vehicles,
    hazards,
    orders,
    fieldTickets,
    submitUserRequest,
  } = useEmergency();

  const [requestType, setRequestType] = useState<'SUPPLY_REQUEST' | 'HAZARD_REPORT'>(
    'SUPPLY_REQUEST'
  );
  const [requesterName, setRequesterName] = useState('Camp Volunteer Coordinator');
  const [selectedHubId, setSelectedHubId] = useState<string>(hubs[0]?.id ?? '');
  const [locationLabel, setLocationLabel] = useState(
    hubs[0]?.name ?? 'Musi River Trauma Hub'
  );
  const [lat, setLat] = useState<string>(String(hubs[0]?.lat ?? 17.372));
  const [lng, setLng] = useState<string>(String(hubs[0]?.lng ?? 78.515));
  const [category, setCategory] = useState<SupplyCategory>('MEDICAL_KITS');
  const [quantity, setQuantity] = useState<string>('450');
  const [hazardType, setHazardType] = useState<WeatherHazardZone['type']>('FLOOD');
  const [urgency, setUrgency] = useState<'CRITICAL' | 'HIGH' | 'MODERATE'>('CRITICAL');
  const [notes, setNotes] = useState(
    'Urgent trauma refill and insulin cold-chain packs required for storm shelter.'
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);
  const [visionLoading, setVisionLoading] = useState(false);
  const [visionResult, setVisionResult] = useState<VisionHazardAssessment | null>(null);
  const [trackingQuery, setTrackingQuery] = useState<string>(orders[0]?.id ?? 'ORD-SWM-1001');
  const [miniStyleMode, setMiniStyleMode] = useState<MapStyleMode>('dark');

  const runVisionScan = async (params: {
    imageBase64?: string;
    mimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
    presetId?: VisionPresetId;
  }) => {
    setVisionLoading(true);
    setFormError(null);
    setSubmitBanner(null);

    try {
      let assessed: VisionHazardAssessment | null = null;
      try {
        const res = await fetch('/api/vision', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...params,
            locationLabel: locationLabel.trim(),
          }),
        });
        if (res.ok) {
          const candidate = (await res.json()) as Partial<VisionHazardAssessment>;
          if (candidate && typeof candidate.hazardType === 'string' && typeof candidate.severity === 'string') {
            assessed = candidate as VisionHazardAssessment;
          }
        }
      } catch {
        // Fallback when offline/airgapped
      }

      if (!assessed) {
        assessed =
          params.presetId === 'BLOCKED_DEBRIS'
            ? {
                hazardType: 'LANDSLIDE',
                severity: 'HIGH',
                passableForHeavyTruck: false,
                recommendedVehicleType: 'ALL_TERRAIN_VAN',
                estimatedWaterDepthCm: 0,
                confidence: 0.91,
                tacticalSummary: `Collapsed rockfall and debris blocking corridor near ${locationLabel.trim()}; route veto recommended.`,
                source: 'DETERMINISTIC_VISION_FALLBACK',
                model: 'deterministic-vision-rules',
              }
            : {
                hazardType: 'FLOOD',
                severity: 'EXTREME',
                passableForHeavyTruck: false,
                recommendedVehicleType: 'ALL_TERRAIN_VAN',
                estimatedWaterDepthCm: 95,
                confidence: 0.94,
                tacticalSummary: `Flash-flood inundation (~95 cm depth) near ${locationLabel.trim()}; heavy trucks prohibited, 4x4 bypass mandatory.`,
                source: 'DETERMINISTIC_VISION_FALLBACK',
                model: 'deterministic-vision-rules',
              };
      }

      setVisionResult(assessed);

      if (assessed.hazardType !== 'CLEAR') {
        const mappedUrgency: 'CRITICAL' | 'HIGH' | 'MODERATE' =
          assessed.severity === 'EXTREME'
            ? 'CRITICAL'
            : assessed.severity === 'HIGH'
            ? 'HIGH'
            : 'MODERATE';

        setRequestType('HAZARD_REPORT');
        setHazardType(assessed.hazardType);
        setUrgency(mappedUrgency);
        setNotes(assessed.tacticalSummary);

        const submitted = await submitUserRequest({
          requesterName: requesterName.trim() || 'Field Vision Unit',
          requestType: 'HAZARD_REPORT',
          locationLabel: locationLabel.trim(),
          lat: Number(lat),
          lng: Number(lng),
          hazardType: assessed.hazardType,
          urgency: mappedUrgency,
          notes: assessed.tacticalSummary,
        });

        if (submitted.ok && submitted.ticket) {
          setSubmitBanner(
            `AI Vision flagged ${assessed.hazardType} (${assessed.severity}) -> Ticket ${submitted.ticket.id} injected & Safe-Route reroute triggered.`
          );
        }
      }
    } finally {
      setVisionLoading(false);
    }
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2.2 * 1024 * 1024) {
      setFormError('Photo exceeds 2.2 MB limit. Choose a smaller road image.');
      return;
    }

    const mimeType =
      file.type === 'image/png' || file.type === 'image/webp'
        ? file.type
        : 'image/jpeg';

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void runVisionScan({ imageBase64: reader.result, mimeType });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSelectPresetHub = (hubId: string) => {
    setSelectedHubId(hubId);
    const hub = hubs.find((h) => h.id === hubId);
    if (hub) {
      setLocationLabel(hub.name);
      setLat(String(hub.lat));
      setLng(String(hub.lng));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitBanner(null);
    setIsSubmitting(true);

    try {
      const result = await submitUserRequest({
        requesterName: requesterName.trim(),
        requestType,
        locationLabel: locationLabel.trim(),
        lat: Number(lat),
        lng: Number(lng),
        hubId: requestType === 'SUPPLY_REQUEST' && selectedHubId ? selectedHubId : undefined,
        category: requestType === 'SUPPLY_REQUEST' ? category : undefined,
        quantity: requestType === 'SUPPLY_REQUEST' ? Number(quantity) : undefined,
        hazardType: requestType === 'HAZARD_REPORT' ? hazardType : undefined,
        urgency,
        notes: notes.trim(),
      });

      if (!result.ok) {
        setFormError(result.error ?? 'Validation error. Check required fields.');
        return;
      }

      if (result.order) {
        setTrackingQuery(result.order.id);
        setSubmitBanner(
          `Request matched! Ticket ${result.ticket?.id} synced with Order ${result.order.id} (Vehicle ${result.order.vehicleId}).`
        );
      } else {
        setSubmitBanner(
          `Field hazard report ${result.ticket?.id} logged! Safe-Route Navigator recalculated affected corridors.`
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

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

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <section
        aria-labelledby="user-portal-heading"
        className="glass-surface border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950 border border-cyan-500/40 text-cyan-200 text-[11px] font-mono font-bold uppercase">
            <Radio className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
            Citizen &amp; Relief Camp Coordinator Interface
          </span>
          <h1
            id="user-portal-heading"
            className="text-2xl sm:text-3xl font-black font-mono text-white"
          >
            USER SUPPLY REQUEST &amp; HAZARD PORTAL
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
            Submit critical supply requests or flood blockages directly into the AI Logistics Swarm and track real-time convoy approach.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-mono">
          <div className="px-3.5 py-2 rounded-2xl bg-slate-950 border border-slate-800">
            <span className="text-slate-400 block text-[10px] uppercase">Active Tracked Orders</span>
            <span className="text-lg font-black text-cyan-300">{orders.length}</span>
          </div>
          <div className="px-3.5 py-2 rounded-2xl bg-slate-950 border border-slate-800">
            <span className="text-slate-400 block text-[10px] uppercase">Open Field Tickets</span>
            <span className="text-lg font-black text-emerald-300">{fieldTickets.length}</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Request Supplies / Report Hazard Form */}
        <section
          aria-labelledby="user-intake-form-heading"
          className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <h2
              id="user-intake-form-heading"
              className="text-sm font-mono font-bold uppercase tracking-wider text-white"
            >
              Submit to Autonomous Swarm
            </h2>
          </div>

          {/* Mode Toggle */}
          <div role="group" aria-label="Request submission type" className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={requestType === 'SUPPLY_REQUEST'}
              onClick={() => setRequestType('SUPPLY_REQUEST')}
              className={`py-2.5 px-3 rounded-xl text-xs font-mono font-bold border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer flex items-center justify-center gap-1.5 ${
                requestType === 'SUPPLY_REQUEST'
                  ? 'bg-cyan-600 text-white border-cyan-400'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
              }`}
            >
              <PackageCheck className="w-4 h-4" aria-hidden="true" />
              <span>Request Supplies</span>
            </button>

            <button
              type="button"
              aria-pressed={requestType === 'HAZARD_REPORT'}
              onClick={() => setRequestType('HAZARD_REPORT')}
              className={`py-2.5 px-3 rounded-xl text-xs font-mono font-bold border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer flex items-center justify-center gap-1.5 ${
                requestType === 'HAZARD_REPORT'
                  ? 'bg-rose-600 text-white border-rose-400'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
              }`}
            >
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              <span>Report Hazard</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* One-Click Hub Presets */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-mono text-slate-300 uppercase block">
                Quick-Fill Relief Location
              </span>
              <div className="flex flex-wrap gap-1.5">
                {hubs.slice(0, 4).map((hub) => (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() => handleSelectPresetHub(hub.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                      selectedHubId === hub.id
                        ? 'bg-cyan-950 text-cyan-200 border-cyan-500'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {hub.id.replace('HUB-', '')}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="user-requester-name"
                  className="text-[11px] font-mono text-slate-300 block mb-1"
                >
                  Coordinator / Reporter Name
                </label>
                <input
                  id="user-requester-name"
                  type="text"
                  required
                  value={requesterName}
                  onChange={(e) => setRequesterName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                />
              </div>

              <div>
                <label
                  htmlFor="user-urgency"
                  className="text-[11px] font-mono text-slate-300 block mb-1"
                >
                  Urgency Level
                </label>
                <select
                  id="user-urgency"
                  value={urgency}
                  onChange={(e) =>
                    setUrgency(e.target.value as 'CRITICAL' | 'HIGH' | 'MODERATE')
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                >
                  <option value="CRITICAL">CRITICAL (Life-Safety / Cold-Chain)</option>
                  <option value="HIGH">HIGH (Immediate Evacuation Camp)</option>
                  <option value="MODERATE">MODERATE (Scheduled Replenishment)</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="user-location-label"
                className="text-[11px] font-mono text-slate-300 block mb-1"
              >
                Hub / Corridor Location Name
              </label>
              <input
                id="user-location-label"
                type="text"
                required
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="user-lat"
                  className="text-[11px] font-mono text-slate-300 block mb-1"
                >
                  Latitude
                </label>
                <input
                  id="user-lat"
                  type="number"
                  step="0.001"
                  required
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                />
              </div>
              <div>
                <label
                  htmlFor="user-lng"
                  className="text-[11px] font-mono text-slate-300 block mb-1"
                >
                  Longitude
                </label>
                <input
                  id="user-lng"
                  type="number"
                  step="0.001"
                  required
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                />
              </div>
            </div>

            {requestType === 'SUPPLY_REQUEST' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="user-supply-category"
                    className="text-[11px] font-mono text-slate-300 block mb-1"
                  >
                    Supply Category
                  </label>
                  <select
                    id="user-supply-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SupplyCategory)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  >
                    {SUPPLY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {SUPPLY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="user-supply-qty"
                    className="text-[11px] font-mono text-slate-300 block mb-1"
                  >
                    Quantity Requested
                  </label>
                  <input
                    id="user-supply-qty"
                    type="number"
                    min={1}
                    max={20000}
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="user-hazard-type"
                  className="text-[11px] font-mono text-slate-300 block mb-1"
                >
                  Hazard Classification
                </label>
                <select
                  id="user-hazard-type"
                  value={hazardType}
                  onChange={(e) =>
                    setHazardType(e.target.value as WeatherHazardZone['type'])
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                >
                  <option value="FLOOD">Flooded Road / Surge</option>
                  <option value="LANDSLIDE">Landslide / Slope Failure</option>
                  <option value="ROAD_COLLAPSE">Bridge Damage / Road Collapse</option>
                  <option value="SEVERE_STORM">Severe Wind / Power Hazard</option>
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor="user-request-notes"
                className="text-[11px] font-mono text-slate-300 block mb-1"
              >
                Situational Notes
              </label>
              <textarea
                id="user-request-notes"
                rows={2}
                required
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>

            {/* Upgrade 2: Attach Field Photo (Gemini Multimodal Vision Scan) */}
            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-bold text-cyan-200 flex items-center gap-1.5 uppercase">
                  <Camera className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                  <span>Attach Field Photo (AI Road/Hazard Scan)</span>
                </span>
                {visionLoading && (
                  <Loader2 className="w-3.5 h-3.5 text-cyan-300 animate-spin" aria-hidden="true" />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="user-vision-upload"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono font-bold text-slate-200 cursor-pointer focus-within:ring-2 focus-within:ring-cyan-400"
                >
                  <Upload className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                  <span>Upload Road Photo</span>
                  <input
                    id="user-vision-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoFileChange}
                    className="sr-only"
                  />
                </label>

                <button
                  type="button"
                  disabled={visionLoading}
                  onClick={() => void runVisionScan({ presetId: 'FLOODED_CAUSEWAY' })}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-500/50 text-[10px] font-mono font-bold text-rose-200 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
                >
                  Flooded Causeway Photo
                </button>

                <button
                  type="button"
                  disabled={visionLoading}
                  onClick={() => void runVisionScan({ presetId: 'BLOCKED_DEBRIS' })}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-950/80 hover:bg-amber-900 border border-amber-500/50 text-[10px] font-mono font-bold text-amber-200 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
                >
                  Blocked Highway Debris Photo
                </button>
              </div>

              {visionResult && (
                <div
                  aria-label="AI Vision Road Assessment Result"
                  className="p-2.5 rounded-xl bg-slate-900 border border-cyan-500/40 text-[11px] font-mono space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-bold text-white">
                      {visionResult.hazardType} · {visionResult.severity}
                    </span>
                    <span className="text-[10px] text-cyan-300">
                      {Math.round(visionResult.confidence * 100)}% conf · {visionResult.source}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[10px] text-slate-300">
                    <span>
                      Heavy Truck Passable:{' '}
                      <strong
                        className={
                          visionResult.passableForHeavyTruck
                            ? 'text-emerald-300'
                            : 'text-rose-300'
                        }
                      >
                        {visionResult.passableForHeavyTruck ? 'YES' : 'NO'}
                      </strong>
                    </span>
                    <span>· Water Depth: {visionResult.estimatedWaterDepthCm} cm</span>
                    <span>· Recommended: {visionResult.recommendedVehicleType}</span>
                  </div>
                  <p className="text-[11px] text-slate-200 leading-snug">
                    {visionResult.tacticalSummary}
                  </p>
                </div>
              )}
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-950/90 border border-rose-500/60 text-rose-200 text-xs font-mono"
              >
                {formError}
              </div>
            )}

            {submitBanner && (
              <div
                role="status"
                className="p-3 rounded-xl bg-emerald-950/90 border border-emerald-500/60 text-emerald-200 text-xs font-mono flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{submitBanner}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className={`w-full py-3 px-4 rounded-xl font-mono font-bold text-xs uppercase tracking-wider text-white flex items-center justify-center gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer ${
                requestType === 'SUPPLY_REQUEST'
                  ? 'bg-cyan-600 hover:bg-cyan-500'
                  : 'bg-rose-600 hover:bg-rose-500'
              }`}
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>
                {isSubmitting
                  ? 'Synchronizing Swarm Dispatch...'
                  : requestType === 'SUPPLY_REQUEST'
                  ? 'Submit Supply Request to Swarm'
                  : 'Broadcast Hazard & Reroute Convoys'}
              </span>
            </button>
          </form>
        </section>

        {/* Right: Live Order & Convoy Tracker + Mini Live Map Preview */}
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
              <p className="text-[11px] font-mono text-slate-400">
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
                onChange={(e) => setTrackingQuery(e.target.value)}
                placeholder="Track ID (e.g. ORD-SWM-1001)"
                className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>
          </div>

          {/* Clickable Tracking ID Pills */}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick select active tracking order">
            {orders.slice(0, 6).map((ord) => (
              <button
                key={ord.id}
                type="button"
                onClick={() => setTrackingQuery(ord.id)}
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
              {/* 5-Stage Progress Timeline */}
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono">
                    <span className="text-xs font-black text-cyan-300">{trackedOrder.id}</span>
                    <span className="mx-2 text-slate-600">·</span>
                    <span className="text-xs text-white font-bold">
                      {trackedHub?.name ?? trackedOrder.hubId}
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-500/50 text-emerald-200 text-[10px] font-mono font-bold">
                    {trackedOrder.status}
                  </span>
                </div>

                <ol className="grid grid-cols-1 sm:grid-cols-5 gap-2" aria-label="Order fulfillment milestones">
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
                    <strong className="text-cyan-300">Swarm Route Note:</strong> {trackedOrder.reasoning}
                  </p>
                )}
              </div>

              {/* Mini Live Map Preview showing vehicle approaching hub */}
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
                  <LiveResponseMap
                    selectedCity={{
                      id: 'tracker-focus',
                      name: trackedHub?.name ?? 'Hyderabad Metro',
                      center: trackedHub
                        ? [trackedHub.lng, trackedHub.lat]
                        : CITIES_DATA[0].center,
                      zoom: 11.4,
                      regionLabel: 'Convoy Approach Preview',
                    }}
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
                    onStyleModeChange={setMiniStyleMode}
                    onSelectHub={() => undefined}
                    onSelectSupplier={() => undefined}
                    onSelectVehicle={() => undefined}
                    compactControls={true}
                  />
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
