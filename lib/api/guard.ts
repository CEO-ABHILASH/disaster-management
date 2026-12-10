import { NextRequest, NextResponse } from 'next/server';

export const DEFAULT_MAX_BODY_BYTES = 512 * 1024; // 512 KB default JSON guard

export const API_SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store, max-age=0',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

export function attachApiSecurityHeaders(response: NextResponse): NextResponse {
  Object.entries(API_SECURITY_HEADERS).forEach(([k, v]) => {
    response.headers.set(k, v);
  });
  return response;
}

export function sanitizeApiErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const secrets = [
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_MAPS_API_KEY,
    process.env.ORS_API_KEY,
    process.env.FIREBASE_ACCESS_TOKEN,
  ].filter((s): s is string => Boolean(s && s.trim().length > 6));

  let sanitized = raw
    .replace(/[A-Za-z]:\\[^\s"']+/g, '[path]')
    .replace(/\/(?:Users|home|var|app|srv)[^\s"']+/g, '[path]')
    .replace(/at\s+.+\(.+\)/g, '[trace]')
    .trim();

  for (const secret of secrets) {
    sanitized = sanitized.split(secret.trim()).join('[REDACTED]');
  }

  return sanitized.slice(0, 180) || 'Internal server error.';
}

export interface JsonBodyReadResult {
  ok: boolean;
  status?: number;
  error?: string;
  body?: unknown;
}

export async function parseGuardedJsonBody(
  request: NextRequest,
  maxBodyBytes = DEFAULT_MAX_BODY_BYTES
): Promise<JsonBodyReadResult> {
  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  if (!contentType.includes('application/json')) {
    return {
      ok: false,
      status: 415,
      error: 'Unsupported Content-Type. Expected application/json.',
    };
  }

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLen = Number(contentLengthHeader);
    if (Number.isFinite(declaredLen) && declaredLen > maxBodyBytes) {
      return {
        ok: false,
        status: 413,
        error: `Payload exceeds maximum limit of ${maxBodyBytes} bytes.`,
      };
    }
  }

  let rawText = '';
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      status: 400,
      error: 'Unable to read request body.',
    };
  }

  if (Buffer.byteLength(rawText, 'utf8') > maxBodyBytes) {
    return {
      ok: false,
      status: 413,
      error: `Payload exceeds maximum limit of ${maxBodyBytes} bytes.`,
    };
  }

  if (!rawText.trim()) {
    return {
      ok: false,
      status: 400,
      error: 'Empty JSON request body.',
    };
  }

  try {
    const parsed = JSON.parse(rawText) as unknown;
    return { ok: true, body: parsed };
  } catch {
    return {
      ok: false,
      status: 400,
      error: 'Malformed JSON body.',
    };
  }
}
