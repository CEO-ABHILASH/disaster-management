'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { GUIDED_DEMO_TIMINGS_MS } from '@/lib/constants';
import { SwarmCycleResult, SwarmScenarioEvent } from '@/types';

export interface UseCrisisDemoOptions {
  runSwarmCycle: (
    scenarioEvent?: SwarmScenarioEvent
  ) => Promise<SwarmCycleResult | null>;
  onOpenReasoningDrawer?: () => void;
  onHighlightMedicalEscort?: () => void;
  onHighlightRerouting?: () => void;
}

/**
 * Custom React hook orchestrating the 1-click guided 20-second Crisis Demo showcase:
 * Flash Flood -> 4-Agent Swarm Reasoning -> Cold-Chain + Escort Dispatch -> Live Rerouting Toast.
 */
export function useCrisisDemo({
  runSwarmCycle,
  onOpenReasoningDrawer,
  onHighlightMedicalEscort,
  onHighlightRerouting,
}: UseCrisisDemoOptions) {
  const [isDemoRunning, setIsDemoRunning] = useState(false);
  const [demoStageText, setDemoStageText] = useState<string | null>(null);
  const [demoToast, setDemoToast] = useState<string | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
  }, []);

  const stopGuidedDemo = useCallback(() => {
    clearTimers();
    setIsDemoRunning(false);
    setDemoStageText(null);
  }, [clearTimers]);

  const startGuidedDemo = useCallback(() => {
    clearTimers();
    setIsDemoRunning(true);
    setDemoToast(null);
    setDemoStageText('Step 1/4 (0s): Injecting Flash Flood on primary corridor...');
    void runSwarmCycle('FLASH_FLOOD_HIGHWAY');

    const t2 = setTimeout(() => {
      setDemoStageText(
        'Step 2/4 (4s): Running 4-Agent Gemini Swarm & ROUTE_VETO audit...'
      );
      onOpenReasoningDrawer?.();
      void runSwarmCycle('ROUTINE_CYCLE');
    }, GUIDED_DEMO_TIMINGS_MS.stepSwarmAt);

    const t3 = setTimeout(() => {
      setDemoStageText(
        'Step 3/4 (9s): Cold-Chain Medical Emergency + Police Escort dispatch...'
      );
      onHighlightMedicalEscort?.();
      void runSwarmCycle('CRITICAL_MEDICAL_SHORTAGE');
    }, GUIDED_DEMO_TIMINGS_MS.stepMedicalAt);

    const t4 = setTimeout(() => {
      setDemoStageText(
        'Step 4/4 (15s): Highlighting safe detour trajectories across active convoys...'
      );
      onHighlightRerouting?.();
    }, GUIDED_DEMO_TIMINGS_MS.stepRerouteHighlightAt);

    const t5 = setTimeout(() => {
      setIsDemoRunning(false);
      setDemoStageText(null);
      setDemoToast(
        '20s Crisis Demo Complete — Flood Detours, Cold-Chain TTL & Police Escort Verified.'
      );
    }, GUIDED_DEMO_TIMINGS_MS.completeAt);

    timersRef.current = [t2, t3, t4, t5];
  }, [
    clearTimers,
    runSwarmCycle,
    onOpenReasoningDrawer,
    onHighlightMedicalEscort,
    onHighlightRerouting,
  ]);

  const dismissDemoToast = useCallback(() => setDemoToast(null), []);

  useEffect(() => clearTimers, [clearTimers]);

  return {
    isDemoRunning,
    demoStageText,
    demoToast,
    startGuidedDemo,
    stopGuidedDemo,
    dismissDemoToast,
  };
}
