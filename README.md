# RESQAI — Autonomous Emergency Response & Supply Chain Logistics Swarm

A resilient, multi-agent disaster relief supply chain platform built with **Next.js 14 (App Router)**, **TypeScript**, **Google Gemini (`@google/genai`)**, **Google Routes API**, and **Leaflet (OpenStreetMap & Esri World Imagery)**, configured for zero-secret-leakage deployment on **Vercel**.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the complete module breakdown and rationale for Google Gemini integration.

---

## Why We Use `GEMINI_API_KEY` (`@google/genai`)

RESQAI separates **deterministic optimization & safety guardrails** (`lib/tools/*`) from **Gemini structured JSON reasoning** (`lib/services/gemini.ts`) so no LLM output can ever route a convoy into an extreme hazard zone or violate cold-chain spoilage deadlines:

1. **Multi-Agent Swarm Synthesis & Negotiation:** `WEATHER_SENTINEL` → `SUPPLIER_OPTIMIZER` → `SAFE_ROUTE_NAVIGATOR` → `SWARM_COORDINATOR` handoffs synthesized with `responseMimeType: "application/json"` and `responseJsonSchema`.
2. **Explainable AI (XAI) Counterfactual Reasoning:** Human-readable counterfactual explanations detailing why selected regional depots and hazard-free detours beat alternatives.
3. **Natural-Language Tactical Commander (`/api/copilot`):** Parses typed and `SpeechRecognition` voice directives into structured mutations (`INJECT_HAZARD`, `REPRIORITIZE_HUB`, `TRIGGER_SWARM_CYCLE`, `EXPLAIN_DECISION`).
4. **Google Services & Vercel Resilience:** Server-side `GEMINI_API_KEY` execution (`maxDuration = 30`) with seamless deterministic fallback if offline or rate-limited. (*Defaults to `gemini-3.5-flash-lite` per Google AI Studio deprecation of `gemini-2.5-flash` for new keys; configurable via `GEMINI_MODEL`.*)

---

## 7 Flagship Features

1. **Interactive 4-Agent Swarm Topology HUD (`SwarmTopologyHUD.tsx`)** — Animated handoffs, `ROUTE_VETO` negotiation indicators, per-agent latency badges, and click-to-filter map highlighting.
2. **Perishable Cold-Chain & Shelf-Life Decay Engine (`allocation.ts`, `EmergencyContext.tsx`)** — Live `TEMP: 2.4°C | TTL: XXm` countdowns on map markers and fleet cards with TTL-aware vehicle & depot matching.
3. **Natural Language Tactical Commander (`AICopilot.tsx`, `/api/copilot`)** — Prompt chips, streaming AI output (`AIResponseStream.tsx`), and browser `SpeechRecognition` voice input with graceful text fallback.
4. **XAI Counterfactuals & Impact Telemetry (`AIReasoningTrace.tsx`, `IncidentReplayView.tsx`)** — Delta KPIs (*Delivery Time Saved*, *Hazard Exposure Avoided*, *Cold-Chain Spoilage Prevented*) and interactive timeline scrubber.
5. **Deterministic Safety Guardrails & Audit Terminal (`guardrail.ts`, `AuditTerminal.tsx`)** — Immutable `[DISPATCH]`, `[GUARDRAIL PASS]`, `[ROUTE_VETO]`, and `[GUARDRAIL BLOCK]` enforcement logs.
6. **Live Gemini Health Diagnostics (`/api/health`, `/api/ai-status`)** — Real-time header pill (`Live` vs `Fallback Mode • Add GEMINI_API_KEY`) without leaking secrets.
7. **Multi-Surface Mission-Control UX (`app/page.tsx`, `app/command-center/page.tsx`, `app/user-portal/page.tsx`, `app/supervisor/page.tsx`)** — Animated overview with `RadarSweep`, non-overlapping 3-column `100dvh` Leaflet Operations Console (`Satellite | Normal | Tactical Dark` keyless tiles, animated directional SVGs, mobile bottom sheets), Field User Request & Live Convoy Tracker Portal, One-Tap Department Supervisor Portal, Web Audio cues, and `Space` / `1` / `2` / `3` / `?` / `Esc` shortcuts.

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
npm run lint     # ESLint checks
npm test         # Vitest domain, agent negotiation, security, Gemini, and axe-core WCAG suites
npm run build    # Production Next.js build verification
```

### Vercel Deployment
1. Import `SIH-RESQAI-main` in Vercel.
2. Set `GEMINI_API_KEY` (and optional `GOOGLE_MAPS_API_KEY`, `FIREBASE_PROJECT_ID`, `FIREBASE_ACCESS_TOKEN`) in **Project Settings → Environment Variables**.
3. Deploy — all AI/route handlers export `maxDuration = 30`.
