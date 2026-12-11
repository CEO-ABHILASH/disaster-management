'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Compass,
  Crosshair,
  Gauge,
  Globe,
  Map as MapIcon,
  Moon,
  Pause,
  Play,
} from 'lucide-react';
import { useVehicleAnimation } from '@/hooks/useVehicleAnimation';
import {
  DEFAULT_MAP_STYLE_MODE,
  MAP_STYLE_MODES,
  resolveLeafletTileConfig,
} from '@/lib/openFreeMapStyles';
import {
  CityPreset,
  LogisticsVehicle,
  MapStyleMode,
  ReliefHub,
  ReliefOrder,
  SupplierWarehouse,
  WeatherHazardZone,
} from '@/types';
import { MapLayerState } from './MapLayerControl';
import {
  syncBlockedRoutesLayer,
  syncHazardLayer,
  syncHubMarkers,
  syncSafeRoutesLayer,
  syncSupplierMarkers,
  syncVehicleMarkers,
} from './leafletSync';
import { SelectedEntityCard } from './SelectedEntityCard';

interface LiveResponseMapProps {
  selectedCity: CityPreset;
  suppliers: SupplierWarehouse[];
  hubs: ReliefHub[];
  hazards: WeatherHazardZone[];
  vehicles: LogisticsVehicle[];
  orders?: ReliefOrder[];
  selectedHubId: string | null;
  selectedSupplierId: string | null;
  selectedVehicleId: string | null;
  layers: MapLayerState;
  styleMode?: MapStyleMode;
  onStyleModeChange?: (mode: MapStyleMode) => void;
  onSelectHub: (id: string) => void;
  onSelectSupplier: (id: string) => void;
  onSelectVehicle: (id: string) => void;
  onClearSelection?: () => void;
  onVehicleArrive?: (vehicleId: string) => void;
  compactControls?: boolean;
}

type SimSpeedMultiplier = 1 | 2 | 4;

/**
 * Keyless interactive Leaflet tactical logistics map featuring:
 * - User-first viewport lock (initial fit once, disengages auto-follow on manual zoom/drag)
 * - Persistent 60fps imperative marker pool and shortest-angle rotation
 * - Animated SVG route flow overlays & GPU opacity beacon halos
 */
