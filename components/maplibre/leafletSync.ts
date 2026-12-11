import L from 'leaflet';
import { computeBearingDegrees, interpolatePointAlongRoute } from '@/lib/tools/geo';
import {
  LogisticsVehicle,
  MapStyleMode,
  ReliefHub,
  ReliefOrder,
  SupplierWarehouse,
  WeatherHazardZone,
} from '@/types';
import { buildVehicleMarkerInnerHtml } from './vehicleMarkers';

/** Synchronizes translucent pulsing flood/storm hazard zones onto the SVG-backed Leaflet LayerGroup. */
export function syncHazardLayer(
  group: L.LayerGroup,
  hazards: WeatherHazardZone[],
  visible: boolean,
  svgRenderer?: L.SVG | null
): void {
  group.clearLayers();
  if (!visible) return;

  hazards.forEach((hz) => {
    const color = hz.severity === 'EXTREME' ? '#ef4444' : '#f59e0b';
    const circle = L.circle([hz.lat, hz.lng], {
      radius: hz.radiusKm * 1000,
      color,
      weight: 2,
      dashArray: '6 5',
      fillColor: color,
      fillOpacity: hz.severity === 'EXTREME' ? 0.24 : 0.18,
      className:
        hz.severity === 'EXTREME'
          ? 'resqai-hazard-ring-extreme'
          : 'resqai-hazard-ring-high',
      ...(svgRenderer ? { renderer: svgRenderer } : {}),
    });
    circle.bindTooltip(
      `${hz.id} · ${hz.type} (${hz.severity}) · ${hz.radiusKm}km · Wind ${hz.windSpeedKmh}km/h · Rain ${hz.precipitationMm}mm`,
      { direction: 'top' }
    );
    circle.addTo(group);
  });
}

/** Synchronizes vetoed/blocked dashed red corridors onto the Leaflet LayerGroup. */
export function syncBlockedRoutesLayer(
  group: L.LayerGroup,
  vehicles: LogisticsVehicle[],
  visible: boolean,
  svgRenderer?: L.SVG | null
): void {
  group.clearLayers();
  if (!visible) return;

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
        ...(svgRenderer ? { renderer: svgRenderer } : {}),
      }).addTo(group);
    });
}

/**
 * Synchronizes high-contrast safe detour polylines with a dark casing line underneath
 * and an SVG-animated directional glowing dashed overlay (`resqai-safe-route-flow`).
 */
export function syncSafeRoutesLayer(
  group: L.LayerGroup,
  vehicles: LogisticsVehicle[],
  visible: boolean,
  svgRenderer?: L.SVG | null
): void {
  group.clearLayers();
  if (!visible) return;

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
        weight: 7,
        opacity: 0.9,
        lineCap: 'round',
        lineJoin: 'round',
        ...(svgRenderer ? { renderer: svgRenderer } : {}),
      }).addTo(group);

      L.polyline(latLngs, {
        color: routeColor,
        weight: 2.5,
        opacity: 0.35,
        lineCap: 'round',
        lineJoin: 'round',
        ...(svgRenderer ? { renderer: svgRenderer } : {}),
      }).addTo(group);

      L.polyline(latLngs, {
        color: routeColor,
        weight: 3.5,
        opacity: 0.95,
        dashArray: '10 10',
        lineCap: 'round',
        lineJoin: 'round',
        className: 'resqai-safe-route-flow',
        ...(svgRenderer ? { renderer: svgRenderer } : {}),
      }).addTo(group);
    });
}

