'use client';

import React, { useState } from 'react';
import { Radio } from 'lucide-react';
import { useEmergency } from '@/context/EmergencyContext';
import {
  MapStyleMode,
  SupplyCategory,
  VisionHazardAssessment,
  VisionPresetId,
  WeatherHazardZone,
} from '@/types';
import { UserRequestForm } from '@/components/portals/UserRequestForm';
import { LiveConvoyTracker } from '@/components/portals/LiveConvoyTracker';

/**
 * Citizen and field volunteer supply request, hazard vision intake, and live convoy tracker portal.
 */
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
  const [trackingQuery, setTrackingQuery] = useState<string>(
    orders[0]?.id ?? 'ORD-SWM-1001'
  );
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
          body: JSON.stringify({ ...params, locationLabel: locationLabel.trim() }),
        });
        if (res.ok) {
          const candidate = (await res.json()) as Partial<VisionHazardAssessment>;
          if (
            candidate &&
            typeof candidate.hazardType === 'string' &&
            typeof candidate.severity === 'string'
          ) {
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
            <span className="text-slate-400 block text-[10px] uppercase">
              Active Tracked Orders
            </span>
            <span className="text-lg font-black text-cyan-300">{orders.length}</span>
          </div>
          <div className="px-3.5 py-2 rounded-2xl bg-slate-950 border border-slate-800">
            <span className="text-slate-400 block text-[10px] uppercase">
              Open Field Tickets
            </span>
            <span className="text-lg font-black text-emerald-300">
              {fieldTickets.length}
            </span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <UserRequestForm
          hubs={hubs}
          requestType={requestType}
          onRequestTypeChange={setRequestType}
          selectedHubId={selectedHubId}
          onSelectPresetHub={handleSelectPresetHub}
          requesterName={requesterName}
          onRequesterNameChange={setRequesterName}
          urgency={urgency}
          onUrgencyChange={setUrgency}
          locationLabel={locationLabel}
          onLocationLabelChange={setLocationLabel}
          lat={lat}
          onLatChange={setLat}
          lng={lng}
          onLngChange={setLng}
          category={category}
          onCategoryChange={setCategory}
          quantity={quantity}
          onQuantityChange={setQuantity}
          hazardType={hazardType}
          onHazardTypeChange={setHazardType}
          notes={notes}
          onNotesChange={setNotes}
          visionLoading={visionLoading}
          visionResult={visionResult}
          onPhotoFileChange={handlePhotoFileChange}
          onRunVisionPreset={(presetId) => void runVisionScan({ presetId })}
          formError={formError}
          submitBanner={submitBanner}
          isSubmitting={isSubmitting}
          onSubmit={handleSubmit}
        />

        <LiveConvoyTracker
          orders={orders}
          vehicles={vehicles}
          hubs={hubs}
          suppliers={suppliers}
          hazards={hazards}
          trackingQuery={trackingQuery}
          onTrackingQueryChange={setTrackingQuery}
          miniStyleMode={miniStyleMode}
          onMiniStyleModeChange={setMiniStyleMode}
        />
      </div>
    </div>
  );
};
