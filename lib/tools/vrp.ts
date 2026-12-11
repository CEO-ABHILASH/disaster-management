import {
  LogisticsVehicle,
  ReliefHub,
  SupplierWarehouse,
  SupplyCategory,
  SUPPLY_CATEGORIES,
  WeatherHazardZone,
} from '@/types';
import { DEFAULT_COLD_CHAIN_TTL_MINUTES } from '@/lib/constants';
import { calculateRouteDistanceKm, haversineDistanceKm } from './geo';
import { computeRouteSafetyScore, computeSafeDetourWaypoints } from './hazards';

/** Candidate vehicle dispatch pairing and computed safe corridor metrics. */
export interface VehicleAssignmentCandidate {
  vehicle: LogisticsVehicle;
  route: [number, number][];
  distanceKm: number;
  etaMinutes: number;
  safetyScore: number;
  score: number;
}

/**
 * Selects the highest-utility idle vehicle for a supply dispatch, factoring in
 * cold-chain capability, capacity, deadhead distance to supplier, and safe-route ETA.
 */
export function selectBestVehicleForOrder(
  vehicles: LogisticsVehicle[],
  supplier: SupplierWarehouse,
  hub: ReliefHub,
  category: SupplyCategory,
  quantity: number,
  hazards: WeatherHazardZone[],
  options: { isColdChain?: boolean; spoilageMinutesRemaining?: number } = {}
): VehicleAssignmentCandidate | null {
  const isColdChain = options.isColdChain ?? category === 'MEDICAL_KITS';
  const spoilageTtl =
    options.spoilageMinutesRemaining ??
    (isColdChain ? DEFAULT_COLD_CHAIN_TTL_MINUTES : 300);

  const idleCargoVehicles = vehicles.filter(
    (v) => v.status === 'IDLE' && v.type !== 'POLICE_ESCORT'
  );
  const idleVehicles =
    idleCargoVehicles.length > 0
      ? idleCargoVehicles
      : vehicles.filter((v) => v.status === 'IDLE');
  if (idleVehicles.length === 0) return null;

  const route = computeSafeDetourWaypoints(
    [supplier.lng, supplier.lat],
    [hub.lng, hub.lat],
    hazards
  );
  const distanceKm = calculateRouteDistanceKm(route);
  const safetyScore = computeRouteSafetyScore(route, hazards);

  const scored: VehicleAssignmentCandidate[] = idleVehicles.map((vehicle) => {
    const deadheadKm = haversineDistanceKm(vehicle, supplier);
    const speedKmh = vehicle.type === 'MEDICAL_COLD_CHAIN' ? 52 : 46;
    const etaMinutes = Math.max(4, Math.round((distanceKm / speedKmh) * 60));

    const supportsColdChain =
      vehicle.coldChainSupported ?? vehicle.type === 'MEDICAL_COLD_CHAIN';
    const coldChainBonus = isColdChain
      ? supportsColdChain
        ? 60
        : -40
      : 0;
    const heavyBonus =
      !isColdChain && quantity > 3000 && vehicle.type === 'HEAVY_TRUCK' ? 25 : 0;
    const capacityPenalty = vehicle.capacityUnits < quantity ? -20 : 0;
    const ttlPenalty = isColdChain && etaMinutes > spoilageTtl ? -90 : 0;

    const score = Number(
      (
        100 +
        coldChainBonus +
        heavyBonus +
        capacityPenalty +
        ttlPenalty -
        deadheadKm * 1.5 +
        vehicle.capacityUnits / 800
      ).toFixed(2)
    );

    return {
      vehicle,
      route,
      distanceKm,
      etaMinutes,
      safetyScore,
      score,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0] ?? null;
}

/**
 * Picks primary supply deficit category prioritizing cold-chain medical needs and urgency.
 */
export function selectPrimaryDeficitCategory(hub: ReliefHub): {
  category: SupplyCategory;
  quantity: number;
  isColdChain: boolean;
  spoilageMinutesRemaining: number;
} {
  let bestCat: SupplyCategory = 'WATER';
  let bestWeight = -1;

  for (const cat of SUPPLY_CATEGORIES) {
    const qty = hub.requiredSupplies[cat] ?? 0;
    if (qty <= 0) continue;

    const boost =
      cat === 'MEDICAL_KITS'
        ? hub.coldChainUrgent
          ? 8
          : 4
        : cat === 'GENERATORS'
          ? 25
          : 1;
    const weight = qty * boost;
    if (weight > bestWeight) {
      bestWeight = weight;
      bestCat = cat;
    }
  }

  const quantity = Math.max(1, hub.requiredSupplies[bestCat] ?? 0);
  const isColdChain = bestCat === 'MEDICAL_KITS';
  const spoilageMinutesRemaining =
    bestCat === 'MEDICAL_KITS'
      ? hub.urgency === 'CRITICAL'
        ? 38
        : 55
      : 240;

  return { category: bestCat, quantity, isColdChain, spoilageMinutesRemaining };
}
