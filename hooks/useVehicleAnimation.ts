'use client';

import { MutableRefObject, useEffect, useRef } from 'react';
import type L from 'leaflet';
import { interpolatePointAlongRoute } from '@/lib/tools/geo';
import { LogisticsVehicle } from '@/types';

export interface UseVehicleAnimationOptions {
  mapLoaded: boolean;
  isSimPlaying: boolean;
  simSpeed: 1 | 2 | 5;
  showVehicles: boolean;
  vehiclesRef: MutableRefObject<LogisticsVehicle[]>;
  vehicleMarkersRef: MutableRefObject<Map<string, L.Marker>>;
  routeProgressRef: MutableRefObject<Record<string, number>>;
  arrivedDispatchedRef: MutableRefObject<Set<string>>;
  onVehicleArriveRef: MutableRefObject<((vehicleId: string) => void) | undefined>;
}

/**
 * Animates Leaflet vehicle markers along active safe routes using requestAnimationFrame,
 * updating directional SVG bearings and triggering closed-loop arrival transitions cleanly.
 */
export function useVehicleAnimation({
  mapLoaded,
  isSimPlaying,
  simSpeed,
  showVehicles,
  vehiclesRef,
  vehicleMarkersRef,
  routeProgressRef,
  arrivedDispatchedRef,
  onVehicleArriveRef,
}: UseVehicleAnimationOptions): void {
  const lastFrameTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!mapLoaded || !isSimPlaying || !showVehicles) return;

    let frameId = 0;
    lastFrameTimeRef.current = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastFrameTimeRef.current) / 1000);
      lastFrameTimeRef.current = now;

      vehiclesRef.current.forEach((veh) => {
        if (
          (veh.status !== 'EN_ROUTE' && veh.status !== 'REROUTING') ||
          veh.currentRoute.length < 2
        ) {
          return;
        }
        const marker = vehicleMarkersRef.current.get(veh.id);
        if (!marker) return;

        const baseRate = veh.type === 'POLICE_ESCORT' ? 0.055 : 0.038;
        const currentProg = routeProgressRef.current[veh.id] ?? 0;
        const rawNext = currentProg + dtSec * baseRate * simSpeed;
        const arrivalToken = `${veh.id}:${veh.assignedOrderId ?? 'NONE'}`;

        let nextProg = rawNext;
        if (rawNext >= 1) {
          if (
            onVehicleArriveRef.current &&
            veh.assignedOrderId &&
            veh.type !== 'POLICE_ESCORT' &&
            !arrivedDispatchedRef.current.has(arrivalToken)
          ) {
            arrivedDispatchedRef.current.add(arrivalToken);
            nextProg = 0;
            routeProgressRef.current[veh.id] = 0;
            onVehicleArriveRef.current(veh.id);
          } else {
            nextProg = rawNext % 1;
            routeProgressRef.current[veh.id] = nextProg;
          }
        } else {
          routeProgressRef.current[veh.id] = nextProg;
        }

        const pos = interpolatePointAlongRoute(veh.currentRoute, nextProg);
        marker.setLatLng([pos.lat, pos.lng]);

        const rotator = marker
          .getElement?.()
          ?.querySelector('.resqai-vehicle-rotator') as HTMLElement | null;
        if (rotator) {
          rotator.style.transform = `rotate(${pos.bearing}deg)`;
        }
      });

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [
    mapLoaded,
    isSimPlaying,
    simSpeed,
    showVehicles,
    vehiclesRef,
    vehicleMarkersRef,
    routeProgressRef,
    arrivedDispatchedRef,
    onVehicleArriveRef,
  ]);
}
