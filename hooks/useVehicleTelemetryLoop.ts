'use client';

import { Dispatch, MutableRefObject, SetStateAction, useEffect } from 'react';
import {
  COLD_CHAIN_DECAY_INTERVAL_MS,
  VEHICLE_STEP_INTERVAL_MS,
} from '@/lib/constants';
import { LogisticsVehicle, ReliefOrder } from '@/types';

interface UseVehicleTelemetryLoopOptions {
  isAutoMotionActive: boolean;
  setOrders: Dispatch<SetStateAction<ReliefOrder[]>>;
  setVehicles: Dispatch<SetStateAction<LogisticsVehicle[]>>;
  routeStepRef: MutableRefObject<Record<string, number>>;
}

/**
 * Custom React hook encapsulating real-time perishable cold-chain spoilage countdowns
 * and discrete fleet waypoint telemetry updates with clean interval teardowns.
 */
export function useVehicleTelemetryLoop({
  isAutoMotionActive,
  setOrders,
  setVehicles,
  routeStepRef,
}: UseVehicleTelemetryLoopOptions): void {
  useEffect(() => {
    if (!isAutoMotionActive) return;

    const decayTimer = setInterval(() => {
      setOrders((prevOrders) =>
        prevOrders.map((ord) => {
          if (
            !ord.isColdChain ||
            ord.status === 'DELIVERED' ||
            ord.status === 'REJECTED_BY_GUARDRAIL'
          ) {
            return ord;
          }
          const nextTtl = Math.max(1, ord.spoilageMinutesRemaining - 1);
          return { ...ord, spoilageMinutesRemaining: nextTtl };
        })
      );
    }, COLD_CHAIN_DECAY_INTERVAL_MS);

    return () => clearInterval(decayTimer);
  }, [isAutoMotionActive, setOrders]);

  useEffect(() => {
    if (!isAutoMotionActive) return;

    const motionTimer = setInterval(() => {
      setVehicles((prev) =>
        prev.map((veh) => {
          if (
            (veh.status !== 'EN_ROUTE' && veh.status !== 'REROUTING') ||
            veh.currentRoute.length < 2
          ) {
            return veh;
          }

          const currentStep = routeStepRef.current[veh.id] ?? 0;
          const totalSegments = veh.currentRoute.length - 1;
          const nextStep = (currentStep + 0.22) % totalSegments;
          routeStepRef.current[veh.id] = nextStep;

          const segIdx = Math.floor(nextStep);
          const t = nextStep - segIdx;
          const p1 = veh.currentRoute[segIdx];
          const p2 =
            veh.currentRoute[Math.min(segIdx + 1, veh.currentRoute.length - 1)];
          if (!p1 || !p2) return veh;

          return {
            ...veh,
            lat: Number((p1[1] + (p2[1] - p1[1]) * t).toFixed(5)),
            lng: Number((p1[0] + (p2[0] - p1[0]) * t).toFixed(5)),
          };
        })
      );
    }, VEHICLE_STEP_INTERVAL_MS);

    return () => clearInterval(motionTimer);
  }, [isAutoMotionActive, routeStepRef, setVehicles]);
}
