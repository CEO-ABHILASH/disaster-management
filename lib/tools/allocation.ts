import {
  ReliefHub,
  SupplierWarehouse,
  SupplyCategory,
  WeatherHazardZone,
} from '@/types';
import { haversineDistanceKm } from './geo';

export interface SupplierMatchOptions {
  isColdChain?: boolean;
  spoilageMinutesRemaining?: number;
  excludeSupplierIds?: string[];
  averageSpeedKmh?: number;
}

export interface SupplierCandidateScore {
  supplier: SupplierWarehouse;
  distKm: number;
  estimatedTransitMinutes: number;
  available: number;
  hasFullStock: boolean;
  score: number;
}

export interface SupplierMatchResult {
  supplier: SupplierWarehouse | null;
  allocatedQuantity: number;
  score: number;
  reasoning: string;
  counterfactual: string;
  splits: Array<{ supplier: SupplierWarehouse; quantity: number }>;
  rankedCandidates: SupplierCandidateScore[];
}

/**
 * Scores regional suppliers by stock availability, distance to hub, weather safety,
 * and cold-chain thermal spoilage deadline (spoilageMinutesRemaining).
 */
export function matchBestSupplier(
  hub: ReliefHub,
  category: SupplyCategory,
  quantity: number,
  suppliers: SupplierWarehouse[],
  hazards: WeatherHazardZone[],
  options: SupplierMatchOptions = {}
): SupplierMatchResult {
  const isColdChain = options.isColdChain ?? category === 'MEDICAL_KITS';
  const spoilageTtl = options.spoilageMinutesRemaining ?? (isColdChain ? 45 : 300);
  const speedKmh = options.averageSpeedKmh ?? 45;
  const excludedIds = new Set(options.excludeSupplierIds ?? []);

  const excludedReasons: string[] = [];

  const safeCandidates = suppliers.filter((supplier) => {
    if (excludedIds.has(supplier.id)) {
      excludedReasons.push(`${supplier.id} excluded by route veto/negotiation`);
      return false;
    }
    if (supplier.status === 'WEATHER_RISK') {
      excludedReasons.push(`${supplier.id} excluded (WEATHER_RISK)`);
      return false;
    }
    if (supplier.dispatchCapacity <= 0) {
      excludedReasons.push(`${supplier.id} excluded (0 dispatch bays)`);
      return false;
    }
    if ((supplier.inventory[category] ?? 0) <= 0) {
      return false;
    }
    const insideHazard = hazards.some(
      (h) => haversineDistanceKm(supplier, h) <= h.radiusKm
    );
    if (insideHazard) {
      excludedReasons.push(`${supplier.id} inside active hazard radius`);
      return false;
    }
    return true;
  });

  if (safeCandidates.length === 0) {
    return {
      supplier: null,
      allocatedQuantity: 0,
      score: 0,
      reasoning: `No weather-safe operational depot currently holds ${category} stock.`,
      counterfactual:
        excludedReasons.length > 0
          ? `Excluded depots: ${excludedReasons.join('; ')}.`
          : 'Zero eligible warehouses in theater.',
      splits: [],
      rankedCandidates: [],
    };
  }

  const scored: SupplierCandidateScore[] = safeCandidates.map((supplier) => {
    const distKm = haversineDistanceKm(supplier, hub);
    const estimatedTransitMinutes = Math.max(4, Math.round((distKm / speedKmh) * 60));
    const available = supplier.inventory[category] ?? 0;
    const hasFullStock = available >= quantity;
    const stockRatio = Math.min(1.5, available / Math.max(1, quantity));
    const lowStockPenalty = supplier.status === 'LOW_STOCK' ? 15 : 0;

    // Cold-chain TTL scoring: reward cold-chain capability and penalize routes nearing or exceeding TTL
    const coldChainBonus = isColdChain && supplier.coldChainCapable ? 22 : 0;
    const ttlMargin = spoilageTtl - estimatedTransitMinutes;
    const ttlAdjustment = isColdChain
      ? ttlMargin < 0
        ? -120
        : Math.min(20, ttlMargin * 0.5)
      : 0;

    const score = Number(
      (
        100 +
        (hasFullStock ? 45 : 0) +
        stockRatio * 12 +
        coldChainBonus +
        ttlAdjustment -
        distKm * 1.8 -
        lowStockPenalty
      ).toFixed(2)
    );

    return {
      supplier,
      distKm,
      estimatedTransitMinutes,
      available,
      hasFullStock,
      score,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored[0];
  const runnerUp = scored[1];

  const splits: Array<{ supplier: SupplierWarehouse; quantity: number }> = [];
  let remaining = Math.max(0, quantity);
  for (const entry of scored) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, entry.available);
    if (take > 0) {
      splits.push({ supplier: entry.supplier, quantity: take });
      remaining -= take;
    }
  }

  if (!top) {
    return {
      supplier: null,
      allocatedQuantity: 0,
      score: 0,
      reasoning: `No eligible regional depot could safely fulfill ${category} within ${spoilageTtl}m TTL.`,
      counterfactual:
        excludedReasons.join('; ') || 'No eligible operational regional depots available.',
      splits: [],
      rankedCandidates: [],
    };
  }

  const allocatedQuantity = splits[0]?.quantity ?? 0;
  const reasoning = top.hasFullStock
    ? `Selected ${top.supplier.name} (${top.distKm.toFixed(1)} km, ~${top.estimatedTransitMinutes}m transit, ${top.available} ${category} units).`
    : `Primary allocation from ${top.supplier.name} (${allocatedQuantity}/${quantity} ${category}) with ${Math.max(0, splits.length - 1)} split depot(s).`;

  const runnerUpNote = runnerUp
    ? `${top.supplier.id} (${top.score}) beat ${runnerUp.supplier.id} (${runnerUp.score}): ${Math.abs(
        top.distKm - runnerUp.distKm
      ).toFixed(1)} km delta${isColdChain ? `, ${top.estimatedTransitMinutes}m vs ${spoilageTtl}m cold-chain TTL` : ''}.`
    : `${top.supplier.id} was the sole eligible depot (${top.distKm.toFixed(1)} km).`;

  const counterfactual = excludedReasons.length
    ? `${runnerUpNote} Excluded: ${excludedReasons.slice(0, 2).join('; ')}.`
    : runnerUpNote;

  return {
    supplier: top.supplier,
    allocatedQuantity,
    score: top.score,
    reasoning,
    counterfactual,
    splits,
    rankedCandidates: scored,
  };
}
