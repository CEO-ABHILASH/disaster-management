import { ReliefOrder } from '@/types';

export type OrderStatus = ReliefOrder['status'];

export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ['APPROVED_BY_SWARM', 'REJECTED_BY_GUARDRAIL', 'CANCELLED'],
  APPROVED_BY_SWARM: ['IN_TRANSIT', 'REROUTED', 'CANCELLED'],
  IN_TRANSIT: ['REROUTED', 'DELIVERED', 'CANCELLED'],
  REROUTED: ['IN_TRANSIT', 'DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  REJECTED_BY_GUARDRAIL: [],
  CANCELLED: [],
};

export class InvalidOrderTransitionError extends Error {
  readonly orderId: string;
  readonly fromStatus: OrderStatus;
  readonly toStatus: OrderStatus;

  constructor(orderId: string, fromStatus: OrderStatus, toStatus: OrderStatus) {
    super(
      `Illegal ReliefOrder lifecycle transition for ${orderId}: ${fromStatus} -> ${toStatus}`
    );
    this.name = 'InvalidOrderTransitionError';
    this.orderId = orderId;
    this.fromStatus = fromStatus;
    this.toStatus = toStatus;
  }
}

export function canTransitionOrderStatus(
  fromStatus: OrderStatus,
  toStatus: OrderStatus
): boolean {
  const allowed = ORDER_TRANSITIONS[fromStatus] ?? [];
  return allowed.includes(toStatus);
}

/**
 * Transitions a ReliefOrder cleanly along valid lifecycle edges.
 * Throws InvalidOrderTransitionError on illegal transitions (e.g. DELIVERED -> PENDING).
 */
export function transitionOrder(
  order: ReliefOrder,
  nextStatus: OrderStatus,
  reasoningUpdate?: string
): ReliefOrder {
  if (!canTransitionOrderStatus(order.status, nextStatus)) {
    throw new InvalidOrderTransitionError(order.id, order.status, nextStatus);
  }

  return {
    ...order,
    status: nextStatus,
    ...(reasoningUpdate ? { reasoning: reasoningUpdate } : {}),
  };
}
