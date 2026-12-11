import {
  API_RATE_LIMITS,
  RATE_LIMIT_WINDOW_MS,
  TTL_CACHE_DEFAULT_MS,
} from '@/lib/constants';

/**
 * Lightweight in-memory TTL cache for server route handlers.
 */
export class TTLCache<T> {
  private store = new Map<string, { value: T; expiresAt: number }>();
  private readonly defaultTtlMs: number;

  constructor(defaultTtlMs = TTL_CACHE_DEFAULT_MS) {
    this.defaultTtlMs = defaultTtlMs;
  }

  get(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key: string, value: T, ttlMs = this.defaultTtlMs): void {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  clear(): void {
    this.store.clear();
  }

  size(): number {
    // Prune expired entries on size inspection
    const now = Date.now();
    this.store.forEach((entry, k) => {
      if (now > entry.expiresAt) this.store.delete(k);
    });
    return this.store.size;
  }
}

/** Rate-limiter token decision metadata returned by {@link TokenBucketRateLimiter.consume}. */
export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  resetAfterMs: number;
}

/**
 * Per-IP Token Bucket rate limiter for protecting AI & external API endpoints.
 */
export class TokenBucketRateLimiter {
  private buckets = new Map<string, { tokens: number; lastRefill: number }>();
  private readonly capacity: number;
  private readonly refillIntervalMs: number;

  constructor(
    capacity = 30,
    refillIntervalMs = RATE_LIMIT_WINDOW_MS
  ) {
    this.capacity = capacity;
    this.refillIntervalMs = refillIntervalMs;
  }

  consume(identifier: string, cost = 1): RateLimitDecision {
    const now = Date.now();
    const existing = this.buckets.get(identifier);

    let tokens = this.capacity;
    let lastRefill = now;

    if (existing) {
      const elapsed = now - existing.lastRefill;
      const refillRatePerMs = this.capacity / this.refillIntervalMs;
      const refilled = elapsed * refillRatePerMs;
      tokens = Math.min(this.capacity, existing.tokens + refilled);
      lastRefill = now;
    }

    if (tokens < cost) {
      const deficit = cost - tokens;
      const msPerToken = this.refillIntervalMs / this.capacity;
      this.buckets.set(identifier, { tokens, lastRefill });
      return {
        allowed: false,
        remaining: 0,
        resetAfterMs: Math.ceil(deficit * msPerToken),
      };
    }

    const remaining = Math.floor(tokens - cost);
    this.buckets.set(identifier, { tokens: tokens - cost, lastRefill });
    return {
      allowed: true,
      remaining,
      resetAfterMs: 0,
    };
  }

  reset(identifier?: string): void {
    if (identifier) {
      this.buckets.delete(identifier);
    } else {
      this.buckets.clear();
    }
  }
}

/** Retry and timeout configuration for {@link fetchWithRetry}. */
export interface RetryOptions {
  timeoutMs?: number;
  retries?: number;
  backoffMs?: number;
}

/**
 * Fetch wrapper with AbortController timeout and exponential backoff retries.
 */
export async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  options: RetryOptions = {}
): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? 4500;
  const retries = options.retries ?? 1;
  const backoffMs = options.backoffMs ?? 200;

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (response.ok || attempt === retries || response.status < 500) {
        return response;
      }
      lastError = new Error(`Upstream HTTP ${response.status}`);
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
    }

    if (attempt < retries) {
      await new Promise((resolve) =>
        setTimeout(resolve, backoffMs * Math.pow(2, attempt))
      );
    }
  }

  throw lastError instanceof Error ? lastError : new Error('External request failed');
}

/**
 * Extracts a client identifier from forwarding headers for per-IP rate limiting.
 */
export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const firstIp = forwarded.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  }
  return headers.get('x-real-ip') || 'local-client';
}

export const weatherRateLimiter = new TokenBucketRateLimiter(
  API_RATE_LIMITS.weather,
  RATE_LIMIT_WINDOW_MS
);
export const routeRateLimiter = new TokenBucketRateLimiter(
  API_RATE_LIMITS.routes,
  RATE_LIMIT_WINDOW_MS
);
export const swarmRateLimiter = new TokenBucketRateLimiter(
  API_RATE_LIMITS.swarm,
  RATE_LIMIT_WINDOW_MS
);
export const copilotRateLimiter = new TokenBucketRateLimiter(
  API_RATE_LIMITS.copilot,
  RATE_LIMIT_WINDOW_MS
);
export const aiStatusRateLimiter = new TokenBucketRateLimiter(
  API_RATE_LIMITS.aiStatus,
  RATE_LIMIT_WINDOW_MS
);
export const visionRateLimiter = new TokenBucketRateLimiter(
  API_RATE_LIMITS.vision,
  RATE_LIMIT_WINDOW_MS
);

