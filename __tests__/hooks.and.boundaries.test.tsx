// @vitest-environment jsdom
import React, { useRef } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MapErrorBoundary } from '@/components/map/MapErrorBoundary';
import {
  INITIAL_HAZARDS,
  INITIAL_ORDERS,
  INITIAL_RELIEF_HUBS,
  INITIAL_VEHICLES,
} from '@/data/logisticsData';
import { useCrisisDemo } from '@/hooks/useCrisisDemo';
import { useSwarmWatchdog } from '@/hooks/useSwarmWatchdog';
import {
  API_RATE_LIMITS,
  COLD_CHAIN_SAFE_TEMP_RANGE_C,
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_ZOOM,
  GUIDED_DEMO_TIMINGS_MS,
  MIN_SAFE_CORRIDOR_SCORE,
  WATCHDOG_SWEEP_SECONDS,
} from '@/lib/constants';
import { logger } from '@/lib/logger';
import {
  clearPersistedSwarmState,
  loadPersistedSwarmState,
  savePersistedSwarmState,
} from '@/lib/storage';
import { LogisticsVehicle, ReliefHub, ReliefOrder, WeatherHazardZone } from '@/types';

describe('Constants, Logger, Storage, Custom Hooks & MapErrorBoundary', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('exposes consistent domain constants and suppresses noisy logs in Vitest test mode', () => {
    expect(DEFAULT_MAP_CENTER).toEqual([78.4867, 17.385]);
    expect(DEFAULT_MAP_ZOOM).toBeCloseTo(11.4, 1);
    expect(WATCHDOG_SWEEP_SECONDS).toBe(15);
    expect(COLD_CHAIN_SAFE_TEMP_RANGE_C.min).toBe(2.0);
    expect(COLD_CHAIN_SAFE_TEMP_RANGE_C.max).toBe(8.0);
    expect(MIN_SAFE_CORRIDOR_SCORE).toBe(75);
    expect(API_RATE_LIMITS.vision).toBe(15);
    expect(GUIDED_DEMO_TIMINGS_MS.completeAt).toBe(20000);

    const warnSpy = vi.spyOn(console, 'warn');
    const errorSpy = vi.spyOn(console, 'error');
    logger.warn('Suppressed test warning', new Error('sample'));
    logger.error('Suppressed test error', new Error('sample'));
    expect(warnSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('persists, hydrates, and clears interactive orders, tickets, and hazards in localStorage', () => {
    expect(loadPersistedSwarmState().orders).toBeUndefined();

    savePersistedSwarmState({
      orders: INITIAL_ORDERS,
      hazards: INITIAL_HAZARDS,
      hubs: INITIAL_RELIEF_HUBS,
      vehicles: INITIAL_VEHICLES,
    });

    const loaded = loadPersistedSwarmState();
    expect(loaded.orders?.length).toBe(INITIAL_ORDERS.length);
    expect(loaded.hazards?.length).toBe(INITIAL_HAZARDS.length);

    clearPersistedSwarmState();
    expect(loadPersistedSwarmState().orders).toBeUndefined();
  });

  it('runs useSwarmWatchdog 15s countdown sweep and triggers ROUTE_VETO reroute cleanly', () => {
    const hazard: WeatherHazardZone = {
      id: 'HAZ-HK-01',
      type: 'FLOOD',
      severity: 'EXTREME',
      lat: 17.4,
      lng: 78.45,
      radiusKm: 2.0,
      windSpeedKmh: 75,
      precipitationMm: 100,
      advisory: 'Blocked road',
    };
    const veh: LogisticsVehicle = {
      id: 'VEH-HK-1',
      callsign: 'HOOK-TRUCK-1',
      type: 'ALL_TERRAIN_VAN',
      lat: 17.4,
      lng: 78.38,
      status: 'EN_ROUTE',
      capacityUnits: 2000,
      assignedOrderId: 'ORD-HK-1',
      currentRoute: [
        [78.38, 17.4],
        [78.52, 17.4],
      ],
      etaMinutes: 12,
    };
    const hub: ReliefHub = {
      id: 'HUB-HK-1',
      name: 'Hook Test Hub',
      lat: 17.4,
      lng: 78.52,
      urgency: 'CRITICAL',
      populationAffected: 1000,
      requiredSupplies: {
        WATER: 500,
        FOOD_RATIONS: 100,
        MEDICAL_KITS: 0,
        GENERATORS: 0,
        FUEL: 0,
      },
    };
    const unfulfilledHub: ReliefHub = {
      id: 'HUB-HK-2',
      name: 'Unserved Critical Hub',
      lat: 17.42,
      lng: 78.55,
      urgency: 'CRITICAL',
      populationAffected: 1400,
      requiredSupplies: {
        WATER: 900,
        FOOD_RATIONS: 200,
        MEDICAL_KITS: 0,
        GENERATORS: 0,
        FUEL: 0,
      },
    };
    const idleVeh: LogisticsVehicle = {
      id: 'VEH-HK-IDLE',
      callsign: 'HOOK-IDLE-2',
      type: 'HEAVY_TRUCK',
      lat: 17.41,
      lng: 78.36,
      status: 'IDLE',
      capacityUnits: 3000,
      assignedOrderId: null,
      currentRoute: [],
      etaMinutes: 0,
    };
    const order: ReliefOrder = {
      id: 'ORD-HK-1',
      supplierId: 'SUP-1',
      hubId: 'HUB-HK-1',
      vehicleId: 'VEH-HK-1',
      items: { WATER: 300 },
      status: 'IN_TRANSIT',
      routeSafetyScore: 90,
      createdAt: '2026-12-10T10:00:00Z',
      isColdChain: false,
      spoilageMinutesRemaining: 120,
    };

    const onSweepReroute = vi.fn();
    const onTriggerDispatch = vi.fn();

    const { result, unmount } = renderHook(() => {
      const stateRef = useRef({
        vehicles: [veh, idleVeh],
        orders: [order],
        hubs: [hub, unfulfilledHub],
        hazards: [hazard],
      });
      return useSwarmWatchdog({
        autoSwarmActive: true,
        isOffline: false,
        isSwarmRunning: false,
        stateRef,
        onSweepReroute,
        onTriggerDispatch,
        intervalSeconds: 3,
      });
    });

    expect(result.current.watchdogCountdownSec).toBe(3);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.watchdogCountdownSec).toBe(2);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(onSweepReroute).toHaveBeenCalledTimes(1);
    expect(onSweepReroute.mock.calls[0]?.[0]?.reroutedVehicleIds).toContain('VEH-HK-1');
    expect(onTriggerDispatch).toHaveBeenCalledTimes(1);
    expect(result.current.watchdogCountdownSec).toBe(3);

    unmount();
  });

  it('orchestrates the 20s Guided Crisis Demo steps and completion toast via useCrisisDemo', () => {
    const runSwarmCycle = vi.fn().mockResolvedValue(null);
    const onOpenReasoningDrawer = vi.fn();
    const onHighlightMedicalEscort = vi.fn();
    const onHighlightRerouting = vi.fn();

    const { result } = renderHook(() =>
      useCrisisDemo({
        runSwarmCycle,
        onOpenReasoningDrawer,
        onHighlightMedicalEscort,
        onHighlightRerouting,
      })
    );

    act(() => {
      result.current.startGuidedDemo();
    });

    expect(result.current.isDemoRunning).toBe(true);
    expect(runSwarmCycle).toHaveBeenCalledWith('FLASH_FLOOD_HIGHWAY');

    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(onOpenReasoningDrawer).toHaveBeenCalledTimes(1);
    expect(runSwarmCycle).toHaveBeenCalledWith('ROUTINE_CYCLE');

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onHighlightMedicalEscort).toHaveBeenCalledTimes(1);
    expect(runSwarmCycle).toHaveBeenCalledWith('CRITICAL_MEDICAL_SHORTAGE');

    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(onHighlightRerouting).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current.isDemoRunning).toBe(false);
    expect(result.current.demoToast).toContain('20s Crisis Demo Complete');
  });

  it('renders MapErrorBoundary fallback on Leaflet failure, recovers on Retry click, and passes axe audit', async () => {
    vi.useRealTimers();
    let shouldThrow = true;

    const ThrowingMapChild: React.FC = () => {
      if (shouldThrow) {
        throw new Error('Simulated WebGL / tile initialization failure');
      }
      return <div>Map Engine Restored</div>;
    };

    const { container } = render(
      <main>
        <MapErrorBoundary>
          <ThrowingMapChild />
        </MapErrorBoundary>
      </main>
    );

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText(/Map Telemetry Degraded/i)).toBeTruthy();

    const axeRes = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(axeRes.violations).toEqual([]);

    shouldThrow = false;
    fireEvent.click(screen.getByRole('button', { name: /Retry Map Engine/i }));
    expect(screen.getByText('Map Engine Restored')).toBeTruthy();
  });
});
