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
import {
  DEFAULT_MAP_STYLE_MODE,
  MAP_STYLE_MODES,
  resolveLeafletTileConfig,
} from '@/lib/openFreeMapStyles';
import { computeBearingDegrees, interpolatePointAlongRoute } from '@/lib/tools/geo';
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
import { buildVehicleMarkerInnerHtml } from './vehicleMarkers';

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
  onVehicleArrive?: (vehicleId: string) => void;
  compactControls?: boolean;
}

type SimSpeedMultiplier = 1 | 2 | 5;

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
  onVehicleArrive,
  compactControls = false,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const hazardGroupRef = useRef<L.LayerGroup | null>(null);
  const blockedRouteGroupRef = useRef<L.LayerGroup | null>(null);
  const safeRouteGroupRef = useRef<L.LayerGroup | null>(null);

  const supplierMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const hubMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const vehicleMarkersRef = useRef<Map<string, L.Marker>>(new Map());

  const [mapLoaded, setMapLoaded] = useState(false);
  const [internalStyleMode, setInternalStyleMode] = useState<MapStyleMode>(
    DEFAULT_MAP_STYLE_MODE
  );
  const [isSimPlaying, setIsSimPlaying] = useState(true);
  const [simSpeed, setSimSpeed] = useState<SimSpeedMultiplier>(1);

  const activeStyleMode = controlledStyleMode ?? internalStyleMode;
  const isNormalLight = activeStyleMode === 'normal';

  const routeProgressRef = useRef<Record<string, number>>({});
  const arrivedDispatchedRef = useRef<Set<string>>(new Set());
  const lastFrameTimeRef = useRef<number>(0);

  const onVehicleArriveRef = useRef(onVehicleArrive);
  useEffect(() => {
    onVehicleArriveRef.current = onVehicleArrive;
  }, [onVehicleArrive]);

  const vehiclesRef = useRef(vehicles);
  useEffect(() => {
    vehiclesRef.current = vehicles;
  }, [vehicles]);

  const initialCityRef = useRef(selectedCity);

  // Initialize Leaflet Map instance cleanly once
  useEffect(() => {
    const containerEl = mapContainerRef.current;
    if (!containerEl || mapInstanceRef.current) return;

    const map = L.map(containerEl, {
      center: [initialCityRef.current.center[1], initialCityRef.current.center[0]],
      zoom: initialCityRef.current.zoom,
      zoomControl: false,
      attributionControl: false,
      preferCanvas: true,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);
    L.control.attribution({ position: 'bottomright', prefix: false }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);

    hazardGroupRef.current = L.layerGroup().addTo(map);
    blockedRouteGroupRef.current = L.layerGroup().addTo(map);
    safeRouteGroupRef.current = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    setMapLoaded(true);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize({ animate: false });
      });
      resizeObserver.observe(containerEl);
    }

    const handleWindowResize = () => map.invalidateSize({ animate: false });
    window.addEventListener('resize', handleWindowResize);

    const supplierMarkers = supplierMarkersRef.current;
    const hubMarkers = hubMarkersRef.current;
    const vehicleMarkers = vehicleMarkersRef.current;

    return () => {
      window.removeEventListener('resize', handleWindowResize);
      resizeObserver?.disconnect();
      supplierMarkers.forEach((m) => m.remove());
      hubMarkers.forEach((m) => m.remove());
      vehicleMarkers.forEach((m) => m.remove());
      supplierMarkers.clear();
      hubMarkers.clear();
      vehicleMarkers.clear();
      tileLayerRef.current?.remove();
      tileLayerRef.current = null;
      hazardGroupRef.current?.clearLayers();
      blockedRouteGroupRef.current?.clearLayers();
      safeRouteGroupRef.current?.clearLayers();
      hazardGroupRef.current = null;
      blockedRouteGroupRef.current = null;
      safeRouteGroupRef.current = null;
      if (typeof map.off === 'function') {
        map.off();
      }
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Swap keyless Leaflet raster tile layer when styleMode changes (Normal / Tactical Dark / Satellite)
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
    if (typeof nextLayer.bringToBack === 'function') {
      nextLayer.bringToBack();
    }
    tileLayerRef.current = nextLayer;
  }, []);

  useEffect(() => {
    if (!mapLoaded) return;
    applyLeafletBasemap(activeStyleMode);
  }, [activeStyleMode, mapLoaded, applyLeafletBasemap]);

  // Fly smoothly to selected city preset
  useEffect(() => {
    if (!mapInstanceRef.current || !mapLoaded) return;
    mapInstanceRef.current.flyTo(
      [selectedCity.center[1], selectedCity.center[0]],
      selectedCity.zoom,
      { duration: 1.1 }
    );
  }, [selectedCity, mapLoaded]);

  // Render WeatherHazardZone Circles
  useEffect(() => {
    if (!mapLoaded || !hazardGroupRef.current) return;
    const group = hazardGroupRef.current;
    group.clearLayers();
    if (!layers.hazardZones) return;

    hazards.forEach((hz) => {
      const color = hz.severity === 'EXTREME' ? '#ef4444' : '#f59e0b';
      const circle = L.circle([hz.lat, hz.lng], {
        radius: hz.radiusKm * 1000,
        color,
        weight: 2,
        dashArray: '6 5',
        fillColor: color,
        fillOpacity: hz.severity === 'EXTREME' ? 0.25 : 0.18,
      });
      circle.bindTooltip(
        `${hz.id} · ${hz.type} (${hz.severity}) · ${hz.radiusKm}km`,
        { direction: 'top' }
      );
      circle.addTo(group);
    });
  }, [hazards, layers.hazardZones, mapLoaded]);

  // Render Vetoed Blocked Routes (Dashed Red Polylines)
  useEffect(() => {
    if (!mapLoaded || !blockedRouteGroupRef.current) return;
    const group = blockedRouteGroupRef.current;
    group.clearLayers();
    if (!layers.blockedRoutes) return;

    vehicles
      .filter((v) => v.blockedRoute && v.blockedRoute.length >= 2)
      .forEach((veh) => {
        const latLngs = (veh.blockedRoute ?? []).map(
          ([lng, lat]) => [lat, lng] as [number, number]
        );
        L.polyline(latLngs, {
          color: '#ef4444',
          weight: 3.5,
          dashArray: '7 7',
          opacity: 0.9,
        }).addTo(group);
      });
  }, [vehicles, layers.blockedRoutes, mapLoaded]);

  // Render Active Safe Detour Routes (Dark #020617 casing + Glowing #22d3ee / #10b981 polyline)
  useEffect(() => {
    if (!mapLoaded || !safeRouteGroupRef.current) return;
    const group = safeRouteGroupRef.current;
    group.clearLayers();
    if (!layers.safeRoutes) return;

    vehicles
      .filter((v) => v.currentRoute.length >= 2)
      .forEach((veh) => {
        const latLngs = veh.currentRoute.map(
          ([lng, lat]) => [lat, lng] as [number, number]
        );
        const routeColor =
          veh.type === 'POLICE_ESCORT'
            ? '#38bdf8'
            : veh.status === 'REROUTING'
            ? '#10b981'
            : '#22d3ee';

        L.polyline(latLngs, {
          color: '#020617',
          weight: 6.5,
          opacity: 0.92,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(group);

        L.polyline(latLngs, {
          color: routeColor,
          weight: 3.5,
          opacity: 0.96,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(group);
      });
  }, [vehicles, layers.safeRoutes, mapLoaded]);

  // Supplier L.divIcon Markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapLoaded) return;

    supplierMarkersRef.current.forEach((m, id) => {
      if (!layers.suppliers || !suppliers.some((s) => s.id === id)) {
        m.remove();
        supplierMarkersRef.current.delete(id);
      }
    });
    if (!layers.suppliers) return;

    suppliers.forEach((sup) => {
      const color =
        sup.status === 'WEATHER_RISK'
          ? '#f43f5e'
          : sup.status === 'LOW_STOCK'
          ? '#f59e0b'
          : '#10b981';

      const bg = isNormalLight ? '#ffffff' : '#022c22';
      const txtColor = isNormalLight ? '#0f172a' : '#ffffff';

      const html = `
        <button type="button" aria-label="Supplier ${sup.name} (${sup.status})" style="cursor:pointer;background:transparent;border:0;padding:0;display:flex;flex-direction:column;align-items:center;">
          <div style="padding:3px 7px;border-radius:8px;background:${bg};border:2px solid ${color};color:${txtColor};font-family:monospace;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:${
            selectedSupplierId === sup.id
              ? `0 0 18px ${color}`
              : '0 2px 8px rgba(0,0,0,0.45)'
          };">
            DEPOT · ${sup.id.replace('SUP-', '')}
          </div>
        </button>
      `;

      const icon = L.divIcon({
        html,
        className: 'resqai-div-icon',
        iconSize: [110, 26],
        iconAnchor: [55, 13],
      });

      const existing = supplierMarkersRef.current.get(sup.id);
      if (!existing) {
        const marker = L.marker([sup.lat, sup.lng], { icon })
          .addTo(map)
          .on('click', () => onSelectSupplier(sup.id));
        supplierMarkersRef.current.set(sup.id, marker);
      } else {
        existing.setLatLng([sup.lat, sup.lng]);
        existing.setIcon(icon);
      }
    });
  }, [suppliers, layers.suppliers, selectedSupplierId, isNormalLight, mapLoaded, onSelectSupplier]);

  // Relief Hub L.divIcon Markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapLoaded) return;

    hubMarkersRef.current.forEach((m, id) => {
      if (!layers.hubs || !hubs.some((h) => h.id === id)) {
        m.remove();
        hubMarkersRef.current.delete(id);
      }
    });
    if (!layers.hubs) return;

    hubs.forEach((hub) => {
      const color =
        hub.urgency === 'CRITICAL'
          ? '#ef4444'
          : hub.urgency === 'HIGH'
          ? '#f59e0b'
          : '#38bdf8';

      const pillBg = isNormalLight ? '#ffffff' : '#090d16';
      const pillText = isNormalLight ? '#0f172a' : '#f8fafc';

      const html = `
        <button type="button" aria-label="Relief Hub ${hub.name} (${hub.urgency})" style="cursor:pointer;background:transparent;border:0;padding:0;display:flex;flex-direction:column;align-items:center;">
          <div style="width:28px;height:28px;border-radius:9999px;background:#450a0a;border:2.5px solid ${color};color:#fff;font-family:monospace;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:${
            selectedHubId === hub.id ? `0 0 18px ${color}` : `0 0 10px ${color}`
          };">
            H
          </div>
          <span style="margin-top:2px;padding:1px 5px;border-radius:4px;background:${pillBg};color:${pillText};border:1px solid ${color};font-family:monospace;font-size:9px;font-weight:700;white-space:nowrap;box-shadow:0 2px 4px rgba(0,0,0,0.35);">
            ${hub.id.replace('HUB-', '')}
          </span>
        </button>
      `;

      const icon = L.divIcon({
        html,
        className: 'resqai-div-icon',
        iconSize: [74, 46],
        iconAnchor: [37, 23],
      });

      const existing = hubMarkersRef.current.get(hub.id);
      if (!existing) {
        const marker = L.marker([hub.lat, hub.lng], { icon })
          .addTo(map)
          .on('click', () => onSelectHub(hub.id));
        hubMarkersRef.current.set(hub.id, marker);
      } else {
        existing.setLatLng([hub.lat, hub.lng]);
        existing.setIcon(icon);
      }
    });
  }, [hubs, layers.hubs, selectedHubId, isNormalLight, mapLoaded, onSelectHub]);

  // Moving Animated Fleet Vehicles (L.divIcon + Directional Bearing Rotation)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapLoaded) return;

    vehicleMarkersRef.current.forEach((m, id) => {
      if (!layers.vehicles || !vehicles.some((v) => v.id === id)) {
        m.remove();
        vehicleMarkersRef.current.delete(id);
      }
    });
    if (!layers.vehicles) return;

    vehicles.forEach((veh) => {
      const linkedOrder = veh.assignedOrderId
        ? orders.find((o) => o.id === veh.assignedOrderId)
        : undefined;

      if (routeProgressRef.current[veh.id] === undefined) {
        routeProgressRef.current[veh.id] = (veh.id.charCodeAt(veh.id.length - 1) % 5) * 0.14;
      }

      const isMoving =
        (veh.status === 'EN_ROUTE' || veh.status === 'REROUTING') &&
        veh.currentRoute.length >= 2;

      const firstPt = veh.currentRoute[0];
      const secondPt = veh.currentRoute[1];
      const currentProgress = routeProgressRef.current[veh.id] ?? 0;

      const interpolated = isMoving
        ? interpolatePointAlongRoute(veh.currentRoute, currentProgress)
        : {
            lng: veh.lng,
            lat: veh.lat,
            bearing:
              firstPt && secondPt
                ? Math.round(computeBearingDegrees(firstPt, secondPt))
                : 0,
          };

      const innerHtml = buildVehicleMarkerInnerHtml({
        vehicle: veh,
        linkedOrder,
        bearing: interpolated.bearing,
        selected: selectedVehicleId === veh.id,
        styleMode: activeStyleMode,
      });

      const wrappedHtml = `
        <button type="button" aria-label="Vehicle ${veh.callsign} (${veh.status})" class="resqai-vehicle-marker" style="cursor:pointer;background:transparent;border:0;padding:0;">
          ${innerHtml}
        </button>
      `;

      const icon = L.divIcon({
        html: wrappedHtml,
        className: 'resqai-div-icon',
        iconSize: [96, 68],
        iconAnchor: [48, 22],
      });

      const existing = vehicleMarkersRef.current.get(veh.id);
      if (!existing) {
        const marker = L.marker([interpolated.lat, interpolated.lng], {
          icon,
          zIndexOffset: veh.type === 'POLICE_ESCORT' ? 600 : 500,
        })
          .addTo(map)
          .on('click', () => onSelectVehicle(veh.id));
        vehicleMarkersRef.current.set(veh.id, marker);
      } else {
        existing.setLatLng([interpolated.lat, interpolated.lng]);
        existing.setIcon(icon);
      }
    });
  }, [vehicles, orders, layers.vehicles, selectedVehicleId, activeStyleMode, mapLoaded, onSelectVehicle]);

  // 60fps requestAnimationFrame Vehicle Waypoint Interpolation & Bearing Rotation
  useEffect(() => {
    if (!mapLoaded || !isSimPlaying || !layers.vehicles) return;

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
  }, [mapLoaded, isSimPlaying, simSpeed, layers.vehicles]);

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
    mapInstanceRef.current?.flyTo(
      [selectedCity.center[1], selectedCity.center[0]],
      selectedCity.zoom,
      { duration: 0.8 }
    );
  };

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

      {/* Top Camera, 3-Mode Map Switcher & Simulation Speed Bar */}
      <div className="absolute top-3 left-3 right-14 z-20 flex flex-wrap items-center gap-2 pointer-events-none">
        {/* 3-Mode Map Style Segmented Pill Switcher */}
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

        {/* Play/Pause & 1x / 2x / 5x Fleet Simulation Controls */}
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

            {([1, 2, 5] as SimSpeedMultiplier[]).map((spd) => (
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

        {/* Recenter View Button */}
        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Center map on selected region"
          className={`pointer-events-auto px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-bold border flex items-center gap-1.5 backdrop-blur-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${surfaceChipClass}`}
        >
          <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Center</span>
        </button>
      </div>

      {/* Bottom Right Corridor Legend */}
      <div
        className={`hidden sm:flex items-center gap-3 absolute bottom-8 right-3 z-20 border rounded-xl px-3 py-1.5 text-[11px] font-mono backdrop-blur-md ${surfaceChipClass}`}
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
