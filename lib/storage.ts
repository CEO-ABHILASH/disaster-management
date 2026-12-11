import { STORAGE_KEYS } from '@/lib/constants';
import {
  FieldTicket,
  LogisticsVehicle,
  ReliefHub,
  ReliefOrder,
  WeatherHazardZone,
} from '@/types';

/** Snapshot of interactive crisis state persisted safely in browser localStorage. */
export interface PersistedSwarmState {
  orders?: ReliefOrder[];
  fieldTickets?: FieldTicket[];
  hazards?: WeatherHazardZone[];
  hubs?: ReliefHub[];
  vehicles?: LogisticsVehicle[];
}

function safeReadArray<T>(key: string): T[] | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as T[]) : undefined;
  } catch {
    return undefined;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private mode failures cleanly
  }
}

/**
 * Loads persisted swarm orders, field tickets, hubs, vehicles, and hazards from localStorage.
 * Must only be called inside client `useEffect` hooks to guarantee SSR hydration parity.
 */
export function loadPersistedSwarmState(): PersistedSwarmState {
  return {
    orders: safeReadArray<ReliefOrder>(STORAGE_KEYS.orders),
    fieldTickets: safeReadArray<FieldTicket>(STORAGE_KEYS.tickets),
    hazards: safeReadArray<WeatherHazardZone>(STORAGE_KEYS.hazards),
    hubs: safeReadArray<ReliefHub>(STORAGE_KEYS.hubs),
    vehicles: safeReadArray<LogisticsVehicle>(STORAGE_KEYS.vehicles),
  };
}

/**
 * Persists interactive orders, responder tickets, hubs, vehicles, and hazards to localStorage.
 */
export function savePersistedSwarmState(snapshot: PersistedSwarmState): void {
  if (snapshot.orders) safeWriteJson(STORAGE_KEYS.orders, snapshot.orders);
  if (snapshot.fieldTickets) safeWriteJson(STORAGE_KEYS.tickets, snapshot.fieldTickets);
  if (snapshot.hazards) safeWriteJson(STORAGE_KEYS.hazards, snapshot.hazards);
  if (snapshot.hubs) safeWriteJson(STORAGE_KEYS.hubs, snapshot.hubs);
  if (snapshot.vehicles) safeWriteJson(STORAGE_KEYS.vehicles, snapshot.vehicles);
}

/**
 * Clears all persisted RESQAI demo keys cleanly when resetting to seed telemetry.
 */
export function clearPersistedSwarmState(): void {
  if (typeof window === 'undefined') return;
  try {
    Object.values(STORAGE_KEYS).forEach((key) => {
      window.localStorage.removeItem(key);
    });
  } catch {
    // Ignore restricted storage exceptions
  }
}
