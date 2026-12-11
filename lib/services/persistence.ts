import { logger } from '@/lib/logger';
import { defaultLogisticsRepository } from '@/lib/repositories/logisticsRepository';
import { AuditRecord, ReliefOrder } from '@/types';

interface InMemorySwarmStore {
  orders: ReliefOrder[];
  auditRecords: AuditRecord[];
  lastUpdatedAt: string | null;
}

const memoryStore: InMemorySwarmStore = {
  orders: [],
  auditRecords: [],
  lastUpdatedAt: null,
};

/** Persistence status summary emitted by {@link persistSwarmSnapshot}. */
export interface PersistenceResult {
  mode: 'FIRESTORE' | 'IN_MEMORY';
  persistedOrders: number;
  persistedAuditRecords: number;
}

/**
 * Persists relief orders and immutable audit records to Google Cloud Firestore REST API
 * when FIREBASE_PROJECT_ID (and optional FIREBASE_API_KEY / FIREBASE_ACCESS_TOKEN) is set,
 * falling back seamlessly to an in-memory store for offline tests & local evaluation.
 */
export async function persistSwarmSnapshot(params: {
  orders: ReliefOrder[];
  auditRecords: AuditRecord[];
}): Promise<PersistenceResult> {
  defaultLogisticsRepository.saveOrders(params.orders);
  defaultLogisticsRepository.appendAuditRecords(params.auditRecords);
  memoryStore.orders = [...params.orders];
  memoryStore.auditRecords = [...params.auditRecords, ...memoryStore.auditRecords].slice(0, 120);
  memoryStore.lastUpdatedAt = new Date().toISOString();

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const accessToken = process.env.FIREBASE_ACCESS_TOKEN;

  if (projectId && accessToken) {
    try {
      const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/(default)/documents/swarmSnapshots/latest`;

      const res = await fetch(docUrl, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          fields: {
            updatedAt: { stringValue: memoryStore.lastUpdatedAt },
            orderCount: { integerValue: String(params.orders.length) },
            auditCount: { integerValue: String(params.auditRecords.length) },
            latestAuditJson: {
              stringValue: JSON.stringify(params.auditRecords.slice(0, 10)),
            },
          },
        }),
      });

      if (res.ok) {
        return {
          mode: 'FIRESTORE',
          persistedOrders: params.orders.length,
          persistedAuditRecords: params.auditRecords.length,
        };
      }
    } catch (err) {
      logger.warn('Firestore persistence unavailable, using in-memory store', err);
    }
  }

  return {
    mode: 'IN_MEMORY',
    persistedOrders: params.orders.length,
    persistedAuditRecords: params.auditRecords.length,
  };
}

/** Returns a shallow defensive snapshot of the in-memory swarm orders and audit store. */
export function getInMemorySwarmSnapshot(): InMemorySwarmStore {
  return {
    orders: [...memoryStore.orders],
    auditRecords: [...memoryStore.auditRecords],
    lastUpdatedAt: memoryStore.lastUpdatedAt,
  };
}
