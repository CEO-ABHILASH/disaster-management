# Security Policy & Architecture Controls — RESQAI Swarm

## 1. Secret & Credential Isolation
- **Server-Only Keys:** `GEMINI_API_KEY`, `GOOGLE_MAPS_API_KEY`, `ORS_API_KEY`, and optional `FIREBASE_ACCESS_TOKEN` are read exclusively inside server-side route handlers and server services (`app/api/*`, `lib/services/*`).
- **Zero Client Exposure:** No `NEXT_PUBLIC_` prefix is ever used for secret material. Public `/api/health` and `/api/ai-status` endpoints return only sanitized boolean flags and active model identifiers (`status: "ok"`, `mode: "LIVE_GEMINI" | "DETERMINISTIC_FALLBACK"`).
- **Git & Env Hygiene:** `.gitignore` ignores all `.env*` files while keeping `.env.example` with non-secret placeholder values.

## 2. Centralized API Security Boundary (`lib/api/guard.ts` & `lib/api/handler.ts`)
Every endpoint (`/api/swarm`, `/api/copilot`, `/api/routes`, `/api/weather`, `/api/vision`, `/api/health`, `/api/ai-status`) routes through `withApiHandler(schema, handler, options)`, enforcing:
1. **Per-IP Token-Bucket Rate Limiting:** Protects Gemini AI and external routing quotas (`429 Too Many Requests` with `Retry-After` header).
2. **Content-Type & Payload Size Guards:** Rejects non-JSON `POST` payloads (`415`) and oversized request bodies (`413`, defaulting to `512 KB` and capped safely at `4 MB` for base64 disaster photos on `/api/vision`).
3. **Strict `zod` Schema Validation:** Rejects malformed inputs cleanly with HTTP `400` and flattened field errors before executing solvers or model calls.
4. **Security Headers & Error Sanitization:** Every API response applies `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, and `Referrer-Policy`. Unhandled exceptions sanitize local paths, stack traces, and environment variable values before returning `500`.

## 3. Deterministic Safety Guardrails Over LLM Outputs
- **Strict AI Contracts (`lib/ai/contract.ts`):** All Gemini JSON responses (Swarm Reasoning, Tactical Commander Directives, Multimodal Vision Hazard Scans) are parsed at runtime against `zod` contracts (`parseAiContract`), automatically falling back to deterministic solvers if malformed or timed out.
- **Hard Guardrail Enforcement (`lib/tools/guardrail.ts`):** No dispatch is permitted into `EXTREME` flood/hazard zones, above vehicle cargo capacities, from `WEATHER_RISK` locked depots, or violating cold-chain thermal windows (`2°C–8°C`).

## 4. Zero PII Retention & Auditability
- Field intake forms collect operational location, supply urgency, and hazard imagery strictly for relief dispatch coordination without retaining private citizen identities.
- Every dispatch decision logs an immutable `AuditRecord` verifying checked rules (`DISPATCH_APPROVED`, `ROUTE_VETO`, `WEATHER_LOCKDOWN`).
