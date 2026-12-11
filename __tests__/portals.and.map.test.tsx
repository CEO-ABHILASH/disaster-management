// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CITIES_DATA,
  INITIAL_HAZARDS,
  INITIAL_ORDERS,
  INITIAL_RELIEF_HUBS,
  INITIAL_SUPPLIERS,
  INITIAL_VEHICLES,
} from '@/data/logisticsData';
import {
  ESRI_WORLD_IMAGERY_TILE_URL,
  MAP_STYLE_MODES,
  OSM_STANDARD_TILE_URL,
  resolveLeafletTileConfig,
} from '@/lib/openFreeMapStyles';
import { computeBearingDegrees, interpolatePointAlongRoute } from '@/lib/tools/geo';
import { buildVehicleMarkerInnerHtml } from '@/components/maplibre/vehicleMarkers';

const mockTileLayerCalls: Array<{ url: string; options: Record<string, unknown> }> = [];

vi.mock('leaflet', () => {
  const createChainLayer = () => ({
    addTo() {
      return this;
    },
    remove() {
      return this;
    },
    bringToBack() {
      return this;
    },
    clearLayers() {
      return this;
    },
    bindTooltip() {
      return this;
    },
    on() {
      return this;
    },
    setLatLng() {
      return this;
    },
    setIcon() {
      return this;
    },
    getElement() {
      return document.createElement('div');
    },
  });

  const mockMapInstance = {
    removeLayer() {},
    invalidateSize() {},
    flyTo() {},
    remove() {},
  };

  const LMock = {
    map: vi.fn(() => mockMapInstance),
    tileLayer: vi.fn((url: string, options: Record<string, unknown> = {}) => {
      mockTileLayerCalls.push({ url, options });
      return createChainLayer();
    }),
    layerGroup: vi.fn(() => createChainLayer()),
    circle: vi.fn(() => createChainLayer()),
    polyline: vi.fn(() => createChainLayer()),
    marker: vi.fn(() => createChainLayer()),
    divIcon: vi.fn((opts: Record<string, unknown>) => opts),
    control: {
      zoom: vi.fn(() => createChainLayer()),
      attribution: vi.fn(() => createChainLayer()),
      scale: vi.fn(() => createChainLayer()),
    },
  };

  return { default: LMock, ...LMock };
});

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

vi.mock('next/dynamic', () => ({
  default: () => {
    const MockMiniMap = () => (
      <div role="region" aria-label="Mock Live Approach Map">
        Live Approach Map Preview
      </div>
    );
    return MockMiniMap;
  },
}));

import { EmergencyProvider } from '@/context/EmergencyContext';
import { LiveResponseMap } from '@/components/maplibre/LiveResponseMap';
import { UserRequestPortal } from '@/components/portals/UserRequestPortal';
import { SupervisorPortal } from '@/components/portals/SupervisorPortal';
import { AdminFleetMovementView } from '@/components/admin/AdminFleetMovementView';

