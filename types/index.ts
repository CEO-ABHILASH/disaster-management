export type SupplyCategory =
  | 'WATER'
  | 'FOOD_RATIONS'
  | 'MEDICAL_KITS'
  | 'GENERATORS'
  | 'FUEL';

export const SUPPLY_CATEGORIES: SupplyCategory[] = [
  'WATER',
  'FOOD_RATIONS',
  'MEDICAL_KITS',
  'GENERATORS',
  'FUEL',
];

export const SUPPLY_LABELS: Record<SupplyCategory, string> = {
  WATER: 'Potable Water (L)',
  FOOD_RATIONS: 'Food Rations (Cases)',
  MEDICAL_KITS: 'Medical Kits (Units)',
  GENERATORS: 'Power Generators',
  FUEL: 'Diesel / Gen Fuel (L)',
};

export interface SupplierWarehouse {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  status: 'OPERATIONAL' | 'LOW_STOCK' | 'WEATHER_RISK';
  inventory: Record<SupplyCategory, number>;
  dispatchCapacity: number;
  coldChainCapable?: boolean;
}

export interface ReliefHub {
  id: string;
  name: string;
  region?: string;
  lat: number;
  lng: number;
  urgency: 'CRITICAL' | 'HIGH' | 'MODERATE';
  populationAffected: number;
  requiredSupplies: Record<SupplyCategory, number>;
  coldChainUrgent?: boolean;
}

export interface WeatherHazardZone {
  id: string;
  name?: string;
  type: 'FLOOD' | 'SEVERE_STORM' | 'LANDSLIDE' | 'ROAD_COLLAPSE';
  severity: 'EXTREME' | 'HIGH' | 'MODERATE';
  lat: number;
  lng: number;
  radiusKm: number;
  windSpeedKmh: number;
  precipitationMm: number;
  advisory: string;
}

export type MapStyleMode = 'satellite' | 'normal' | 'dark';

export type SupervisorDepartment = 'MEDICAL' | 'LOGISTICS' | 'POLICE' | 'HQ';

export interface FieldTicket {
  id: string;
  requestType: 'SUPPLY_REQUEST' | 'HAZARD_REPORT';
  department: Exclude<SupervisorDepartment, 'HQ'>;
  requesterName: string;
  locationLabel: string;
  lat: number;
  lng: number;
  hubId?: string;
  category?: SupplyCategory;
  quantity?: number;
  hazardType?: WeatherHazardZone['type'];
  urgency: 'CRITICAL' | 'HIGH' | 'MODERATE';
  notes: string;
  status:
    | 'PENDING_REVIEW'
    | 'SWARM_MATCHED'
    | 'DISPATCHED'
    | 'ESCORT_ASSIGNED'
    | 'REROUTED'
    | 'RESOLVED';
  linkedOrderId?: string;
  linkedHazardId?: string;
  assignedEscortId?: string;
  aiRecommendation?: string;
  counterfactual?: string;
  createdAt: string;
}

export interface LogisticsVehicle {
  id: string;
  callsign: string;
  type:
    | 'HEAVY_TRUCK'
    | 'ALL_TERRAIN_VAN'
    | 'MEDICAL_COLD_CHAIN'
    | 'POLICE_ESCORT';
  lat: number;
  lng: number;
  status: 'IDLE' | 'EN_ROUTE' | 'REROUTING' | 'DELIVERING';
  capacityUnits: number;
  assignedOrderId: string | null;
  /** GeoJSON coordinate pairs [lng, lat] along the active safe delivery corridor */
  currentRoute: [number, number][];
  /** Blocked direct path [lng, lat][] retained to visualize hazard avoidance / ROUTE_VETO */
  blockedRoute?: [number, number][];
  etaMinutes: number;
  speedKmh?: number;
  fuelPercent?: number;
  routeSafetyScore?: number;
  cargoTempC?: number;
  coldChainSupported?: boolean;
}

export interface ReliefOrder {
  id: string;
  supplierId: string;
  hubId: string;
  vehicleId: string;
  items: Partial<Record<SupplyCategory, number>>;
  status:
    | 'PENDING'
    | 'APPROVED_BY_SWARM'
    | 'IN_TRANSIT'
    | 'REROUTED'
    | 'DELIVERED'
    | 'REJECTED_BY_GUARDRAIL'
    | 'CANCELLED';
  routeSafetyScore: number;
  isColdChain: boolean;
  spoilageMinutesRemaining: number;
  createdAt: string;
  distanceKm?: number;
  etaMinutes?: number;
  reasoning?: string;
  counterfactual?: string;
}

export type SwarmAgentRole =
  | 'WEATHER_SENTINEL'
  | 'SUPPLIER_OPTIMIZER'
  | 'SAFE_ROUTE_NAVIGATOR'
  | 'SWARM_COORDINATOR';

