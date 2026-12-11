/**
 * @module lib/logger
 * Lightweight structured logger that formats server/client operational warnings and errors
 * while suppressing noisy test stderr unless explicitly enabled.
 */

function isTestEnvironment(): boolean {
  return (
    process.env.NODE_ENV === 'test' ||
    Boolean(process.env.VITEST)
  );
}

function formatErrorDetail(detail: unknown): string {
  if (detail instanceof Error) return detail.message;
  if (typeof detail === 'string') return detail;
  if (detail === undefined || detail === null) return '';
  try {
    return JSON.stringify(detail);
  } catch {
    return String(detail);
  }
}

/**
 * Structured runtime logger for API handlers, external fallbacks, and error boundaries.
 */
export const logger = {
  warn(context: string, detail?: unknown): void {
    if (isTestEnvironment()) return;
    const msg = formatErrorDetail(detail);
    if (msg) {
      console.warn(`[RESQAI WARN] ${context}:`, msg);
    } else {
      console.warn(`[RESQAI WARN] ${context}`);
    }
  },

  error(context: string, detail?: unknown): void {
    if (isTestEnvironment()) return;
    const msg = formatErrorDetail(detail);
    if (msg) {
      console.error(`[RESQAI ERROR] ${context}:`, msg);
    } else {
      console.error(`[RESQAI ERROR] ${context}`);
    }
  },
};
