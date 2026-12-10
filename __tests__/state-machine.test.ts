import { describe, expect, it } from 'vitest';
import { INITIAL_ORDERS } from '@/data/logisticsData';
import {
  canTransitionOrderStatus,
  InvalidOrderTransitionError,
  transitionOrder,
} from '@/lib/models/stateMachine';
import { MemoryLogisticsRepository } from '@/lib/repositories/logisticsRepository';
import { ReliefOrder } from '@/types';

describe('Order State Machine & Logistics Repository Abstraction', () => {
  const sampleOrder: ReliefOrder = {
    id: 'ORD-SM-001',
    supplierId: 'SUP-EAST-03',
    hubId: 'HUB-MUSI-01',
    vehicleId: 'VEH-MED-02',
    items: { MEDICAL_KITS: 400 },
    status: 'PENDING',
    routeSafetyScore: 95,
    isColdChain: true,
    spoilageMinutesRemaining: 42,
    createdAt: '2026-12-10T08:00:00Z',
  };

  it('allows valid ReliefOrder lifecycle transitions through delivery and cancellation', () => {
    const approved = transitionOrder(sampleOrder, 'APPROVED_BY_SWARM');
    expect(approved.status).toBe('APPROVED_BY_SWARM');

    const transit = transitionOrder(approved, 'IN_TRANSIT');
    expect(transit.status).toBe('IN_TRANSIT');

    const rerouted = transitionOrder(transit, 'REROUTED', 'Detoured around HAZ-FLOOD-01');
    expect(rerouted.status).toBe('REROUTED');
    expect(rerouted.reasoning).toContain('HAZ-FLOOD-01');

    const delivered = transitionOrder(rerouted, 'DELIVERED');
    expect(delivered.status).toBe('DELIVERED');

    expect(canTransitionOrderStatus('PENDING', 'CANCELLED')).toBe(true);
    const cancelled = transitionOrder(sampleOrder, 'CANCELLED');
    expect(cancelled.status).toBe('CANCELLED');
  });

  it('rejects illegal lifecycle transitions with InvalidOrderTransitionError', () => {
    const delivered = transitionOrder(
      transitionOrder(
        transitionOrder(sampleOrder, 'APPROVED_BY_SWARM'),
        'IN_TRANSIT'
      ),
      'DELIVERED'
    );

    expect(canTransitionOrderStatus('DELIVERED', 'PENDING')).toBe(false);
    expect(() => transitionOrder(delivered, 'PENDING')).toThrow(
      InvalidOrderTransitionError
    );

    expect(canTransitionOrderStatus('PENDING', 'DELIVERED')).toBe(false);
    expect(() => transitionOrder(sampleOrder, 'DELIVERED')).toThrow(
      InvalidOrderTransitionError
    );

    const cancelled = transitionOrder(sampleOrder, 'CANCELLED');
    expect(() => transitionOrder(cancelled, 'IN_TRANSIT')).toThrow(
      InvalidOrderTransitionError
    );
  });

  it('manages orders, state transitions, audits, and tickets through MemoryLogisticsRepository', () => {
    const repo = new MemoryLogisticsRepository();
    expect(repo.getOrders().length).toBe(INITIAL_ORDERS.length);

    repo.upsertOrder(sampleOrder);
    expect(repo.getOrderById('ORD-SM-001')?.status).toBe('PENDING');

    const updated = repo.transitionOrderStatus('ORD-SM-001', 'APPROVED_BY_SWARM');
    expect(updated.status).toBe('APPROVED_BY_SWARM');
    const inTransit = repo.transitionOrderStatus('ORD-SM-001', 'IN_TRANSIT');
    expect(inTransit.status).toBe('IN_TRANSIT');
  });

  it('enforces state machine constraints inside repository.transitionOrderStatus', () => {
    const repo = new MemoryLogisticsRepository({ orders: [sampleOrder] });
    expect(() => repo.transitionOrderStatus('ORD-SM-001', 'DELIVERED')).toThrow(
      InvalidOrderTransitionError
    );

    repo.transitionOrderStatus('ORD-SM-001', 'APPROVED_BY_SWARM');
    repo.transitionOrderStatus('ORD-SM-001', 'IN_TRANSIT');
    repo.transitionOrderStatus('ORD-SM-001', 'DELIVERED');

    expect(() => repo.transitionOrderStatus('ORD-SM-001', 'PENDING')).toThrow(
      InvalidOrderTransitionError
    );

    repo.reset();
    expect(repo.getOrderById('ORD-SM-001')).toBeUndefined();
    expect(repo.getOrders().length).toBe(INITIAL_ORDERS.length);
  });
});
