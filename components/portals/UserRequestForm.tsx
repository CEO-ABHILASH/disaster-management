'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  PackageCheck,
  Send,
} from 'lucide-react';
import {
  ReliefHub,
  SUPPLY_CATEGORIES,
  SUPPLY_LABELS,
  SupplyCategory,
  VisionHazardAssessment,
  VisionPresetId,
  WeatherHazardZone,
} from '@/types';
import { UserVisionScannerCard } from '@/components/portals/UserVisionScannerCard';

interface UserRequestFormProps {
  hubs: ReliefHub[];
  requestType: 'SUPPLY_REQUEST' | 'HAZARD_REPORT';
  onRequestTypeChange: (type: 'SUPPLY_REQUEST' | 'HAZARD_REPORT') => void;
  selectedHubId: string;
  onSelectPresetHub: (hubId: string) => void;
  requesterName: string;
  onRequesterNameChange: (val: string) => void;
  urgency: 'CRITICAL' | 'HIGH' | 'MODERATE';
  onUrgencyChange: (val: 'CRITICAL' | 'HIGH' | 'MODERATE') => void;
  locationLabel: string;
  onLocationLabelChange: (val: string) => void;
  lat: string;
  onLatChange: (val: string) => void;
  lng: string;
  onLngChange: (val: string) => void;
  category: SupplyCategory;
  onCategoryChange: (cat: SupplyCategory) => void;
  quantity: string;
  onQuantityChange: (val: string) => void;
  hazardType: WeatherHazardZone['type'];
  onHazardTypeChange: (val: WeatherHazardZone['type']) => void;
  notes: string;
  onNotesChange: (val: string) => void;
  visionLoading: boolean;
  visionResult: VisionHazardAssessment | null;
  onPhotoFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRunVisionPreset: (presetId: VisionPresetId) => void;
  formError: string | null;
  submitBanner: string | null;
  isSubmitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

/**
 * Validated citizen and field-coordinator intake form for supply requests and hazard reports.
 */
export const UserRequestForm: React.FC<UserRequestFormProps> = ({
  hubs,
  requestType,
  onRequestTypeChange,
  selectedHubId,
  onSelectPresetHub,
  requesterName,
  onRequesterNameChange,
  urgency,
  onUrgencyChange,
  locationLabel,
  onLocationLabelChange,
  lat,
  onLatChange,
  lng,
  onLngChange,
  category,
  onCategoryChange,
  quantity,
  onQuantityChange,
  hazardType,
  onHazardTypeChange,
  notes,
  onNotesChange,
  visionLoading,
  visionResult,
  onPhotoFileChange,
  onRunVisionPreset,
  formError,
  submitBanner,
  isSubmitting,
  onSubmit,
}) => {
  const hasError = Boolean(formError);
  const latInvalid = hasError && !Number.isFinite(Number(lat));
  const lngInvalid = hasError && !Number.isFinite(Number(lng));
  const qtyNum = Number(quantity);
  const qtyInvalid = hasError && (!Number.isFinite(qtyNum) || qtyNum < 1);

  return (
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

      <div
        role="group"
        aria-label="Request submission type"
        className="grid grid-cols-2 gap-2"
      >
        <button
          type="button"
          aria-pressed={requestType === 'SUPPLY_REQUEST'}
          onClick={() => onRequestTypeChange('SUPPLY_REQUEST')}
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
          onClick={() => onRequestTypeChange('HAZARD_REPORT')}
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

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <span className="text-[11px] font-mono text-slate-300 uppercase block">
            Quick-Fill Relief Location
          </span>
          <div className="flex flex-wrap gap-1.5">
            {hubs.slice(0, 4).map((hub) => (
              <button
                key={hub.id}
                type="button"
                onClick={() => onSelectPresetHub(hub.id)}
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
              aria-invalid={hasError && !requesterName.trim()}
              aria-describedby="user-requester-help"
              value={requesterName}
              onChange={(e) => onRequesterNameChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
            <span id="user-requester-help" className="sr-only">
              Name of relief camp coordinator or field responder submitting this entry.
            </span>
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
              aria-describedby="user-urgency-help"
              value={urgency}
              onChange={(e) =>
                onUrgencyChange(e.target.value as 'CRITICAL' | 'HIGH' | 'MODERATE')
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
            >
              <option value="CRITICAL">CRITICAL (Life-Safety / Cold-Chain)</option>
              <option value="HIGH">HIGH (Immediate Evacuation Camp)</option>
              <option value="MODERATE">MODERATE (Scheduled Replenishment)</option>
            </select>
            <span id="user-urgency-help" className="sr-only">
              Select dispatch priority tier.
            </span>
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
            aria-invalid={hasError && !locationLabel.trim()}
            aria-describedby="user-location-help"
            value={locationLabel}
            onChange={(e) => onLocationLabelChange(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
          />
          <span id="user-location-help" className="sr-only">
            Human-readable location or relief shelter name.
          </span>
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
              aria-invalid={latInvalid}
              aria-describedby="user-coords-help"
              value={lat}
              onChange={(e) => onLatChange(e.target.value)}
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
              aria-invalid={lngInvalid}
              aria-describedby="user-coords-help"
              value={lng}
              onChange={(e) => onLngChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
          </div>
          <span id="user-coords-help" className="sr-only">
            Decimal latitude and longitude coordinates for convoy routing.
          </span>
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
                aria-describedby="user-supply-help"
                value={category}
                onChange={(e) =>
                  onCategoryChange(e.target.value as SupplyCategory)
                }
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
                aria-invalid={qtyInvalid}
                aria-describedby="user-supply-help"
                value={quantity}
                onChange={(e) => onQuantityChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>
            <span id="user-supply-help" className="sr-only">
              Select relief supply type and unit quantity between 1 and 20000.
            </span>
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
              aria-describedby="user-hazard-help"
              value={hazardType}
              onChange={(e) =>
                onHazardTypeChange(e.target.value as WeatherHazardZone['type'])
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
            >
              <option value="FLOOD">Flooded Road / Surge</option>
              <option value="LANDSLIDE">Landslide / Slope Failure</option>
              <option value="ROAD_COLLAPSE">Bridge Damage / Road Collapse</option>
              <option value="SEVERE_STORM">Severe Wind / Power Hazard</option>
            </select>
            <span id="user-hazard-help" className="sr-only">
              Classification of field hazard affecting convoy safety.
            </span>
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
            aria-invalid={hasError && !notes.trim()}
            aria-describedby="user-notes-help"
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
          />
          <span id="user-notes-help" className="sr-only">
            Describe immediate constraints, cold-chain urgency, or access blockages.
          </span>
        </div>

        <UserVisionScannerCard
          visionLoading={visionLoading}
          visionResult={visionResult}
          hasError={hasError}
          onFileChange={onPhotoFileChange}
          onRunPreset={onRunVisionPreset}
        />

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
            <CheckCircle2
              className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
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
  );
};
