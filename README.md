# RESQAI — Autonomous Emergency Response & Supply Chain Logistics Swarm

A resilient, multi-agent disaster relief supply chain platform built with **Next.js 14 (App Router)**, **TypeScript**, **Google Gemini (`@google/genai`)**, **Google Routes API**, and **Leaflet (OpenStreetMap & Esri World Imagery)**, configured for zero-secret-leakage deployment on **Vercel**.

See [docs/architecture.md](./docs/architecture.md) and [SECURITY.md](./SECURITY.md) for the complete module breakdown, fault-tolerance boundaries, and security architecture.

---

## Why We Use `GEMINI_API_KEY` (`@google/genai`)

RESQAI separates **deterministic optimization & safety guardrails** (`lib/tools/*`) from **Gemini structured JSON reasoning** (`lib/services/gemini.ts`) so no LLM output can ever route a convoy into an extreme hazard zone or violate cold-chain spoilage deadlines:

1. **Multi-Agent Swarm Synthesis & Negotiation:** `WEATHER_SENTINEL` → `SUPPLIER_OPTIMIZER` → `SAFE_ROUTE_NAVIGATOR` → `SWARM_COORDINATOR` handoffs synthesized with `responseMimeType: "application/json"` and `responseJsonSchema`.
2. **Explainable AI (XAI) Counterfactual Reasoning:** Human-readable counterfactual explanations detailing why selected regional depots and hazard-free detours beat alternatives.
3. **Natural-Language Tactical Commander (`/api/copilot`):** Parses typed and `SpeechRecognition` voice directives into structured mutations (`INJECT_HAZARD`, `REPRIORITIZE_HUB`, `TRIGGER_SWARM_CYCLE`, `EXPLAIN_DECISION`).
4. **Google Services & Vercel Resilience:** Server-side `GEMINI_API_KEY` execution (`maxDuration = 30`) with seamless deterministic fallback if offline or rate-limited. (*Defaults to `gemini-3.5-flash-lite` per Google AI Studio deprecation of `gemini-2.5-flash` for new keys; configurable via `GEMINI_MODEL`.*)

---

## Problem Statement Alignment Matrix

| Evaluation Requirement | Implementation Modules | Live Behavior & Verification |
| --- | --- | --- |
| **Continuous Weather & Fleet Telemetry** | `app/api/weather/route.ts`, `lib/agents/watchdog.ts`, `context/EmergencyContext.tsx` | Polls Open-Meteo with TTL cache & offline fallback; 15s `AUTO-SWARM` watchdog sweeps moving convoys & animates directional markers (`requestAnimationFrame`). |
| **Regional Supplier Inventory Matching & Split-Fulfillment** | `lib/tools/allocation.ts`, `lib/agents/swarmEngine.ts` | Ranks safe depots by proximity, stock health, and cold-chain thermal TTL; auto-splits large deficits across top 2 safe warehouses. |
| **Hazard Corridor Avoidance & Google Routes API** | `lib/tools/hazards.ts`, `lib/openRouteService.ts`, `app/api/routes/route.ts` | Detects `WeatherHazardZone` intersections, issues explicit `ROUTE_VETO`, queries Google Routes API (`GOOGLE_MAPS_API_KEY`) with OpenRouteService + geometric detour fallback. |
| **Autonomous Multi-Agent Coordination & Closed-Loop Delivery** | `lib/agents/swarmEngine.ts`, `lib/agents/deliveryCompletion.ts`, `lib/models/stateMachine.ts` | Executes 4-agent handoffs, enforces deterministic guardrails (`lib/tools/guardrail.ts`), and auto-transitions arriving convoys to `DELIVERED` reducing hub deficits. |
| **Security, Testing & WCAG Accessibility** | `next.config.mjs`, `lib/api/handler.ts`, `lib/schemas/api.ts`, `__tests__/*` | Strict CSP, HSTS, server-only keys, bounded Zod schemas, token-bucket `429` limits, 8 Vitest suites + V8 coverage, and `axe-core` WCAG checks across all 6 routes. |

---

## 7 Flagship Features