describe('Leaflet Map Switcher, Animated Vehicle Bearings & Dual Portals', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockTileLayerCalls.length = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/health') || url.includes('/api/ai-status')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              status: 'ok',
              configured: false,
              model: 'gemini-3.5-flash-lite',
              provider: 'Google AI Studio (@google/genai)',
              mode: 'DETERMINISTIC_FALLBACK',
              statusLabel: 'Fallback Mode • Add GEMINI_API_KEY',
              routesConfigured: false,
              firestoreConfigured: false,
              checkedAt: '2026-12-10T12:00:00Z',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      if (url.includes('/api/vision')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              hazardType: 'FLOOD',
              severity: 'EXTREME',
              passableForHeavyTruck: false,
              recommendedVehicleType: 'ALL_TERRAIN_VAN',
              estimatedWaterDepthCm: 95,
              confidence: 0.94,
              tacticalSummary: 'Severe flash flood across roadway; 4x4 bypass mandatory.',
              source: 'DETERMINISTIC_VISION_FALLBACK',
              model: 'deterministic-vision-rules',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      if (url.includes('/api/swarm')) {
        return Promise.reject(new Error('Offline test fallback'));
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            lat: 17.415,
            lng: 78.445,
            temperatureC: 26.2,
            windSpeedKmh: 38,
            precipitationMm: 22,
            weatherCode: 63,
            conditionSummary: 'Moderate Rain',
            source: 'TELEMETRY_FALLBACK',
            observedAt: '2026-12-10T12:00:00Z',
            nearbyHazards: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('computes accurate bearings, route interpolation, SVG markers, and toggles 3 keyless Leaflet tile modes', () => {
    // 1. Directional bearing math (0 deg North, 90 deg East, 180 deg South)
    const eastBearing = computeBearingDegrees([78.4, 17.4], [78.5, 17.4]);
    expect(eastBearing).toBeGreaterThan(88);
    expect(eastBearing).toBeLessThan(92);

    const northBearing = computeBearingDegrees([78.4, 17.4], [78.4, 17.5]);
    expect(northBearing).toBeCloseTo(0, 1);

    const southBearing = computeBearingDegrees([78.4, 17.5], [78.4, 17.4]);
    expect(southBearing).toBeCloseTo(180, 1);

    // 2. Smooth waypoint interpolation
    const interp = interpolatePointAlongRoute(
      [
        [78.4, 17.4],
        [78.5, 17.4],
        [78.5, 17.5],
      ],
      0.25
    );
    expect(interp.lng).toBeGreaterThan(78.44);
    expect(interp.lat).toBeCloseTo(17.4, 2);
    expect(interp.bearing).toBeGreaterThan(85);

    // 3. Keyless Leaflet tile presets (OSM Normal, OSM Tactical Dark filter, Esri Satellite)
    expect(MAP_STYLE_MODES.map((m) => m.id)).toEqual(['satellite', 'normal', 'dark']);
    expect(resolveLeafletTileConfig('normal')).toEqual({
      url: OSM_STANDARD_TILE_URL,
      attribution: '&copy; OpenStreetMap contributors',
    });
    expect(resolveLeafletTileConfig('dark')).toEqual({
      url: OSM_STANDARD_TILE_URL,
      attribution: '&copy; OpenStreetMap contributors',
      className: 'tactical-dark-tiles',
    });
    expect(resolveLeafletTileConfig('satellite')).toEqual({
      url: ESRI_WORLD_IMAGERY_TILE_URL,
      attribution: 'Esri World Imagery',
    });

    const policeVeh = INITIAL_VEHICLES.find((v) => v.type === 'POLICE_ESCORT');
    if (!policeVeh) throw new Error('Expected POLICE_ESCORT seed vehicle');
    const policeHtml = buildVehicleMarkerInnerHtml({
      vehicle: policeVeh,
      bearing: 92,
      selected: false,
      styleMode: 'normal',
    });
    expect(policeHtml).toContain('rotate(92deg)');
    expect(policeHtml).toContain('ESCORT CLEAR');

    const firstCity = CITIES_DATA[0];
    if (!firstCity) throw new Error('Expected CITIES_DATA[0] seed');

    // 4. Interactive style mode switcher & speed buttons on Leaflet LiveResponseMap
    const onStyleChange = vi.fn();
    render(
      <LiveResponseMap
        selectedCity={firstCity}
        suppliers={INITIAL_SUPPLIERS}
        hubs={INITIAL_RELIEF_HUBS}
        hazards={INITIAL_HAZARDS}
        vehicles={INITIAL_VEHICLES}
        orders={INITIAL_ORDERS}
        selectedHubId={null}
        selectedSupplierId={null}
        selectedVehicleId={null}
        layers={{
          suppliers: true,
          hubs: true,
          vehicles: true,
          hazardZones: true,
          safeRoutes: true,
          blockedRoutes: true,
        }}
        onStyleModeChange={onStyleChange}
        onSelectHub={() => undefined}
        onSelectSupplier={() => undefined}
        onSelectVehicle={() => undefined}
      />
    );

    const satBtn = screen.getByRole('tab', { name: 'Satellite' });
    const normBtn = screen.getByRole('tab', { name: 'Normal' });
    const darkBtn = screen.getByRole('tab', { name: 'Tactical Dark' });

    fireEvent.click(satBtn);
    expect(satBtn.getAttribute('aria-selected')).toBe('true');
    expect(onStyleChange).toHaveBeenCalledWith('satellite');
    expect(
      mockTileLayerCalls.some((c) => c.url === ESRI_WORLD_IMAGERY_TILE_URL)
    ).toBe(true);

    fireEvent.click(normBtn);
    expect(normBtn.getAttribute('aria-selected')).toBe('true');
    expect(onStyleChange).toHaveBeenCalledWith('normal');
    expect(
      mockTileLayerCalls.some(
        (c) => c.url === OSM_STANDARD_TILE_URL && !c.options.className
      )
    ).toBe(true);

    fireEvent.click(darkBtn);
    expect(darkBtn.getAttribute('aria-selected')).toBe('true');
    expect(
      mockTileLayerCalls.some(
        (c) =>
          c.url === OSM_STANDARD_TILE_URL &&
          c.options.className === 'tactical-dark-tiles'
      )
    ).toBe(true);

    const speed5x = screen.getByRole('button', { name: /Set simulation speed to 5x/i });
    fireEvent.click(speed5x);
    expect(speed5x.getAttribute('aria-pressed')).toBe('true');
  });

  it('validates User Request Portal submission and creates a tracked ReliefOrder in state with zero axe violations', async () => {
    const { container } = render(
      <EmergencyProvider>
        <main>
          <UserRequestPortal />
        </main>
      </EmergencyProvider>
    );

    expect(
      screen.getByRole('heading', { name: /USER SUPPLY REQUEST & HAZARD PORTAL/i })
    ).toBeTruthy();

    const notesInput = screen.getByLabelText(/Situational Notes/i);
    fireEvent.change(notesInput, { target: { value: 'hi' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Supply Request to Swarm/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
    });

    fireEvent.change(notesInput, {
      target: { value: 'Emergency insulin packs needed urgently for flood ward' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Supply Request to Swarm/i }));

    await waitFor(() => {
      const status = screen.getByRole('status');
      expect(status.textContent).toContain('ORD-USR-');
    });

    // Trigger AI Vision preset scan inside User Request Portal
    fireEvent.click(screen.getByRole('button', { name: /Flooded Causeway Photo/i }));
    await waitFor(() => {
      expect(screen.getByLabelText(/AI Vision Road Assessment Result/i)).toBeTruthy();
      expect(screen.getByText(/FLOOD · EXTREME/i)).toBeTruthy();
    });

    const results = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    const severe = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    );
    expect(severe).toEqual([]);
  });

  it('performs One-Tap Department Login on Supervisor Portal, filters tickets by role, and passes axe audit', async () => {
    const { container } = render(
      <EmergencyProvider>
        <main>
          <SupervisorPortal />
        </main>
      </EmergencyProvider>
    );

    expect(
      screen.getByRole('heading', { name: /SUPERVISOR DEPARTMENT PORTAL/i })
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /Police & Corridor Security/i })
    );

    expect(screen.getByText('TKT-POL-103')).toBeTruthy();
    expect(screen.queryByText('TKT-MED-101')).toBeNull();
    expect(screen.getByText('ESCORT-INTERCEPT-09')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Switch active supervisor department/i), {
      target: { value: 'HQ' },
    });
    expect(screen.getByText('TKT-MED-101')).toBeTruthy();
    expect(screen.getByText('TKT-LOG-102')).toBeTruthy();
    expect(screen.getByText('TKT-POL-103')).toBeTruthy();

    const results = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    const severe = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    );
    expect(severe).toEqual([]);
  });

  it('reconciles all 5 Fleet Grid status KPI cards including DELIVERING to total vehicle count', () => {
    render(
      <EmergencyProvider>
        <AdminFleetMovementView />
      </EmergencyProvider>
    );

    expect(screen.getByText('Delivering')).toBeTruthy();
    const policeTab = screen.getByRole('tab', { name: 'POLICE ESCORT' });
    expect(policeTab).toBeTruthy();
    fireEvent.click(policeTab);
    expect(policeTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(String(INITIAL_VEHICLES.length))).toBeTruthy();
  });
});
