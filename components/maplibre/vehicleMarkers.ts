import { LogisticsVehicle, MapStyleMode, ReliefOrder } from '@/types';

/**
 * Generates an inline directional SVG pointing North (0 deg), rotated imperatively inside
 * `.vehicle-rotator` via `requestAnimationFrame` without interfering with Leaflet marker transforms.
 */
export function buildVehicleSvg(type: LogisticsVehicle['type']): string {
  if (type === 'MEDICAL_COLD_CHAIN') {
    return `
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <circle cx="16" cy="16" r="14" fill="rgba(239,68,68,0.18)" />
        <rect x="9" y="4" width="14" height="24" rx="4" fill="#F8FAFC" stroke="#EF4444" stroke-width="1.8" />
        <path d="M11 8.5L12.5 5.5H19.5L21 8.5Z" fill="#0F172A" />
        <rect x="10.5" y="10.5" width="5" height="2.2" rx="1" fill="#EF4444" />
        <rect x="16.5" y="10.5" width="5" height="2.2" rx="1" fill="#3B82F6" />
        <path d="M16 14.5V22.5M12 18.5H20" stroke="#DC2626" stroke-width="2.8" stroke-linecap="round" />
      </svg>
    `;
  }

  if (type === 'POLICE_ESCORT') {
    return `
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <circle cx="16" cy="16" r="14" fill="rgba(34,211,238,0.22)" />
        <rect x="9.5" y="4.5" width="13" height="23" rx="4.5" fill="#0F172A" stroke="#22D3EE" stroke-width="1.8" />
        <rect x="9.5" y="12.5" width="13" height="7" fill="#F8FAFC" />
        <path d="M11 9L12.5 6H19.5L21 9Z" fill="#38BDF8" />
        <rect x="10.5" y="14.2" width="5.2" height="2.5" rx="1" fill="#EF4444" />
        <rect x="16.3" y="14.2" width="5.2" height="2.5" rx="1" fill="#3B82F6" />
        <path d="M16 18.2L17.4 22H14.6L16 18.2Z" fill="#0284C7" />
      </svg>
    `;
  }

  if (type === 'ALL_TERRAIN_VAN') {
    return `
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="9" y="4" width="14" height="24" rx="4" fill="#1E293B" stroke="#F59E0B" stroke-width="1.8" />
        <path d="M11 8.5L12.5 5.5H19.5L21 8.5Z" fill="#FBBF24" />
        <rect x="11" y="11.5" width="10" height="12" rx="1.5" fill="#334155" stroke="#F59E0B" stroke-width="1.2" />
        <path d="M12 15H20M12 19H20" stroke="#FCD34D" stroke-width="1.3" />
      </svg>
    `;
  }

  return `
    <svg width="34" height="34" viewBox="0 0 34 34" fill="none" aria-hidden="true">
      <rect x="8.5" y="3" width="17" height="28" rx="3.5" fill="#082F49" stroke="#22D3EE" stroke-width="1.8" />
      <rect x="10" y="4.5" width="14" height="6.5" rx="2" fill="#0EA5E9" />
      <path d="M11.5 8L12.8 5.4H21.2L22.5 8Z" fill="#E0F2FE" />
      <rect x="10" y="12.5" width="14" height="16.5" rx="1.5" fill="#0F172A" stroke="#38BDF8" stroke-width="1.2" />
      <path d="M12 16.5H22M12 20.5H22M12 24.5H22" stroke="#22D3EE" stroke-width="1.2" opacity="0.8" />
    </svg>
  `;
}

/**
 * Builds isolated two-layer L.divIcon inner markup:
 * - `.vehicle-rotator` holds the SVG + GPU opacity beacon halos (no CSS transform transitions)
 * - upright callsign + cold-chain temperature pill sit cleanly beneath without rotating.
 */
export function buildVehicleMarkerInnerHtml(params: {
  vehicle: LogisticsVehicle;
  linkedOrder?: ReliefOrder;
  bearing: number;
  selected: boolean;
  styleMode: MapStyleMode;
}): string {
  const { vehicle, linkedOrder, bearing, selected, styleMode } = params;
  const isNormal = styleMode === 'normal';

  const isCold = linkedOrder?.isColdChain || vehicle.type === 'MEDICAL_COLD_CHAIN';
  const isPolice = vehicle.type === 'POLICE_ESCORT';
  const ttlMins = linkedOrder?.spoilageMinutesRemaining ?? 45;
  const tempC = vehicle.cargoTempC ?? 2.4;

  const shortCallsign = vehicle.callsign.split('-').slice(-2).join('-');
  const labelBg = isNormal ? '#ffffff' : '#090d16';
  const labelColor = isNormal ? '#0f172a' : '#f8fafc';
  const labelBorder = isPolice
    ? '#22d3ee'
    : vehicle.status === 'REROUTING'
    ? '#10b981'
    : isCold
    ? '#ef4444'
    : '#38bdf8';

  const gpuHalo =
    vehicle.status !== 'IDLE' && isCold
      ? `<span class="cold-chain-halo" style="position:absolute;inset:-4px;border-radius:9999px;border:2px solid rgba(239,68,68,0.85);background:rgba(248,113,113,0.16);pointer-events:none;"></span>`
      : vehicle.status !== 'IDLE' && isPolice
      ? `<span class="police-strobe-halo-red" style="position:absolute;inset:-4px;border-radius:9999px;border:2px solid rgba(239,68,68,0.9);pointer-events:none;"></span>
         <span class="police-strobe-halo-blue" style="position:absolute;inset:-4px;border-radius:9999px;border:2px solid rgba(59,130,246,0.95);pointer-events:none;"></span>`
      : '';

  const coldBadge =
    isCold && vehicle.status !== 'IDLE'
      ? `<div style="margin-top:2px;padding:1px 5px;border-radius:9999px;background:${
          isNormal ? '#083344' : '#082f49'
        };border:1px solid #22d3ee;color:#cffafe;font-family:monospace;font-size:8.5px;font-weight:800;white-space:nowrap;">
           ${tempC.toFixed(1)}°C | TTL:${ttlMins}m
         </div>`
      : isPolice && vehicle.status !== 'IDLE'
      ? `<div style="margin-top:2px;padding:1px 5px;border-radius:9999px;background:#172554;border:1px solid #60a5fa;color:#dbeafe;font-family:monospace;font-size:8.5px;font-weight:800;white-space:nowrap;">
           ESCORT CLEAR
         </div>`
      : '';

  return `
    <div style="display:flex;flex-direction:column;align-items:center;pointer-events:auto;">
      <div class="vehicle-rotator resqai-vehicle-rotator" style="position:relative;transform:rotate(${bearing}deg);border-radius:9999px;padding:2px;${
        selected ? `box-shadow:0 0 18px ${labelBorder};` : ''
      }">
        ${gpuHalo}
        ${buildVehicleSvg(vehicle.type)}
      </div>
      <div style="margin-top:1px;padding:1px 5px;border-radius:6px;background:${labelBg};border:1.5px solid ${labelBorder};color:${labelColor};font-family:monospace;font-size:9px;font-weight:800;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.35);">
        ${shortCallsign}
      </div>
      ${coldBadge}
    </div>
  `;
}