export const LiveResponseMap: React.FC<LiveResponseMapProps> = ({
  selectedCity,
  suppliers,
  hubs,
  hazards,
  vehicles,
  orders = [],
  selectedHubId,
  selectedSupplierId,
  selectedVehicleId,
  layers,
  styleMode: controlledStyleMode,
  onStyleModeChange,
  onSelectHub,
  onSelectSupplier,
  onSelectVehicle,
  onClearSelection,
  onVehicleArrive,
  compactControls = false,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const svgRendererRef = useRef<L.SVG | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const hazardGroupRef = useRef<L.LayerGroup | null>(null);
  const blockedRouteGroupRef = useRef<L.LayerGroup | null>(null);
  const safeRouteGroupRef = useRef<L.LayerGroup | null>(null);

  const supplierMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const supplierSigsRef = useRef<Map<string, string>>(new Map());
  const hubMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const hubSigsRef = useRef<Map<string, string>>(new Map());
  const vehicleMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const vehicleIconSigsRef = useRef<Map<string, string>>(new Map());
  const vehicleRouteSigsRef = useRef<Map<string, string>>(new Map());

  const [mapLoaded, setMapLoaded] = useState(false);
  const [internalStyleMode, setInternalStyleMode] = useState<MapStyleMode>(
    DEFAULT_MAP_STYLE_MODE
  );
  const [isSimPlaying, setIsSimPlaying] = useState(true);
  const [simSpeed, setSimSpeed] = useState<SimSpeedMultiplier>(1);
  const [followVehicleId, setFollowVehicleId] = useState<string | null>(null);

  const activeStyleMode = controlledStyleMode ?? internalStyleMode;
  const isNormalLight = activeStyleMode === 'normal';

  const hasInitializedViewportRef = useRef(false);
  const lastCityIdRef = useRef<string | null>(null);
  const lastSizeRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 });
  const followVehicleIdRef = useRef<string | null>(null);
  const routeProgressRef = useRef<Record<string, number>>({});
  const smoothBearingsRef = useRef<Record<string, number>>({});
  const arrivedDispatchedRef = useRef<Set<string>>(new Set());
  const onVehicleArriveRef = useRef(onVehicleArrive);
  const vehiclesRef = useRef(vehicles);
  const initialCityRef = useRef(selectedCity);

  useEffect(() => {
    onVehicleArriveRef.current = onVehicleArrive;
  }, [onVehicleArrive]);

  useEffect(() => {
    vehiclesRef.current = vehicles;
  }, [vehicles]);

  useEffect(() => {
    followVehicleIdRef.current = followVehicleId;
  }, [followVehicleId]);

  useEffect(() => {
    const containerEl = mapContainerRef.current;
    if (!containerEl || mapInstanceRef.current) return;

    const map = L.map(containerEl, {
      center: [initialCityRef.current.center[1], initialCityRef.current.center[0]],
      zoom: initialCityRef.current.zoom,
      zoomControl: false,
      attributionControl: false,
    });

    if (!hasInitializedViewportRef.current) {
      if (typeof map.setView === 'function') {
        map.setView(
          [initialCityRef.current.center[1], initialCityRef.current.center[0]],
          initialCityRef.current.zoom,
          { animate: false }
        );
      }
      hasInitializedViewportRef.current = true;
      lastCityIdRef.current = initialCityRef.current.id;
    }

    const svgRenderer = typeof L.svg === 'function' ? L.svg() : null;
    if (svgRenderer) {
      svgRenderer.addTo(map);
      svgRendererRef.current = svgRenderer;
    }

    L.control.zoom({ position: 'topright' }).addTo(map);
    L.control.attribution({ position: 'bottomright', prefix: false }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);

    hazardGroupRef.current = L.layerGroup().addTo(map);
    blockedRouteGroupRef.current = L.layerGroup().addTo(map);
    safeRouteGroupRef.current = L.layerGroup().addTo(map);

    // User-first camera control: clear active unit tracking on manual pan or zoom
    const disengageFollow = () => {
      if (followVehicleIdRef.current !== null) {
        followVehicleIdRef.current = null;
        setFollowVehicleId(null);
      }
    };
    if (typeof map.on === 'function') {
      map.on('zoomstart', disengageFollow);
      map.on('dragstart', disengageFollow);
    }

    lastSizeRef.current = {
      width: containerEl.clientWidth,
      height: containerEl.clientHeight,
    };

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    let resizeObserver: ResizeObserver | null = null;
    const scheduleInvalidateIfResized = (w: number, h: number) => {
      if (
        Math.abs(w - lastSizeRef.current.width) <= 2 &&
        Math.abs(h - lastSizeRef.current.height) <= 2
      ) {
        return;
      }
      lastSizeRef.current = { width: w, height: h };
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        map.invalidateSize({ animate: false, pan: false });
      }, 120);
    };

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        const cr = entries[0]?.contentRect;
        if (cr) scheduleInvalidateIfResized(cr.width, cr.height);
      });
      resizeObserver.observe(containerEl);
    }

    const handleWindowResize = () =>
      scheduleInvalidateIfResized(containerEl.clientWidth, containerEl.clientHeight);
    window.addEventListener('resize', handleWindowResize);

    mapInstanceRef.current = map;
    setMapLoaded(true);

    const supplierMarkers = supplierMarkersRef.current;
    const supplierSigs = supplierSigsRef.current;
    const hubMarkers = hubMarkersRef.current;
    const hubSigs = hubSigsRef.current;
    const vehicleMarkers = vehicleMarkersRef.current;
    const vehicleIconSigs = vehicleIconSigsRef.current;
    const vehicleRouteSigs = vehicleRouteSigsRef.current;

    return () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      window.removeEventListener('resize', handleWindowResize);
      resizeObserver?.disconnect();
      supplierMarkers.forEach((m) => m.remove());
      hubMarkers.forEach((m) => m.remove());
      vehicleMarkers.forEach((m) => m.remove());
      supplierMarkers.clear();
      supplierSigs.clear();
      hubMarkers.clear();
      hubSigs.clear();
      vehicleMarkers.clear();
      vehicleIconSigs.clear();
      vehicleRouteSigs.clear();
      tileLayerRef.current?.remove();
      tileLayerRef.current = null;
      hazardGroupRef.current?.clearLayers();
      blockedRouteGroupRef.current?.clearLayers();
      safeRouteGroupRef.current?.clearLayers();
      hazardGroupRef.current = null;
      blockedRouteGroupRef.current = null;
      safeRouteGroupRef.current = null;
      svgRendererRef.current = null;
      if (typeof map.off === 'function') map.off();
      map.remove();
      mapInstanceRef.current = null;
      hasInitializedViewportRef.current = false;
      lastCityIdRef.current = null;
    };
  }, []);

  const applyLeafletBasemap = useCallback((mode: MapStyleMode) => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    const cfg = resolveLeafletTileConfig(mode);
    const nextLayer = L.tileLayer(cfg.url, {
      maxZoom: 19,
      attribution: cfg.attribution,
      ...(cfg.className ? { className: cfg.className } : {}),
    });
    nextLayer.addTo(map);
    if (typeof nextLayer.bringToBack === 'function') nextLayer.bringToBack();
    tileLayerRef.current = nextLayer;
  }, []);

  useEffect(() => {
    if (mapLoaded) applyLeafletBasemap(activeStyleMode);
  }, [activeStyleMode, mapLoaded, applyLeafletBasemap]);

  // Only fly camera when the user explicitly selects a DIFFERENT CityPreset ID
  useEffect(() => {
    if (!mapInstanceRef.current || !mapLoaded) return;
    if (lastCityIdRef.current !== null && lastCityIdRef.current !== selectedCity.id) {
      lastCityIdRef.current = selectedCity.id;
      mapInstanceRef.current.flyTo(
        [selectedCity.center[1], selectedCity.center[0]],
        selectedCity.zoom,
        { duration: 0.9 }
      );
    }
  }, [selectedCity.id, selectedCity.center, selectedCity.zoom, mapLoaded]);

  useEffect(() => {
    if (mapLoaded && hazardGroupRef.current) {
      syncHazardLayer(
        hazardGroupRef.current,
        hazards,
        layers.hazardZones,
        svgRendererRef.current
      );
    }
  }, [hazards, layers.hazardZones, mapLoaded]);

  useEffect(() => {
    if (mapLoaded && blockedRouteGroupRef.current) {
      syncBlockedRoutesLayer(
        blockedRouteGroupRef.current,
        vehicles,
        layers.blockedRoutes,
        svgRendererRef.current
      );
    }
  }, [vehicles, layers.blockedRoutes, mapLoaded]);

  useEffect(() => {
    if (mapLoaded && safeRouteGroupRef.current) {
      syncSafeRoutesLayer(
        safeRouteGroupRef.current,
        vehicles,
        layers.safeRoutes,
        svgRendererRef.current
      );
    }
  }, [vehicles, layers.safeRoutes, mapLoaded]);

  useEffect(() => {
    if (!mapInstanceRef.current || !mapLoaded) return;
    syncSupplierMarkers({
      map: mapInstanceRef.current,
      markers: supplierMarkersRef.current,
      signatures: supplierSigsRef.current,
      suppliers,
      visible: layers.suppliers,
      selectedSupplierId,
      isNormalLight,
      onSelect: onSelectSupplier,
    });
  }, [suppliers, layers.suppliers, selectedSupplierId, isNormalLight, mapLoaded, onSelectSupplier]);

  useEffect(() => {
    if (!mapInstanceRef.current || !mapLoaded) return;
    syncHubMarkers({
      map: mapInstanceRef.current,
      markers: hubMarkersRef.current,
      signatures: hubSigsRef.current,
      hubs,
      visible: layers.hubs,
      selectedHubId,
      isNormalLight,
      onSelect: onSelectHub,
    });
  }, [hubs, layers.hubs, selectedHubId, isNormalLight, mapLoaded, onSelectHub]);

  useEffect(() => {
    if (!mapInstanceRef.current || !mapLoaded) return;
    syncVehicleMarkers({
      map: mapInstanceRef.current,
      markers: vehicleMarkersRef.current,
      iconSignatures: vehicleIconSigsRef.current,
      routeSignatures: vehicleRouteSigsRef.current,
      routeProgressRef: routeProgressRef.current,
      smoothBearingsRef: smoothBearingsRef.current,
      vehicles,
      orders,
      visible: layers.vehicles,
      selectedVehicleId,
      styleMode: activeStyleMode,
      onSelect: onSelectVehicle,
    });
  }, [vehicles, orders, layers.vehicles, selectedVehicleId, activeStyleMode, mapLoaded, onSelectVehicle]);

  useVehicleAnimation({
    mapLoaded,
    isSimPlaying,
    simSpeed,
    showVehicles: layers.vehicles,
    mapInstanceRef,
    followVehicleIdRef,
    vehiclesRef,
    vehicleMarkersRef,
    routeProgressRef,
    smoothBearingsRef,
    arrivedDispatchedRef,
    onVehicleArriveRef,
  });

  const handleSelectStyleMode = useCallback(
    (mode: MapStyleMode) => {
      setInternalStyleMode(mode);
      onStyleModeChange?.(mode);
      applyLeafletBasemap(mode);
    },
    [onStyleModeChange, applyLeafletBasemap]
  );

  useEffect(() => {
    if (controlledStyleMode && controlledStyleMode !== internalStyleMode) {
      setInternalStyleMode(controlledStyleMode);
      applyLeafletBasemap(controlledStyleMode);
    }
  }, [controlledStyleMode, internalStyleMode, applyLeafletBasemap]);

  const handleRecenter = () => {
    setFollowVehicleId(null);
    followVehicleIdRef.current = null;
    mapInstanceRef.current?.flyTo(
      [selectedCity.center[1], selectedCity.center[0]],
      selectedCity.zoom,
      { duration: 0.7 }
    );
  };

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId) ?? null;
  const linkedOrder =
    selectedVehicle?.assignedOrderId
      ? orders.find((o) => o.id === selectedVehicle.assignedOrderId) ?? null
      : null;
  const selectedSupplier =
    !selectedVehicle && selectedSupplierId
      ? suppliers.find((s) => s.id === selectedSupplierId) ?? null
      : null;
  const selectedHub =
    !selectedVehicle && !selectedSupplier && selectedHubId
      ? hubs.find((h) => h.id === selectedHubId) ?? null
      : null;

  const surfaceChipClass = isNormalLight
    ? 'bg-white/95 text-slate-900 border-slate-300 shadow-lg'
    : 'bg-slate-950/90 text-slate-100 border-slate-700 shadow-2xl';

  return (
    <div className="relative z-0 w-full h-full min-h-[340px] overflow-hidden bg-slate-950">
      <div
        id="leaflet-map-viewport"
        ref={mapContainerRef}
        className="relative z-0 w-full h-full overflow-hidden"
        role="region"
        aria-label="Interactive Leaflet Supply Chain Logistics Tactical Map"
      />

      {/* Top Camera, 3-Mode Map Switcher & 1x/2x/4x Simulation Controls */}
      <div className="absolute top-3 left-3 right-16 z-20 flex flex-wrap items-center gap-2 pointer-events-none">
        <div
          role="tablist"
          aria-label="Map visual style switcher"
          className={`pointer-events-auto inline-flex items-center p-1 rounded-2xl border backdrop-blur-md transition-colors ${surfaceChipClass}`}
        >
          {MAP_STYLE_MODES.map((preset) => {
            const active = activeStyleMode === preset.id;
            const Icon =
              preset.id === 'satellite'
                ? Globe
                : preset.id === 'normal'
                ? MapIcon
                : Moon;
            return (
              <button
                key={preset.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="leaflet-map-viewport"
                onClick={() => handleSelectStyleMode(preset.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                  active
                    ? 'bg-cyan-600 text-white shadow'
                    : isNormalLight
                    ? 'text-slate-700 hover:bg-slate-100'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>

        {!compactControls && (
          <div
            role="group"
            aria-label="Fleet movement simulation controls"
            className={`pointer-events-auto inline-flex items-center gap-1 p-1 rounded-2xl border backdrop-blur-md ${surfaceChipClass}`}
          >
            <button
              type="button"
              onClick={() => setIsSimPlaying((p) => !p)}
              aria-pressed={isSimPlaying}
              aria-label={isSimPlaying ? 'Pause live fleet motion' : 'Play live fleet motion'}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                isSimPlaying
                  ? 'bg-emerald-600 text-white'
                  : isNormalLight
                  ? 'bg-slate-200 text-slate-900'
                  : 'bg-slate-800 text-slate-200'
              }`}
            >
              {isSimPlaying ? (
                <Pause className="w-3 h-3" aria-hidden="true" />
              ) : (
                <Play className="w-3 h-3" aria-hidden="true" />
              )}
              <span>{isSimPlaying ? 'Live' : 'Paused'}</span>
            </button>

            <span className="px-1 text-[10px] font-mono opacity-70 hidden sm:inline-flex items-center gap-0.5">
              <Gauge className="w-3 h-3" aria-hidden="true" />
            </span>

            {([1, 2, 4] as SimSpeedMultiplier[]).map((spd) => (
              <button
                key={spd}
                type="button"
                aria-pressed={simSpeed === spd}
                aria-label={`Set simulation speed to ${spd}x`}
                onClick={() => setSimSpeed(spd)}
                className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                  simSpeed === spd
                    ? 'bg-cyan-600 text-white'
                    : isNormalLight
                    ? 'text-slate-700 hover:bg-slate-100'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Recenter Hyderabad map viewport"
          className={`pointer-events-auto px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-bold border flex items-center gap-1.5 backdrop-blur-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${surfaceChipClass}`}
        >
          <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Recenter Hyderabad</span>
        </button>
      </div>

      {!compactControls && (
        <SelectedEntityCard
          vehicle={selectedVehicle}
          linkedOrder={linkedOrder}
          supplier={selectedSupplier}
          hub={selectedHub}
          isNormalLight={isNormalLight}
          isFollowing={
            Boolean(selectedVehicle && followVehicleId === selectedVehicle.id)
          }
          onToggleFollow={(vehId) =>
            setFollowVehicleId((curr) => (curr === vehId ? null : vehId))
          }
          onDismiss={() => {
            setFollowVehicleId(null);
            onClearSelection?.();
          }}
        />
      )}

      <div
        className={`hidden sm:flex items-center gap-3 absolute bottom-10 right-3 z-20 border rounded-xl px-3 py-1.5 text-[11px] font-mono backdrop-blur-md ${surfaceChipClass}`}
      >
        <span
          className={`flex items-center gap-1 font-bold ${
            isNormalLight ? 'text-emerald-700' : 'text-emerald-300'
          }`}
        >
          <Compass className="w-3 h-3" aria-hidden="true" />
          Safe Detour
        </span>
        <span className={`font-bold ${isNormalLight ? 'text-rose-700' : 'text-rose-300'}`}>
          -- Vetoed Corridor
        </span>
      </div>
    </div>
  );
};
