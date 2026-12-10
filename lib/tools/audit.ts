/**
 * @module lib/tools/audit
 * Immutable compliance audit log utilities for deterministic dispatch verification.
 */

import { AuditRecord } from '@/types';

/** Input shape accepted by `createAuditRecord`. */
export interface CreateAuditInput {
  actor: string;
  decisionType: AuditRecord['decisionType'];
  verdict: AuditRecord['verdict'];
  entityId: string;
  rule: string;
  details: string;
  metadata?: Record<string, string | number | boolean>;
}

/**
 * Creates a frozen, immutable AuditRecord entry for compliance & AuditTerminal rendering.
 */
export function createAuditRecord(input: CreateAuditInput): AuditRecord {
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const record: AuditRecord = {
    id: `AUD-${Date.now().toString().slice(-5)}-${suffix}`,
    timestamp: new Date().toISOString(),
    actor: input.actor,
    decisionType: input.decisionType,
    verdict: input.verdict,
    entityId: input.entityId,
    rule: input.rule,
    details: input.details,
    metadata: input.metadata ? { ...input.metadata } : undefined,
  };

  return Object.freeze(record);
}

/**
 * Formats an immutable `AuditRecord` into a single status-tagged terminal line.
 */
export function formatAuditTerminalLine(record: AuditRecord): string {
  const tag =
    record.rule === 'CLOSED_LOOP_DELIVERY_COMPLETION'
      ? '[DELIVERED]'
      : record.decisionType === 'ROUTE_VETO'
      ? '[ROUTE_VETO]'
      : record.decisionType === 'DISPATCH_APPROVED'
      ? '[DISPATCH] [GUARDRAIL PASS]'
      : record.verdict === 'PASS'
      ? '[GUARDRAIL PASS]'
      : '[GUARDRAIL BLOCK]';
  return `${tag} ${record.entityId} · ${record.rule} — ${record.details}`;
}