/** Synchronizes persistent regional supplier warehouse markers onto Leaflet. */
export function syncSupplierMarkers(params: {
  map: L.Map;
  markers: Map<string, L.Marker>;
  signatures: Map<string, string>;
  suppliers: SupplierWarehouse[];
  visible: boolean;
  selectedSupplierId: string | null;
  isNormalLight: boolean;
  onSelect: (id: string) => void;
}): void {
  const { map, markers, signatures, suppliers, visible, selectedSupplierId, isNormalLight, onSelect } =
    params;

  markers.forEach((m, id) => {
    if (!visible || !suppliers.some((s) => s.id === id)) {
      m.remove();
      markers.delete(id);
      signatures.delete(id);
    }
  });
  if (!visible) return;

  suppliers.forEach((sup) => {
    const selected = selectedSupplierId === sup.id;
    const sig = `${sup.status}|${selected}|${isNormalLight}`;
    const existing = markers.get(sup.id);

    if (existing && signatures.get(sup.id) === sig) return;

    const color =
      sup.status === 'WEATHER_RISK'
        ? '#f43f5e'
        : sup.status === 'LOW_STOCK'
        ? '#f59e0b'
        : '#10b981';
    const bg = isNormalLight ? '#ffffff' : '#022c22';
    const txtColor = isNormalLight ? '#0f172a' : '#ffffff';
    const shadow = selected ? `0 0 18px ${color}` : '0 2px 8px rgba(0,0,0,0.45)';

    const html = `
      <button type="button" aria-label="Supplier ${sup.name} (${sup.status})" style="cursor:pointer;background:transparent;border:0;padding:0;display:flex;flex-direction:column;align-items:center;">
        <div style="padding:3px 7px;border-radius:8px;background:${bg};border:2px solid ${color};color:${txtColor};font-family:monospace;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:${shadow};">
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

    if (!existing) {
      const marker = L.marker([sup.lat, sup.lng], { icon })
        .addTo(map)
        .on('click', () => onSelect(sup.id));
      markers.set(sup.id, marker);
    } else {
      existing.setIcon(icon);
    }
    signatures.set(sup.id, sig);
  });
}

/** Synchronizes persistent disaster relief hub markers onto Leaflet. */
export function syncHubMarkers(params: {
  map: L.Map;
  markers: Map<string, L.Marker>;
  signatures: Map<string, string>;
  hubs: ReliefHub[];
  visible: boolean;
  selectedHubId: string | null;
  isNormalLight: boolean;
  onSelect: (id: string) => void;
}): void {
  const { map, markers, signatures, hubs, visible, selectedHubId, isNormalLight, onSelect } = params;

  markers.forEach((m, id) => {
    if (!visible || !hubs.some((h) => h.id === id)) {
      m.remove();
      markers.delete(id);
      signatures.delete(id);
    }
  });
  if (!visible) return;

  hubs.forEach((hub) => {
    const selected = selectedHubId === hub.id;
    const sig = `${hub.urgency}|${selected}|${isNormalLight}`;
    const existing = markers.get(hub.id);

    if (existing && signatures.get(hub.id) === sig) return;

    const color =
      hub.urgency === 'CRITICAL'
        ? '#ef4444'
        : hub.urgency === 'HIGH'
        ? '#f59e0b'
        : '#38bdf8';
    const pillBg = isNormalLight ? '#ffffff' : '#090d16';
    const pillText = isNormalLight ? '#0f172a' : '#f8fafc';
    const shadow = selected ? `0 0 18px ${color}` : `0 0 10px ${color}`;

    const html = `
      <button type="button" aria-label="Relief Hub ${hub.name} (${hub.urgency})" style="cursor:pointer;background:transparent;border:0;padding:0;display:flex;flex-direction:column;align-items:center;">
        <div style="width:28px;height:28px;border-radius:9999px;background:#450a0a;border:2.5px solid ${color};color:#fff;font-family:monospace;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:${shadow};">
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

    if (!existing) {
      const marker = L.marker([hub.lat, hub.lng], { icon })
        .addTo(map)
        .on('click', () => onSelect(hub.id));
      markers.set(hub.id, marker);
    } else {
      existing.setIcon(icon);
    }
    signatures.set(hub.id, sig);
  });
}

/**
 * Synchronizes a persistent pool of Leaflet vehicle markers without recreating DOM icons
 * during 60fps animation frames, eliminating marker shimmer and zoom/pan jitter.
 */
