# System Architecture — RESQAI Autonomous Logistics Swarm

## 1. Multi-Agent Data Flow

```text
User Portal / Field Photo / Telemetry
          │
          ▼
   withApiHandler (Rate Limit + Payload Guard + Zod)
          │
          ├──► /api/vision  ──► analyzeHazardPhoto (Gemini Multimodal + Contract Fallback)
          ├──► /api/weather ──► Open-Meteo Telemetry + TTL Cache + Fallback
          ├──► /api/routes  ──► Google Routes / Geometric Hazard Detour Solver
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

## 2. Layer Separation
- **`lib/api/`** — Centralized `withApiHandler`, `parseGuardedJsonBody`, `sanitizeApiErrorMessage`, and response headers.
- **`lib/ai/`** — Runtime `zod` contracts (`geminiSwarmReasoningSchema`, `geminiCopilotDirectiveSchema`, `geminiVisionHazardSchema`) decoupling LLM validation from transport logic.
- **`lib/tools/`** — Pure deterministic math & safety engines (`geo.ts`, `hazards.ts`, `allocation.ts`, `vrp.ts`, `guardrail.ts`, `audit.ts`).
- **`lib/models/` & `lib/repositories/`** — Strict `ReliefOrder` finite state machine (`transitionOrder`) and `LogisticsRepository` storage abstraction.
- **`lib/services/vision/`** — Gemini Multimodal hazard & road-damage analyzer (`analyzeHazardPhoto.ts`) with offline preset fallbacks.
- **`app/trust/page.tsx` & PWA** — Guardrail transparency portal plus offline-ready `manifest.webmanifest` and service worker (`/sw.js`).
