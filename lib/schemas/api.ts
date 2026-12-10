import { z } from 'zod';

export const coordPairSchema = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);

export const hazardSchema = z.object({
  id: z.string().min(1),
  name: z.string().optional(),
  type: z.enum(['FLOOD', 'SEVERE_STORM', 'LANDSLIDE', 'ROAD_COLLAPSE']),
  severity: z.enum(['EXTREME', 'HIGH', 'MODERATE']),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  radiusKm: z.number().positive().max(200),
  windSpeedKmh: z.number().min(0).max(400),
  precipitationMm: z.number().min(0).max(1000),
  advisory: z.string().min(1),
});

export const inventorySchema = z.object({
  WATER: z.number().min(0),
  FOOD_RATIONS: z.number().min(0),
  MEDICAL_KITS: z.number().min(0),
  GENERATORS: z.number().min(0),
  FUEL: z.number().min(0),
});

export const partialInventorySchema = z.object({
  WATER: z.number().min(0).optional(),
  FOOD_RATIONS: z.number().min(0).optional(),
  MEDICAL_KITS: z.number().min(0).optional(),
  GENERATORS: z.number().min(0).optional(),
  FUEL: z.number().min(0).optional(),
});

export const supplierSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  region: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  status: z.enum(['OPERATIONAL', 'LOW_STOCK', 'WEATHER_RISK']),
  inventory: inventorySchema,
  dispatchCapacity: z.number().int().min(0),
  coldChainCapable: z.boolean().optional(),
});

export const hubSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  region: z.string().optional(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  urgency: z.enum(['CRITICAL', 'HIGH', 'MODERATE']),
  populationAffected: z.number().min(0),
  requiredSupplies: inventorySchema,
  coldChainUrgent: z.boolean().optional(),
});

export const vehicleSchema = z.object({
  id: z.string().min(1),
  callsign: z.string().min(1),
  type: z.enum([
    'HEAVY_TRUCK',
    'ALL_TERRAIN_VAN',
    'MEDICAL_COLD_CHAIN',
    'POLICE_ESCORT',
  ]),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  status: z.enum(['IDLE', 'EN_ROUTE', 'REROUTING', 'DELIVERING']),
  capacityUnits: z.number().positive(),
  assignedOrderId: z.string().nullable(),
  currentRoute: z.array(coordPairSchema),
  blockedRoute: z.array(coordPairSchema).optional(),
  etaMinutes: z.number().min(0),
  speedKmh: z.number().min(0).optional(),
  fuelPercent: z.number().min(0).max(100).optional(),
  routeSafetyScore: z.number().min(0).max(100).optional(),
  cargoTempC: z.number().min(-30).max(50).optional(),
  coldChainSupported: z.boolean().optional(),
});

export const orderSchema = z.object({
  id: z.string().min(1),
  supplierId: z.string().min(1),
  hubId: z.string().min(1),
  vehicleId: z.string().min(1),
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
  routeSafetyScore: z.number().min(0).max(100),
  isColdChain: z.boolean().default(false),
  spoilageMinutesRemaining: z.number().min(0).default(180),
  createdAt: z.string().min(1),
  distanceKm: z.number().min(0).optional(),
  etaMinutes: z.number().min(0).optional(),
  reasoning: z.string().optional(),
  counterfactual: z.string().optional(),
});

export const swarmRequestSchema = z.object({
  suppliers: z.array(supplierSchema).min(1),
  hubs: z.array(hubSchema).min(1),
  vehicles: z.array(vehicleSchema).min(1),
  hazards: z.array(hazardSchema),
  existingOrders: z.array(orderSchema).optional(),
  scenarioEvent: z
    .enum([
      'ROUTINE_CYCLE',
      'FLASH_FLOOD_HIGHWAY',
      'CRITICAL_MEDICAL_SHORTAGE',
      'SUPPLIER_WEATHER_LOCKDOWN',
    ])
    .optional(),
});

export const fieldRequestSchema = z.object({
  requesterName: z.string().min(2, 'Enter coordinator or citizen name (min 2 chars)').max(80),
  requestType: z.enum(['SUPPLY_REQUEST', 'HAZARD_REPORT']),
  locationLabel: z.string().min(2, 'Specify camp or corridor location').max(100),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  hubId: z.string().optional(),
  category: z.enum(['WATER', 'FOOD_RATIONS', 'MEDICAL_KITS', 'GENERATORS', 'FUEL']).optional(),
  quantity: z.number().int().min(1).max(20000).optional(),
  hazardType: z.enum(['FLOOD', 'SEVERE_STORM', 'LANDSLIDE', 'ROAD_COLLAPSE']).optional(),
  urgency: z.enum(['CRITICAL', 'HIGH', 'MODERATE']),
  notes: z.string().min(4, 'Add situational details (min 4 chars)').max(400),
});

export const visionRequestSchema = z
  .object({
    imageBase64: z.string().min(16).max(2_800_000).optional(),
    mimeType: z
      .enum(['image/jpeg', 'image/png', 'image/webp'])
      .default('image/jpeg'),
    presetId: z
      .enum(['FLOODED_CAUSEWAY', 'BLOCKED_DEBRIS', 'CLEAR_CORRIDOR'])
      .optional(),
    locationLabel: z.string().max(120).optional(),
    useGeminiAI: z.boolean().optional(),
  })
  .refine((v) => Boolean(v.imageBase64 || v.presetId), {
    message: 'Provide either an imageBase64 payload or a sample presetId.',
  });