export function syncVehicleMarkers(params: {
  map: L.Map;
  markers: Map<string, L.Marker>;
  iconSignatures: Map<string, string>;
  routeSignatures: Map<string, string>;
  routeProgressRef: Record<string, number>;
  smoothBearingsRef: Record<string, number>;
  vehicles: LogisticsVehicle[];
  orders: ReliefOrder[];
  visible: boolean;
  selectedVehicleId: string | null;
  styleMode: MapStyleMode;
  onSelect: (id: string) => void;
}): void {
  const {
    map,
    markers,
    iconSignatures,
    routeSignatures,
    routeProgressRef,
    smoothBearingsRef,
    vehicles,
    orders,
    visible,
    selectedVehicleId,
    styleMode,
    onSelect,
  } = params;

  markers.forEach((m, id) => {
    if (!visible || !vehicles.some((v) => v.id === id)) {
      m.remove();
      markers.delete(id);
      iconSignatures.delete(id);
      routeSignatures.delete(id);
    }
  });
  if (!visible) return;

  vehicles.forEach((veh) => {
    const linkedOrder = veh.assignedOrderId
      ? orders.find((o) => o.id === veh.assignedOrderId)
      : undefined;

    if (routeProgressRef[veh.id] === undefined) {
      routeProgressRef[veh.id] = (veh.id.charCodeAt(veh.id.length - 1) % 5) * 0.14;
    }

    const isMoving =
      (veh.status === 'EN_ROUTE' || veh.status === 'REROUTING') &&
      veh.currentRoute.length >= 2;
    const routeSig = `${veh.status}|${veh.currentRoute.length}|${veh.currentRoute[0]?.join(',') ?? ''}|${veh.currentRoute[veh.currentRoute.length - 1]?.join(',') ?? ''}`;
    const routeChanged = routeSignatures.get(veh.id) !== routeSig;
    routeSignatures.set(veh.id, routeSig);

    const ttlMins = linkedOrder?.spoilageMinutesRemaining ?? 45;
    const tempC = (veh.cargoTempC ?? 2.4).toFixed(1);
    const selected = selectedVehicleId === veh.id;
    const iconSig = `${veh.status}|${veh.assignedOrderId ?? ''}|${selected}|${styleMode}|${ttlMins}|${tempC}`;
    const existing = markers.get(veh.id);

    const firstPt = veh.currentRoute[0];
    const secondPt = veh.currentRoute[1];
    const interpolated = isMoving
      ? interpolatePointAlongRoute(veh.currentRoute, routeProgressRef[veh.id] ?? 0)
      : {
          lng: veh.lng,
          lat: veh.lat,
          bearing:
            firstPt && secondPt ? Math.round(computeBearingDegrees(firstPt, secondPt)) : 0,
        };

    const effectiveBearing = Math.round(
      smoothBearingsRef[veh.id] ?? interpolated.bearing
    );

    if (!existing) {
      smoothBearingsRef[veh.id] = effectiveBearing;
      const html = `
        <button type="button" aria-label="Vehicle ${veh.callsign} (${veh.status})" class="resqai-vehicle-marker" style="cursor:pointer;background:transparent;border:0;padding:0;">
          ${buildVehicleMarkerInnerHtml({
            vehicle: veh,
            linkedOrder,
            bearing: effectiveBearing,
            selected,
            styleMode,
          })}
        </button>
      `;
      const icon = L.divIcon({
        html,
        className: 'resqai-div-icon',
        iconSize: [96, 68],
        iconAnchor: [48, 22],
      });
      const marker = L.marker([interpolated.lat, interpolated.lng], {
        icon,
        zIndexOffset: veh.type === 'POLICE_ESCORT' ? 600 : 500,
      })
        .addTo(map)
        .on('click', () => onSelect(veh.id));
      markers.set(veh.id, marker);
      iconSignatures.set(veh.id, iconSig);
      return;
    }

    if (!isMoving || routeChanged) {
      existing.setLatLng([interpolated.lat, interpolated.lng]);
    }

    if (iconSignatures.get(veh.id) !== iconSig) {
      const html = `
        <button type="button" aria-label="Vehicle ${veh.callsign} (${veh.status})" class="resqai-vehicle-marker" style="cursor:pointer;background:transparent;border:0;padding:0;">
          ${buildVehicleMarkerInnerHtml({
            vehicle: veh,
            linkedOrder,
            bearing: effectiveBearing,
            selected,
            styleMode,
          })}
        </button>
      `;
      const icon = L.divIcon({
        html,
        className: 'resqai-div-icon',
        iconSize: [96, 68],
        iconAnchor: [48, 22],
      });
      existing.setIcon(icon);
      iconSignatures.set(veh.id, iconSig);
    }
  });
}
