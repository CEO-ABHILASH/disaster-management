/**
 * @module lib/constants
 * Centralized domain, telemetry, rate-limit, cold-chain, and simulation constants
 * shared across server route handlers, optimization solvers, hooks, and UI surfaces.
 */

/** Default Hyderabad Metro map viewport center in [lng, lat] GeoJSON order. */
export const DEFAULT_MAP_CENTER: [number, number] = [78.4867, 17.385];

/** Default Leaflet zoom level for regional flood & supply chain oversight. */
export const DEFAULT_MAP_ZOOM = 11.4;

/** Default latitude/longitude coordinates probed for regional weather telemetry. */
export const DEFAULT_WEATHER_COORDS = {
  lat: 17.415,
  lng: 78.445,
} as const;

/** Interval in milliseconds for ticking the autonomous watchdog countdown. */
export const WATCHDOG_TICK_MS = 1000;

/** Autonomous watchdog sweep cadence in seconds (`AUTO-SWARM: ACTIVE (15s)`). */
export const WATCHDOG_SWEEP_SECONDS = 15;

/** Interval in milliseconds for perishable cold-chain thermal TTL decay ticks. */
export const COLD_CHAIN_DECAY_INTERVAL_MS = 15_000;

/** Interval in milliseconds for discrete React vehicle coordinate updates. */
export const VEHICLE_STEP_INTERVAL_MS = 2200;

/** Regulated pharmaceutical cold-chain transport temperature band in degrees Celsius. */
export const COLD_CHAIN_SAFE_TEMP_RANGE_C = {
  min: 2.0,
  max: 8.0,
  target: 2.4,
} as const;

/** Default remaining cold-chain spoilage deadline in minutes when unspecified. */
export const DEFAULT_COLD_CHAIN_TTL_MINUTES = 45;

/** Minimum acceptable route safety score (0–100) before Safe-Route Navigator enforces detours. */
export const MIN_SAFE_CORRIDOR_SCORE = 75;

/** Earth spherical radius and latitude projection factor in kilometers. */
export const EARTH_RADIUS_KM = 6371;
export const KM_PER_DEG_LAT = 111.32;

/** Sliding rate-limit refill window and per-endpoint request capacities per IP. */
export const RATE_LIMIT_WINDOW_MS = 60_000;
export const API_RATE_LIMITS = {
  weather: 40,
  routes: 40,
  swarm: 25,
  copilot: 20,
  aiStatus: 60,
  vision: 15,
} as const;

/** Default in-memory TTL cache lifetime (60 seconds). */
export const TTL_CACHE_DEFAULT_MS = 60_000;

/** Maximum retained telemetry items in live Swarm Agent Feed and Audit Terminal logs. */
export const MAX_TELEMETRY_LOG_ITEMS = 60;

/** Weather severity thresholds used to classify meteorological hazards deterministically. */
export const HAZARD_SEVERITY_THRESHOLDS = {
  extremeWindKmh: 70,
  highWindKmh: 50,
  extremeRainMm: 80,
  highRainMm: 40,
} as const;

/** Versioned localStorage persistence keys hydrated safely post-mount. */
export const STORAGE_KEYS = {
  orders: 'resqai:v1:orders',
  tickets: 'resqai:v1:fieldTickets',
  hazards: 'resqai:v1:hazards',
  hubs: 'resqai:v1:hubs',
  vehicles: 'resqai:v1:vehicles',
} as const;

/** Sequenced timing milestones (ms) for the 1-click 20-second guided crisis demo. */
export const GUIDED_DEMO_TIMINGS_MS = {
  stepFloodAt: 0,
  stepSwarmAt: 4000,
  stepMedicalAt: 9000,
  stepRerouteHighlightAt: 15000,
  completeAt: 20000,
} as const;
