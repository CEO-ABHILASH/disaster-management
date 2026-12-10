'use client';

import React from 'react';
import { Camera, Loader2, Upload } from 'lucide-react';
import { VisionHazardAssessment, VisionPresetId } from '@/types';

interface UserVisionScannerCardProps {
  visionLoading: boolean;
  visionResult: VisionHazardAssessment | null;
  hasError: boolean;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRunPreset: (presetId: VisionPresetId) => void;
}

/**
 * Gemini Multimodal Vision field road-damage scanner card for the User Portal.
 */
export const UserVisionScannerCard: React.FC<UserVisionScannerCardProps> = ({
  visionLoading,
  visionResult,
  hasError,
  onFileChange,
  onRunPreset,
}) => {
  return (
    <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-mono font-bold text-cyan-200 flex items-center gap-1.5 uppercase">
          <Camera className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
          <span>Attach Field Photo (AI Road/Hazard Scan)</span>
        </span>
        {visionLoading && (
          <Loader2
            className="w-3.5 h-3.5 text-cyan-300 animate-spin"
            aria-hidden="true"
          />
        )}
      </div>

      <p id="vision-scan-help" className="sr-only">
        Upload a JPG, PNG, or WebP road photo under 2.2 megabytes, or trigger a preset disaster sample for AI road passability analysis.
      </p>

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
            aria-invalid={hasError}
            aria-describedby="vision-scan-help"
            onChange={onFileChange}
            className="sr-only"
          />
        </label>

        <button
          type="button"
          disabled={visionLoading}
          onClick={() => onRunPreset('FLOODED_CAUSEWAY')}
          className="px-2.5 py-1.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-500/50 text-[10px] font-mono font-bold text-rose-200 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
        >
          Flooded Causeway Photo
        </button>

        <button
          type="button"
          disabled={visionLoading}
          onClick={() => onRunPreset('BLOCKED_DEBRIS')}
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
              {Math.round(visionResult.confidence * 100)}% conf ·{' '}
              {visionResult.source}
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
  );
};