export type SwarmEventType =
  | 'INFO'
  | 'ROUTE_VETO'
  | 'GUARDRAIL_PASS'
  | 'GUARDRAIL_BLOCK'
  | 'COLD_CHAIN_PRIORITY'
  | 'HANDOFF';

export interface SwarmAgentLog {
  id: string;
  timestamp: string;
  agentRole: SwarmAgentRole;
  action: string;
  reasoning: string;
  targetEntityId: string;
  confidence: number;
  eventType?: SwarmEventType;
  counterfactual?: string;
  latencyMs?: number;
  modelName?: string;
}

export interface AuditRecord {
  id: string;
  timestamp: string;
  actor: string;
  decisionType:
    | 'DISPATCH_APPROVED'
    | 'DISPATCH_REJECTED'
    | 'ROUTE_VETO'
    | 'COLD_CHAIN_ESCALATED'
    | 'WEATHER_LOCKDOWN';
  verdict: 'PASS' | 'BLOCK' | 'VETO';
  entityId: string;
  rule: string;
  details: string;
  metadata?: Record<string, string | number | boolean>;
}

export type SwarmScenarioEvent =
  | 'ROUTINE_CYCLE'
  | 'FLASH_FLOOD_HIGHWAY'
  | 'CRITICAL_MEDICAL_SHORTAGE'
  | 'SUPPLIER_WEATHER_LOCKDOWN';

export interface WeatherTelemetry {
  lat: number;
  lng: number;
  temperatureC: number;
  windSpeedKmh: number;
  precipitationMm: number;
  weatherCode: number;
  conditionSummary: string;
  source: 'OPEN_METEO_LIVE' | 'TELEMETRY_FALLBACK';
  observedAt: string;
  nearbyHazards: WeatherHazardZone[];
  cacheHit?: boolean;
}

export interface CityPreset {
  id: string;
  name: string;
  center: [number, number]; // [lng, lat]
  zoom: number;
  regionLabel: string;
}

export interface SafeRouteResult {
  coordinates: [number, number][]; // [lng, lat]
  directPath: [number, number][]; // [lng, lat]
  distanceKm: number;
  durationMinutes: number;
  safetyScore: number;
  avoidedHazardIds: string[];
  usedDetour: boolean;
  provider: 'GOOGLE_ROUTES_API' | 'OPEN_ROUTE_SERVICE' | 'SWARM_GEOMETRIC_DETOUR';
  cacheHit?: boolean;
}

export interface SwarmCycleResult {
  orders: ReliefOrder[];
  vehicles: LogisticsVehicle[];
  suppliers: SupplierWarehouse[];
  hubs: ReliefHub[];
  hazards: WeatherHazardZone[];
  agentLogs: SwarmAgentLog[];
  auditRecords: AuditRecord[];
  reasoningSource: 'GEMINI_SWARM_AI' | 'DETERMINISTIC_SWARM_ENGINE';
  persistenceMode: 'FIRESTORE' | 'IN_MEMORY';
}

export type CopilotDirectiveIntent =
  | 'INJECT_HAZARD'
  | 'REPRIORITIZE_HUB'
  | 'TRIGGER_SWARM_CYCLE'
  | 'EXPLAIN_DECISION';

export interface CopilotResponse {
  intent: CopilotDirectiveIntent;
  summary: string;
  counterfactual: string;
  source: 'GEMINI_SWARM_AI' | 'DETERMINISTIC_SWARM_ENGINE';
  swarmResult?: SwarmCycleResult;
}

export type VisionPresetId =
  | 'FLOODED_CAUSEWAY'
  | 'BLOCKED_DEBRIS'
  | 'CLEAR_CORRIDOR';

export interface VisionHazardAssessment {
  hazardType: WeatherHazardZone['type'] | 'CLEAR';
  severity: 'EXTREME' | 'HIGH' | 'MODERATE' | 'LOW';
  passableForHeavyTruck: boolean;
  recommendedVehicleType:
    | 'ALL_TERRAIN_VAN'
    | 'HEAVY_TRUCK'
    | 'MEDICAL_COLD_CHAIN';
  estimatedWaterDepthCm: number;
  confidence: number;
  tacticalSummary: string;
  source: 'GEMINI_VISION_AI' | 'DETERMINISTIC_VISION_FALLBACK';
  model: string;
}

export interface GeminiTelemetryStatus {
  status: 'ok';
  configured: boolean;
  model: string;
  provider: 'Google AI Studio (@google/genai)';
  mode: 'LIVE_GEMINI' | 'DETERMINISTIC_FALLBACK';
  statusLabel: string;
  routesConfigured: boolean;
  firestoreConfigured: boolean;
  checkedAt: string;
}

