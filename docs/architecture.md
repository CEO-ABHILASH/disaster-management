# System Architecture — RESQAI Autonomous Logistics Swarm

## 1. Multi-Agent Data Flow

```text
User Portal / Field Photo / Telemetry / 15s Autonomous Watchdog
          │
          ▼
   withApiHandler (Rate Limit + Payload Guard + Bounded Zod)
          │
          ├──► /api/vision  ──► analyzeHazardPhoto (Gemini Multimodal + Contract Fallback)
          ├──► /api/weather ──► Open-Meteo Telemetry + TTL Cache + Fallback
          ├──► /api/routes  ──► Google Routes API / OpenRouteService / Geometric Detour
          ├──► /api/copilot ──► Natural-Language Commander Directive Mutator
          └──► /api/swarm   ──► 4-Agent Collaborative Swarm Pipeline:
                                   1. WEATHER_SENTINEL       -> flags active hazards & at-risk depots
                                   2. SUPPLIER_OPTIMIZER     -> scores stock, split orders & cold-chain TTL
                                   3. SAFE_ROUTE_NAVIGATOR   -> emits ROUTE_VETO & computes bypass geometry
                                   4. SWARM_COORDINATOR      -> runs VRP solver & Guardrail Enforcer
                                           │
                                           ▼
                      stateMachine.ts (Order Lifecycle Validation)
                                           │
                                           ▼
                      logisticsRepository.ts (Memory / Firestore)
```

## 2. Clean Layer & Hook Separation
- **`hooks/`** — Reusable client React hooks (`useSwarmWatchdog.ts`, `useVehicleAnimation.ts`, `useVehicleTelemetryLoop.ts`, `usePortalActions.ts`, `useCrisisDemo.ts`).
- **`lib/constants.ts` & `lib/logger.ts`** — Shared cold-chain/watchdog/rate-limit constants plus test-safe structured logging.
- **`lib/storage.ts`** — Post-mount `localStorage` persistence for submitted field orders, responder tickets, and hazard overlays (zero SSR hydration mismatch).
- **`lib/api/`** — Centralized `withApiHandler`, `parseGuardedJsonBody`, `sanitizeApiErrorMessage`, and response headers.
- **`lib/ai/`** — Runtime `zod` contracts (`geminiSwarmReasoningSchema`, `geminiCopilotDirectiveSchema`, `geminiVisionHazardSchema`) decoupling LLM validation from transport logic.
- **`lib/tools/`** — Pure deterministic math & safety engines (`geo.ts`, `hazards.ts`, `allocation.ts`, `vrp.ts`, `guardrail.ts`, `audit.ts`).
- **`lib/models/` & `lib/repositories/`** — Strict `ReliefOrder` finite state machine (`transitionOrder`) and `LogisticsRepository` storage abstraction.
- **`lib/services/vision/`** — Gemini Multimodal hazard & road-damage analyzer (`analyzeHazardPhoto.ts`) with offline preset fallbacks.
- **Fault Tolerance & Map Stack (`components/map/MapErrorBoundary.tsx`, `app/error.tsx`, `app/not-found.tsx`, `app/loading.tsx`)** — Next.js App Router recovery boundaries and isolated Leaflet (`leaflet` + OpenStreetMap + Esri World Imagery) error boundaries.
- **`app/trust/page.tsx` & PWA** — Guardrail transparency portal plus offline-ready `manifest.webmanifest` and service worker (`/sw.js`).
