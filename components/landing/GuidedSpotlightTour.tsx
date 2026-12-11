'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';

interface TourStep {
  stepId: string;
  title: string;
  guidance: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    stepId: '1',
    title: 'Launch Live Swarm Console',
    guidance:
      'Open the 3-column command workspace with live flood rerouting, 4-agent Gemini reasoning, and guided crisis demos.',
  },
  {
    stepId: '2',
    title: 'User Request Portal',
    guidance:
      'Submit field relief supply deficits or upload road hazard imagery for Gemini Vision triage and convoy tracking.',
  },
  {
    stepId: '3',
    title: 'Supervisor Portal',
    guidance:
      'Use passwordless one-tap department logins across Medical, Logistics, and Police Escort desks to approve dispatches.',
  },
  {
    stepId: '4',
    title: 'Corridor Sentinel Radar',
    guidance:
      'Tracks active weather exclusions and convoy vectors live; hover any button to preview its operational pipeline.',
  },
];

interface GuidedSpotlightTourProps {
  isOpen: boolean;
  onClose: () => void;
  stepIndex: number;
  onStepChange: (index: number) => void;
}

/**
 * Non-blocking interactive spotlight tour sequentially highlighting primary landing controls.
 * Supports ArrowLeft/ArrowRight navigation and Escape dismissal.
 */
export const GuidedSpotlightTour: React.FC<GuidedSpotlightTourProps> = ({
  isOpen,
  onClose,
  stepIndex,
  onStepChange,
}) => {
  const [rect, setRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const currentStep = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0]!;

  const syncRect = useCallback(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const el = document.querySelector(`[data-tour-step="${currentStep.stepId}"]`);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({
      top: r.top - 6,
      left: r.left - 6,
      width: r.width + 12,
      height: r.height + 12,
    });
  }, [isOpen, currentStep.stepId]);

  useEffect(() => {
    if (!isOpen) {
      setRect(null);
      return;
    }
    syncRect();
    window.addEventListener('resize', syncRect);
    window.addEventListener('scroll', syncRect, true);
    return () => {
      window.removeEventListener('resize', syncRect);
      window.removeEventListener('scroll', syncRect, true);
    };
  }, [isOpen, syncRect]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        onStepChange(Math.min(TOUR_STEPS.length - 1, stepIndex + 1));
      } else if (e.key === 'ArrowLeft') {
        onStepChange(Math.max(0, stepIndex - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, onStepChange, stepIndex]);

  if (!isOpen) return null;

  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 800;
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const cardTop = rect
    ? Math.min(Math.max(16, rect.top + rect.height + 14), Math.max(16, viewportH - 220))
    : 84;
  const cardLeft = rect
    ? Math.min(Math.max(16, rect.left), Math.max(16, viewportW - 356))
    : 24;

  return (
    <>
      {rect && rect.width > 12 && rect.height > 12 && (
        <div
          aria-hidden="true"
          style={{
            top: `${rect.top}px`,
            left: `${rect.left}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
          }}
          className="fixed z-40 rounded-2xl border-2 border-cyan-300 shadow-[0_0_28px_rgba(34,211,238,0.65)] pointer-events-none animate-pulse motion-reduce:animate-none transition-all duration-200"
        />
      )}

      <div
        role="dialog"
        aria-modal="false"
        aria-labelledby="spotlight-tour-heading"
        aria-live="polite"
        style={{ top: `${cardTop}px`, left: `${cardLeft}px` }}
        className="fixed z-50 w-[332px] max-w-[calc(100vw-2rem)] bg-slate-950/95 backdrop-blur-md border border-cyan-500/60 rounded-2xl p-4 shadow-2xl space-y-3 font-mono text-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-cyan-300 uppercase">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Guide {stepIndex + 1} of {TOUR_STEPS.length}
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Interactive Guide (Esc)"
            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-1">
          <h2 id="spotlight-tour-heading" className="text-sm font-black text-white">
            {currentStep.title}
          </h2>
          <p className="text-[11px] font-sans text-slate-200 leading-relaxed">
            {currentStep.guidance}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => onStepChange(Math.max(0, stepIndex - 1))}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-[11px] font-bold text-slate-200 flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Previous</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
          >
            Done (Esc)
          </button>

          <button
            type="button"
            onClick={() =>
              stepIndex >= TOUR_STEPS.length - 1
                ? onClose()
                : onStepChange(stepIndex + 1)
            }
            className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
          >
            <span>{stepIndex >= TOUR_STEPS.length - 1 ? 'Finish' : 'Next'}</span>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </>
  );
};
