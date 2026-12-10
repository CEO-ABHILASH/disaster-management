# RESQAI Swarm Architecture

## 1. Why Google Gemini (`GEMINI_API_KEY`) Is Central to the Platform

RESQAI enforces a strict **Deterministic Tools + Probabilistic Synthesis** architecture so emergency supply chain dispatches are mathematically verifiable while delivering collaborative AI coordination and explainability:

1. **Multi-Agent Swarm Synthesis & Negotiation**
   - Deterministic geospatial and operations-research tools (`lib/tools/geo.ts`, `hazards.ts`, `allocation.ts`, `vrp.ts`, `guardrail.ts`) compute exact Haversine distances, segment-to-hazard intersections, and cold-chain thermal windows without LLM math hallucinations.
   - Google Gemini (`@google/genai`, configured with `responseMimeType: "application/json"` and `responseJsonSchema`) synthesizes collaborative reasoning across the four specialized agent roles (`WEATHER_SENTINEL` -> `SUPPLIER_OPTIMIZER` -> `SAFE_ROUTE_NAVIGATOR` -> `SWARM_COORDINATOR`).
2. **Explainable AI (XAI) Counterfactual Reasoning**
   - Every dispatch decision surfaces counterfactual comparisons explaining *why* a chosen regional supplier and detour beat alternatives (e.g., trading +1.6 km elevated bypass distance against flood stall risk and 42-minute medical cold-chain spoilage limits).
3. **Natural-Language Tactical Commander (`/api/copilot`)**
   - Parses free-form commander instructions and browser `SpeechRecognition` voice transcripts into structured state mutations (`INJECT_HAZARD`, `REPRIORITIZE_HUB`, `TRIGGER_SWARM_CYCLE`, `EXPLAIN_DECISION`).
4. **Google Services Integration & Vercel Resilience**
   - `GEMINI_API_KEY`, `GOOGLE_MAPS_API_KEY`, and optional Firestore credentials stay strictly on the server inside `app/api/*` (`export const maxDuration = 30;`), paired with automatic deterministic fallbacks when offline or rate-limited.
   - *Model Note*: `lib/services/gemini.ts` defaults to `gemini-3.5-flash-lite` (the active Google AI Studio Flash model after `gemini-2.5-flash` returned HTTP 404 for new API keys) and supports overriding via `GEMINI_MODEL` with automatic `404` fallback.

---

## 2. Module Map

- **`lib/tools/`** — Pure deterministic math & safety rules:
  - `geo.ts` — Haversine & segment projection distances
  - `hazards.ts` — `isRouteIntersectingHazard`, `computeRouteSafetyScore`, `computeSafeDetourWaypoints`
  - `allocation.ts` — Multi-warehouse scoring, split-fulfillment, cold-chain TTL weighting & counterfactuals
  - `vrp.ts` — Vehicle Routing Problem (VRP) solver matching `HEAVY_TRUCK`, `ALL_TERRAIN_VAN`, `MEDICAL_COLD_CHAIN` cargo units alongside `POLICE_ESCORT` corridor patrol cruisers
  - `guardrail.ts` — Hard deterministic checks blocking `EXTREME` hazard entries, payload overflows, `WEATHER_RISK` depots, and expired cold-chain TTLs
  - `audit.ts` — Frozen immutable `AuditRecord` generator
- **`lib/agents/swarmEngine.ts`** — 4-agent pipeline orchestrating `ROUTE_VETO -> alternate supplier negotiation`, guardrail enforcement, latency tracking, Gemini enrichment, and snapshot persistence
- **`lib/services/`** — Server-only integrations (`gemini.ts`, `resilience.ts` TTL caches + per-IP token bucket rate limiting + retry/timeout, `persistence.ts` Cloud Firestore REST adapter with in-memory fallback)
- **`app/api/`** — Validated Next.js App Router handlers (`/api/health`, `/api/ai-status`, `/api/weather`, `/api/routes`, `/api/swarm`, `/api/copilot`)
- **`components/command-center/`, `components/portals/` & `components/amicro/`** — Non-overlapping 3-column Leaflet Operations Console (`/command-center`, keyless OSM + Esri Satellite tiles, animated directional SVG vehicles), Field User Request Portal (`/user-portal`), One-Tap Supervisor Portal (`/supervisor`), `SwarmTopologyHUD`, `AICopilot` (text + `SpeechRecognition`), `IncidentReplayView` (Delta KPIs + timeline scrubber), `AIReasoningTrace`, `AuditTerminal`, and `TelemetryDonutChart`
