import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  attachApiSecurityHeaders,
  DEFAULT_MAX_BODY_BYTES,
  parseGuardedJsonBody,
  sanitizeApiErrorMessage,
} from '@/lib/api/guard';
import {
  extractClientIp,
  TokenBucketRateLimiter,
} from '@/lib/services/resilience';

/** Configuration options for {@link withApiHandler}. */
export interface ApiHandlerOptions {
  method?: 'GET' | 'POST';
  rateLimiter?: TokenBucketRateLimiter;
  maxBodyBytes?: number;
  rateLimitMessage?: string;
  validationMessage?: string;
}

/** Validated request context passed into wrapped Next.js API route handlers. */
export interface ApiHandlerContext<TData> {
  data: TData;
  request: NextRequest;
  clientIp: string;
}

/**
 * Reusable Next.js App Router wrapper enforcing:
 * - Per-IP token-bucket rate limiting (429 + Retry-After)
 * - JSON content-type & payload size guard (415 / 413 / 400)
 * - Strict Zod input validation returning structured HTTP 400 errors
 * - Sanitized error handling (never exposing stack traces or env secrets)
 * - Consistent X-Content-Type-Options & Cache-Control security headers
 */
export function withApiHandler<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  handler: (
    ctx: ApiHandlerContext<z.infer<TSchema>>
  ) => Promise<NextResponse> | NextResponse,
  options: ApiHandlerOptions = {}
) {
  const method = options.method ?? 'POST';
  const maxBodyBytes = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;

  return async function routeHandler(request: NextRequest): Promise<NextResponse> {
    const clientIp = extractClientIp(request.headers);

    if (options.rateLimiter) {
      const decision = options.rateLimiter.consume(clientIp);
      if (!decision.allowed) {
        const res = NextResponse.json(
          {
            error:
              options.rateLimitMessage ??
              'Rate limit exceeded. Please retry shortly.',
          },
          {
            status: 429,
            headers: {
              'Retry-After': String(
                Math.max(1, Math.ceil(decision.resetAfterMs / 1000))
              ),
            },
          }
        );
        return attachApiSecurityHeaders(res);
      }
    }

    let candidateInput: unknown;

    if (method === 'GET') {
      const queryObj: Record<string, string | undefined> = {};
      request.nextUrl.searchParams.forEach((value, key) => {
        queryObj[key] = value;
      });
      candidateInput = queryObj;
    } else {
      const readResult = await parseGuardedJsonBody(request, maxBodyBytes);
      if (!readResult.ok) {
        return attachApiSecurityHeaders(
          NextResponse.json(
            { error: readResult.error ?? 'Invalid request payload.' },
            { status: readResult.status ?? 400 }
          )
        );
      }
      candidateInput = readResult.body;
    }

    const parsed = schema.safeParse(candidateInput);
    if (!parsed.success) {
      return attachApiSecurityHeaders(
        NextResponse.json(
          {
            error: options.validationMessage ?? 'Validation failed.',
            details: parsed.error.flatten(),
          },
          { status: 400 }
        )
      );
    }

    try {
      const response = await handler({
        data: parsed.data,
        request,
        clientIp,
      });
      return attachApiSecurityHeaders(response);
    } catch (err) {
      return attachApiSecurityHeaders(
        NextResponse.json(
          {
            error: sanitizeApiErrorMessage(err),
          },
          { status: 500 }
        )
      );
    }
  };
}