1. **Interactive 4-Agent Swarm Topology HUD (`SwarmTopologyHUD.tsx`)** — Animated handoffs, `ROUTE_VETO` negotiation indicators, per-agent latency badges, and click-to-filter map highlighting.
2. **Perishable Cold-Chain & Shelf-Life Decay Engine (`allocation.ts`, `EmergencyContext.tsx`)** — Live `TEMP: 2.4°C | TTL: XXm` countdowns on map markers and fleet cards with TTL-aware vehicle & depot matching plus automatic **Multi-Warehouse Split-Fulfillment** across the top 2 safe depots when primary stock is insufficient.
3. **Continuous 15s Autonomous Watchdog & Closed-Loop Delivery (`watchdog.ts`, `deliveryCompletion.ts`)** — `AUTO-SWARM: ACTIVE` header loop scans `EN_ROUTE` convoys every 15s for `ROUTE_VETO` rerouting, dispatches unfulfilled `CRITICAL` hubs automatically, and completes arrivals step-by-step through `DELIVERED`, deducting hub deficits and emitting `[DELIVERED]` audit logs.
4. **Google Routes API + OpenRouteService + Geometric Detour (`app/api/routes/route.ts`, `lib/openRouteService.ts`)** — Server-side routing integration with Google Routes API (`https://routes.googleapis.com/directions/v2:computeRoutes` when `GOOGLE_MAPS_API_KEY` is configured), OpenRouteService fallback, and guaranteed geometric detour avoidance around active hazards.
5. **Natural Language Tactical Commander (`AICopilot.tsx`, `/api/copilot`)** — Prompt chips, streaming AI output (`AIResponseStream.tsx`), and browser `SpeechRecognition` voice input with graceful text fallback.
6. **XAI Counterfactuals & Impact Telemetry (`AIReasoningTrace.tsx`, `IncidentReplayView.tsx`)** — Delta KPIs (*Delivery Time Saved*, *Hazard Exposure Avoided*, *Cold-Chain Spoilage Prevented*) and interactive timeline scrubber.
7. **Deterministic Safety Guardrails & Audit Terminal (`guardrail.ts`, `AuditTerminal.tsx`, `/trust`)** — Immutable `[DISPATCH]`, `[GUARDRAIL PASS]`, `[ROUTE_VETO]`, `[GUARDRAIL BLOCK]`, and `[DELIVERED]` enforcement logs plus public Safety & Transparency page (`app/trust/page.tsx`).
8. **Live Gemini Health Diagnostics (`/api/health`, `/api/ai-status`)** — Real-time header pill (`Live` vs `Fallback Mode • Add GEMINI_API_KEY`) reporting both Google Gemini (`gemini-3.5-flash-lite`) and Google Routes API configuration without exposing secrets.
9. **Multi-Surface 6-Route Mission-Control UX (`/`, `/command-center`, `/user-portal`, `/supervisor`, `/fleet`, `/trust`)** — Animated overview with `RadarSweep`, non-overlapping 3-column `100dvh` Leaflet (`leaflet` + OpenStreetMap + Esri) Operations Console wrapped in `<MapErrorBoundary>`, **1-Click Guided 20s Crisis Demo (`Run 20s Demo`)**, `Reset Demo` state wipe, post-mount `localStorage` persistence, dedicated Next.js recovery routes (`error.tsx`, `not-found.tsx`, `loading.tsx`), clean custom hooks (`hooks/useSwarmWatchdog.ts`, `hooks/useVehicleAnimation.ts`, `hooks/useCrisisDemo.ts`), and `Space` / `1` / `2` / `3` / `?` / `Esc` shortcuts.

---

## Local Development, Testing & Vercel Deployment

```bash
cp .env.example .env.local
# Add GEMINI_API_KEY (and optional GOOGLE_MAPS_API_KEY) to .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) or [http://localhost:3000/command-center](http://localhost:3000/command-center).

### Verification Suite
```bash
npx tsc --noEmit     # Strict TypeScript check (strict + noUncheckedIndexedAccess)
npm run lint         # ESLint checks
npm run test:coverage # Vitest domain, agent autonomy, security, Gemini, vision, and 6-route axe-core WCAG + V8 coverage
npm run build        # Production Next.js build verification
```

### Vercel Deployment
1. Import `SIH-RESQAI-main` in Vercel.
2. Set `GEMINI_API_KEY` (and optional `GOOGLE_MAPS_API_KEY`, `FIREBASE_PROJECT_ID`, `FIREBASE_ACCESS_TOKEN`) in **Project Settings → Environment Variables**.
3. Deploy — all AI/route handlers export `maxDuration = 30`.
