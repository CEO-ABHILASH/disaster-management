import {
  LogisticsVehicle,
  ReliefOrder,
  SupplierWarehouse,
  WeatherHazardZone,
} from '@/types';
import { findIntersectingHazards } from './hazards';

export interface GuardrailInput {
  order: Pick<
    ReliefOrder,
    'id' | 'items' | 'isColdChain' | 'spoilageMinutesRemaining' | 'etaMinutes'
  >;
  supplier: SupplierWarehouse;
  vehicle: LogisticsVehicle;
  routeWaypoints: [number, number][];
  hazards: WeatherHazardZone[];
}

export interface GuardrailValidationResult {
  allowed: boolean;
  violations: string[];
  checkedRules: string[];
  summary: string;
}

/**
 * Hard deterministic safety guardrail enforcing:
 * 1. Zero entry into active EXTREME hazard zones (or any hazard zone intersection)
 * 2. Vehicle payload capacity bounds
 * 3. Cold-chain thermal TTL constraint (etaMinutes <= spoilageMinutesRemaining)
 * 4. Operational (non-WEATHER_RISK) source warehouse
 */
export function validateDispatchGuardrail(
  input: GuardrailInput
): GuardrailValidationResult {
  const violations: string[] = [];
  const checkedRules = [
    'NO_EXTREME_HAZARD_INTERSECTION',
    'VEHICLE_CAPACITY_LIMIT',
    'COLD_CHAIN_SPOILAGE_TTL',
    'SUPPLIER_WEATHER_CLEAR',
  ];

  // Rule 1: Supplier status check
  if (input.supplier.status === 'WEATHER_RISK') {
    violations.push(
      `Supplier ${input.supplier.id} is marked WEATHER_RISK and locked from dispatch.`
    );
  }

  // Rule 2: Hazard zone intersection check
  const routeHits = findIntersectingHazards(input.routeWaypoints, input.hazards);
  const extremeHits = routeHits.filter((h) => h.severity === 'EXTREME');
  if (extremeHits.length > 0) {
    violations.push(
      `Route intersects EXTREME hazard zone(s): ${extremeHits.map((h) => h.id).join(', ')}.`
    );
  } else if (routeHits.length > 0) {
    violations.push(
      `Route intersects active hazard zone(s): ${routeHits.map((h) => h.id).join(', ')}.`
    );
  }

  // Rule 3: Vehicle payload capacity check
  const totalUnits = Object.values(input.order.items).reduce<number>(
    (sum, qty) => sum + (typeof qty === 'number' ? qty : 0),
    0
  );
  if (totalUnits <= 0) {
    violations.push('Dispatch item quantity must be strictly positive.');
  } else if (totalUnits > input.vehicle.capacityUnits) {
    violations.push(
      `Payload (${totalUnits} units) exceeds ${input.vehicle.callsign} capacity (${input.vehicle.capacityUnits} units).`
    );
  }

  // Rule 4: Cold-chain spoilage TTL check
  if (input.order.isColdChain) {
    const eta = input.order.etaMinutes ?? input.vehicle.etaMinutes ?? 0;
    if (input.order.spoilageMinutesRemaining <= 0) {
      violations.push(
        `Cold-chain cargo already expired (TTL=${input.order.spoilageMinutesRemaining}m).`
      );
    } else if (eta > input.order.spoilageMinutesRemaining) {
      violations.push(
        `Transit ETA (${eta}m) exceeds cold-chain thermal deadline (${input.order.spoilageMinutesRemaining}m).`
      );
    }
  }

  const allowed = violations.length === 0;
  const summary = allowed
    ? `Guardrail passed for ${input.order.id}: ${totalUnits}/${input.vehicle.capacityUnits} units, hazard-free route${
        input.order.isColdChain
          ? `, cold-chain TTL ${input.order.spoilageMinutesRemaining}m OK`
          : ''
      }.`
    : `Guardrail blocked ${input.order.id}: ${violations.join(' ')}`;

  return {
    allowed,
    violations,
    checkedRules,
    summary,
  };
}
