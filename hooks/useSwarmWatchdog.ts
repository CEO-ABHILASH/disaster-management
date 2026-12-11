'use client';

import { MutableRefObject, useCallback, useEffect, useRef, useState } from 'react';
import {
  runAutonomousWatchdogSweep,
  WatchdogSweepOutcome,
} from '@/lib/agents/watchdog';
import { WATCHDOG_SWEEP_SECONDS, WATCHDOG_TICK_MS } from '@/lib/constants';
import {
  LogisticsVehicle,
  ReliefHub,
  ReliefOrder,
  WeatherHazardZone,
} from '@/types';

export interface WatchdogSnapshot {
  vehicles: LogisticsVehicle[];
  orders: ReliefOrder[];
  hubs: ReliefHub[];
  hazards: WeatherHazardZone[];
}

export interface UseSwarmWatchdogOptions {
  autoSwarmActive: boolean;
  isOffline: boolean;
  isSwarmRunning: boolean;
  stateRef: MutableRefObject<WatchdogSnapshot>;
  onSweepReroute: (sweep: WatchdogSweepOutcome) => void;
  onTriggerDispatch: () => void;
  intervalSeconds?: number;
}

/**
 * Custom React hook encapsulating the continuous 15-second autonomous watchdog sweep
 * across active corridors and unfulfilled CRITICAL hub deficits.
 */
export function useSwarmWatchdog({
  autoSwarmActive,
  isOffline,
  isSwarmRunning,
  stateRef,
  onSweepReroute,
  onTriggerDispatch,
  intervalSeconds = WATCHDOG_SWEEP_SECONDS,
}: UseSwarmWatchdogOptions) {
  const [watchdogCountdownSec, setWatchdogCountdownSec] =
    useState<number>(intervalSeconds);
  const watchdogSecRef = useRef<number>(intervalSeconds);

  const resetWatchdogCountdown = useCallback(() => {
    watchdogSecRef.current = intervalSeconds;
    setWatchdogCountdownSec(intervalSeconds);
  }, [intervalSeconds]);

  useEffect(() => {
    if (!autoSwarmActive || isOffline) return;

    const timer = setInterval(() => {
      const nextTick = watchdogSecRef.current - 1;
      if (nextTick > 0) {
        watchdogSecRef.current = nextTick;
        setWatchdogCountdownSec(nextTick);
        return;
      }

      watchdogSecRef.current = intervalSeconds;
      setWatchdogCountdownSec(intervalSeconds);

      const snapshot = stateRef.current;
      const sweep = runAutonomousWatchdogSweep({
        vehicles: snapshot.vehicles,
        orders: snapshot.orders,
        hubs: snapshot.hubs,
        hazards: snapshot.hazards,
      });

      if (sweep.reroutedVehicleIds.length > 0) {
        onSweepReroute(sweep);
      }

      if (sweep.shouldTriggerDispatch && !isSwarmRunning) {
        onTriggerDispatch();
      }
    }, WATCHDOG_TICK_MS);

    return () => clearInterval(timer);
  }, [
    autoSwarmActive,
    isOffline,
    isSwarmRunning,
    intervalSeconds,
    stateRef,
    onSweepReroute,
    onTriggerDispatch,
  ]);

  return {
    watchdogCountdownSec,
    resetWatchdogCountdown,
  };
}
