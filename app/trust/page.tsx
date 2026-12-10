import React from 'react';
import Link from 'next/link';
import {
  Activity,
  ClipboardList,
  Database,
  EyeOff,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Sparkles,
} from 'lucide-react';

const HARD_GUARDRAILS = [
  {
    code: 'NO_EXTREME_HAZARD_INTERSECTION',
    title: 'Zero Extreme Flood / Landslide Entry',
    detail:
      'Every candidate route segment is mathematically tested against active WeatherHazardZone radii before vehicle dispatch. Corridors crossing EXTREME zones emit ROUTE_VETO and force safe geometric bypass detours.',
    icon: ShieldAlert,
    tone: 'border-rose-500/40 bg-rose-950/20 text-rose-200',
  },
  {
    code: 'COLD_CHAIN_SPOILAGE_TTL',
    title: '2°C–8°C Cold-Chain Thermal Deadlines',
    detail:
      'Vaccine, insulin, and trauma blood units track real-time spoilageMinutesRemaining. Dispatches are blocked or reassigned to refrigerated MEDICAL_COLD_CHAIN units unless ETA stays strictly inside thermal TTL.',
    icon: Snowflake,
    tone: 'border-cyan-500/40 bg-cyan-950/20 text-cyan-200',
  },
  {
    code: 'VEHICLE_CAPACITY_LIMIT',
    title: 'Strict Payload & Axle Capacity Bounds',
    detail:
      'Swarm VRP solvers validate cargo units against exact vehicle capacityUnits and automatically split heavy water/ration orders across multiple operational depots rather than overloading trucks.',
    icon: Database,
    tone: 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200',
  },
  {
    code: 'SUPPLIER_WEATHER_CLEAR',
    title: 'Flooded Depot Quarantine',
    detail:
      'When WEATHER_SENTINEL marks a depot WEATHER_RISK (e.g. +1.6m Musi basin surge), deterministic guardrails lock outbound staging from that facility until flood advisories clear.',
    icon: ShieldCheck,
    tone: 'border-amber-500/40 bg-amber-950/20 text-amber-200',
  },
];

export default function TrustGuardrailsPage() {
  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Header Banner */}
      <section
        aria-labelledby="trust-page-heading"
        className="bg-slate-900/95 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950 border border-emerald-500/40 text-emerald-200 text-[11px] font-mono font-bold uppercase">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              Deterministic Guardrails &amp; AI Transparency
            </span>
            <h1
              id="trust-page-heading"
              className="text-2xl sm:text-4xl font-black font-mono text-white"
            >
              TRUST, GUARDRAILS &amp; COUNTERFACTUAL SAFETY
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              RESQAI never allows generative AI alone to route emergency convoys. Deterministic geometry, VRP capacity checks, cold-chain thermal limits, and strict runtime contracts inspect every AI proposal before dispatch.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/command-center"
              className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-mono font-bold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Activity className="w-4 h-4" aria-hidden="true" />
              <span>Open Swarm Console</span>
            </Link>
            <Link
              href="/user-portal"
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-200 text-xs font-mono font-bold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <ClipboardList className="w-4 h-4" aria-hidden="true" />
              <span>User Request Portal</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Section 1: Hard Safety Guardrails */}
      <section aria-labelledby="hard-guardrails-heading" className="space-y-4">
        <h2
          id="hard-guardrails-heading"
          className="text-lg font-black font-mono text-white flex items-center gap-2"
        >
          <ShieldAlert className="w-5 h-5 text-cyan-300" aria-hidden="true" />
          <span>1. Hard Safety Guardrails (Zero-Hallucination Dispatch Checks)</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {HARD_GUARDRAILS.map((rule) => {
            const Icon = rule.icon;
            return (
              <article
                key={rule.code}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2.5 shadow-lg"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-mono font-bold ${rule.tone}`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{rule.code}</span>
                  </span>
                  <span className="text-[10px] font-mono text-emerald-300 font-bold">
                    ENFORCED
                  </span>
                </div>
                <h3 className="text-base font-bold text-white font-mono">{rule.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{rule.detail}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section 2: Counterfactual Explainability & Lifecycle */}
      <section
        aria-labelledby="counterfactual-heading"
        className="grid grid-cols-1 md:grid-cols-2 gap-6"
      >
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h2
            id="counterfactual-heading"
            className="text-sm font-mono font-bold uppercase text-white flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            <span>2. Counterfactual Explainability (XAI)</span>
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Every recommendation across <code className="text-cyan-300">SUPPLIER_OPTIMIZER</code>,{' '}
            <code className="text-cyan-300">SAFE_ROUTE_NAVIGATOR</code>, and{' '}
            <code className="text-cyan-300">SWARM_COORDINATOR</code> emits structured counterfactual explanations showing why the selected depot and detour beat alternatives.
          </p>
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-emerald-300 space-y-1">
            <div>[ROUTE_VETO] Direct bridge corridor rejected (EXTREME Musi Flood)</div>
            <div>[COUNTERFACTUAL] SUP-EAST-03 +1.6 km bypass beats SUP-NORTH-02 by 16m under 42m TTL</div>
            <div>[DISPATCH_APPROVED] Guardrails passed · 11m ETA &lt;= 42m thermal deadline</div>
          </div>
        </div>

        {/* Section 3: Privacy & Secret Hygiene */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-mono font-bold uppercase text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-300" aria-hidden="true" />
            <span>3. Privacy, API Guard &amp; Secret Hygiene</span>
          </h2>
          <ul className="space-y-2 text-xs text-slate-300">
            <li className="flex items-start gap-2">
              <Lock className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="text-white">Server-Only Keys:</strong>{' '}
                <code className="text-cyan-300">GEMINI_API_KEY</code> runs solely inside server route handlers with zero{' '}
                <code className="text-cyan-300">NEXT_PUBLIC_</code> client exposure.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-300 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="text-white">Centralized withApiHandler:</strong> All endpoints enforce strict{' '}
                <code className="text-cyan-300">zod</code> input/output contracts, per-IP rate limiting, payload size caps, and stack-trace sanitization.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <EyeOff className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="text-white">Zero PII Retention:</strong> Field supply requests store only camp coordinates, resource quantities, and anonymized operational hazard summaries.
              </span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
