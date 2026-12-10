import {
  INITIAL_AUDIT_RECORDS,
  INITIAL_FIELD_TICKETS,
  INITIAL_ORDERS,
} from '@/data/logisticsData';
import { OrderStatus, transitionOrder } from '@/lib/models/stateMachine';
import { AuditRecord, FieldTicket, ReliefOrder } from '@/types';

/**
 * Persistence contract for relief orders, immutable audit logs, and responder tickets.
 */
export interface LogisticsRepository {
  getOrders(): ReliefOrder[];
  getOrderById(id: string): ReliefOrder | undefined;
  saveOrders(orders: ReliefOrder[]): void;
  upsertOrder(order: ReliefOrder): void;
  transitionOrderStatus(
    orderId: string,
    nextStatus: OrderStatus,
    reasoningUpdate?: string
  ): ReliefOrder;
  getAuditRecords(): AuditRecord[];
  appendAuditRecords(records: AuditRecord[]): void;
  getTickets(): FieldTicket[];
  upsertTicket(ticket: FieldTicket): void;
  reset(): void;
}

export interface RepositoryHooks {
  onOrdersSaved?: (orders: ReliefOrder[], audits: AuditRecord[]) => void;
}

export class MemoryLogisticsRepository implements LogisticsRepository {
  private orders: ReliefOrder[];
  private auditRecords: AuditRecord[];
  private tickets: FieldTicket[];
  private hooks: RepositoryHooks;

  constructor(
    seed: {
      orders?: ReliefOrder[];
      auditRecords?: AuditRecord[];
      tickets?: FieldTicket[];
    } = {},
    hooks: RepositoryHooks = {}
  ) {
    this.orders = [...(seed.orders ?? INITIAL_ORDERS)];
    this.auditRecords = [...(seed.auditRecords ?? INITIAL_AUDIT_RECORDS)];
    this.tickets = [...(seed.tickets ?? INITIAL_FIELD_TICKETS)];
    this.hooks = hooks;
  }

  getOrders(): ReliefOrder[] {
    return [...this.orders];
  }

  getOrderById(id: string): ReliefOrder | undefined {
    return this.orders.find((o) => o.id === id);
  }

  saveOrders(orders: ReliefOrder[]): void {
    this.orders = [...orders];
    this.hooks.onOrdersSaved?.(this.getOrders(), this.getAuditRecords());
  }

  upsertOrder(order: ReliefOrder): void {
    const idx = this.orders.findIndex((o) => o.id === order.id);
    if (idx >= 0) {
      this.orders[idx] = order;
    } else {
      this.orders.unshift(order);
    }
    this.hooks.onOrdersSaved?.(this.getOrders(), this.getAuditRecords());
  }

  transitionOrderStatus(
    orderId: string,
    nextStatus: OrderStatus,
    reasoningUpdate?: string
  ): ReliefOrder {
    const idx = this.orders.findIndex((o) => o.id === orderId);
    const existingOrder = idx >= 0 ? this.orders[idx] : undefined;
    if (!existingOrder) {
      throw new Error(`Order ${orderId} not found in repository.`);
    }
    const updated = transitionOrder(existingOrder, nextStatus, reasoningUpdate);
    this.orders[idx] = updated;
    this.hooks.onOrdersSaved?.(this.getOrders(), this.getAuditRecords());
    return updated;
  }

  getAuditRecords(): AuditRecord[] {
    return [...this.auditRecords];
  }

  appendAuditRecords(records: AuditRecord[]): void {
    this.auditRecords = [...records, ...this.auditRecords].slice(0, 150);
  }

  getTickets(): FieldTicket[] {
    return [...this.tickets];
  }

  upsertTicket(ticket: FieldTicket): void {
    const idx = this.tickets.findIndex((t) => t.id === ticket.id);
    if (idx >= 0) {
      this.tickets[idx] = ticket;
    } else {
      this.tickets.unshift(ticket);
    }
  }

  reset(): void {
    this.orders = [...INITIAL_ORDERS];
    this.auditRecords = [...INITIAL_AUDIT_RECORDS];
    this.tickets = [...INITIAL_FIELD_TICKETS];
  }
}

export const defaultLogisticsRepository = new MemoryLogisticsRepository();
