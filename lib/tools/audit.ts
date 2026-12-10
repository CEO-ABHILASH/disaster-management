import { AuditRecord } from '@/types';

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

export function formatAuditTerminalLine(record: AuditRecord): string {
  const tag =
    record.decisionType === 'ROUTE_VETO'
      ? '[ROUTE_VETO]'
      : record.decisionType === 'DISPATCH_APPROVED'
      ? '[DISPATCH] [GUARDRAIL PASS]'
      : record.verdict === 'PASS'
      ? '[GUARDRAIL PASS]'
      : '[GUARDRAIL BLOCK]';
  return `${tag} ${record.entityId} · ${record.rule} — ${record.details}`;
}
