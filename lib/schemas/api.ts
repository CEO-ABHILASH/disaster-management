import { z } from 'zod';

/** Tuple schema validating a GeoJSON `[lng, lat]` coordinate pair within WGS84 bounds. */
export const coordPairSchema = z.tuple([
  z.number().finite().min(-180).max(180),
  z.number().finite().min(-90).max(90),
]);

/** Bounded schema for active weather or infrastructure hazard polygons. */
export const hazardSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(120).optional(),
  type: z.enum(['FLOOD', 'SEVERE_STORM', 'LANDSLIDE', 'ROAD_COLLAPSE']),
  severity: z.enum(['EXTREME', 'HIGH', 'MODERATE']),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  radiusKm: z.number().finite().positive().max(200),
  windSpeedKmh: z.number().finite().min(0).max(400),
  precipitationMm: z.number().finite().min(0).max(1000),
  advisory: z.string().trim().min(1).max(400),
});

/** Bounded inventory counts across the five supply categories. */
export const inventorySchema = z.object({
  WATER: z.number().finite().min(0).max(10_000_000),
  FOOD_RATIONS: z.number().finite().min(0).max(10_000_000),
  MEDICAL_KITS: z.number().finite().min(0).max(10_000_000),
  GENERATORS: z.number().finite().min(0).max(100_000),
  FUEL: z.number().finite().min(0).max(10_000_000),
});

/** Partial inventory allocation map for individual dispatch orders. */
export const partialInventorySchema = z.object({
  WATER: z.number().finite().min(0).max(10_000_000).optional(),
  FOOD_RATIONS: z.number().finite().min(0).max(10_000_000).optional(),
  MEDICAL_KITS: z.number().finite().min(0).max(10_000_000).optional(),
  GENERATORS: z.number().finite().min(0).max(100_000).optional(),
  FUEL: z.number().finite().min(0).max(10_000_000).optional(),
});

/** Bounded schema for regional supplier depots. */
export const supplierSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(140),
  region: z.string().trim().min(1).max(120),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  status: z.enum(['OPERATIONAL', 'LOW_STOCK', 'WEATHER_RISK']),
  inventory: inventorySchema,
  dispatchCapacity: z.number().int().min(0).max(500),
  coldChainCapable: z.boolean().optional(),
});

/** Bounded schema for disaster relief destination hubs. */
export const hubSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(140),
  region: z.string().trim().min(1).max(120).optional(),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  urgency: z.enum(['CRITICAL', 'HIGH', 'MODERATE']),
  populationAffected: z.number().finite().min(0).max(50_000_000),
  requiredSupplies: inventorySchema,
  coldChainUrgent: z.boolean().optional(),
});

/** Bounded schema for fleet logistics and patrol vehicles. */
export const vehicleSchema = z.object({
  id: z.string().trim().min(1).max(64),
  callsign: z.string().trim().min(1).max(64),
  type: z.enum([
    'HEAVY_TRUCK',
    'ALL_TERRAIN_VAN',
    'MEDICAL_COLD_CHAIN',
    'POLICE_ESCORT',
  ]),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  status: z.enum(['IDLE', 'EN_ROUTE', 'REROUTING', 'DELIVERING']),
  capacityUnits: z.number().finite().positive().max(100_000),
  assignedOrderId: z.string().trim().min(1).max(64).nullable(),
  currentRoute: z.array(coordPairSchema).max(500),
  blockedRoute: z.array(coordPairSchema).max(500).optional(),
  etaMinutes: z.number().finite().min(0).max(10_000),
  speedKmh: z.number().finite().min(0).max(250).optional(),
  fuelPercent: z.number().finite().min(0).max(100).optional(),
  routeSafetyScore: z.number().finite().min(0).max(100).optional(),
  cargoTempC: z.number().finite().min(-30).max(50).optional(),
  coldChainSupported: z.boolean().optional(),
});

/** Bounded schema for autonomous or manual relief dispatch orders. */
export const orderSchema = z.object({
  id: z.string().trim().min(1).max(64),
  supplierId: z.string().trim().min(1).max(64),
  hubId: z.string().trim().min(1).max(64),
  vehicleId: z.string().trim().min(1).max(64),
  items: partialInventorySchema,
  status: z.enum([
    'PENDING',
    'APPROVED_BY_SWARM',
    'IN_TRANSIT',
    'REROUTED',
    'DELIVERED',
    'REJECTED_BY_GUARDRAIL',
    'CANCELLED',
  ]),
  routeSafetyScore: z.number().finite().min(0).max(100),
  isColdChain: z.boolean().default(false),
  spoilageMinutesRemaining: z.number().finite().min(0).max(10_000).default(180),
  createdAt: z.string().trim().min(1).max(64),
  distanceKm: z.number().finite().min(0).max(50_000).optional(),
  etaMinutes: z.number().finite().min(0).max(10_000).optional(),
  reasoning: z.string().trim().min(1).max(600).optional(),
  counterfactual: z.string().trim().min(1).max(600).optional(),
});

/** Bounded POST schema for `/api/swarm`. */
export const swarmRequestSchema = z.object({
  suppliers: z.array(supplierSchema).min(1).max(50),
  hubs: z.array(hubSchema).min(1).max(50),
  vehicles: z.array(vehicleSchema).min(1).max(100),
  hazards: z.array(hazardSchema).max(50),
  existingOrders: z.array(orderSchema).max(200).optional(),
  scenarioEvent: z
    .enum([
      'ROUTINE_CYCLE',
      'FLASH_FLOOD_HIGHWAY',
      'CRITICAL_MEDICAL_SHORTAGE',
      'SUPPLIER_WEATHER_LOCKDOWN',
    ])
    .optional(),
});

/** Bounded schema validating Citizen/Field Portal submissions. */
export const fieldRequestSchema = z.object({
  requesterName: z
    .string()
    .trim()
    .min(2, 'Enter coordinator or citizen name (min 2 chars)')
    .max(80),
  requestType: z.enum(['SUPPLY_REQUEST', 'HAZARD_REPORT']),
  locationLabel: z
    .string()
    .trim()
    .min(2, 'Specify camp or corridor location')
    .max(100),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  hubId: z.string().trim().min(1).max(64).optional(),
  category: z
    .enum(['WATER', 'FOOD_RATIONS', 'MEDICAL_KITS', 'GENERATORS', 'FUEL'])
    .optional(),
  quantity: z.number().int().min(1).max(20_000).optional(),
  hazardType: z
    .enum(['FLOOD', 'SEVERE_STORM', 'LANDSLIDE', 'ROAD_COLLAPSE'])
    .optional(),
  urgency: z.enum(['CRITICAL', 'HIGH', 'MODERATE']),
  notes: z
    .string()
    .trim()
    .min(4, 'Add situational details (min 4 chars)')
    .max(400),
});

/** Bounded POST schema for `/api/vision`. */
export const visionRequestSchema = z
  .object({
    imageBase64: z.string().trim().min(16).max(2_800_000).optional(),
    mimeType: z
      .enum(['image/jpeg', 'image/png', 'image/webp'])
      .default('image/jpeg'),
    presetId: z
      .enum(['FLOODED_CAUSEWAY', 'BLOCKED_DEBRIS', 'CLEAR_CORRIDOR'])
      .optional(),
    locationLabel: z.string().trim().min(1).max(120).optional(),
    useGeminiAI: z.boolean().optional(),
  })
  .refine((v) => Boolean(v.imageBase64 || v.presetId), {
    message: 'Provide either an imageBase64 payload or a sample presetId.',
  });
