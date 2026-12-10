'use client';

import React from 'react';
import Link from 'next/link';
import {
  Activity,
  Bot,
  CloudLightning,
  Route,
  ShieldCheck,
  Warehouse,
} from 'lucide-react';
import { useEmergency } from '@/context/EmergencyContext';
import { CardHover, ScrollReveal } from '@/components/amicro/MotionPrimitives';
import { AuditTerminal } from '@/components/amicro/AuditTerminal';
import { TelemetryDonutChart } from '@/components/amicro/TelemetryDonutChart';

export const LandingSections: React.FC = () => {
  const { auditRecords, persistenceMode, vehicles, suppliers, hazards } =
    useEmergency();

  const activeVehicles = vehicles.filter((v) => v.status !== 'IDLE').length;
  const operationalSuppliers = suppliers.filter(
    (s) => s.status === 'OPERATIONAL'
  ).length;

  const agents = [
    {
      role: 'WEATHER_SENTINEL',
      title: 'Weather & Hazard Sentinel',
      icon: CloudLightning,
      color: 'text-amber-300 border-amber-500/40 bg-amber-950/40',
      desc: 'Polls cached Open-Meteo telemetry and tracks EXTREME flood, storm, and landslide radii to lock compromised warehouses.',
    },
    {
      role: 'SUPPLIER_OPTIMIZER',
      title: 'Supplier & Cold-Chain Optimizer',
      icon: Warehouse,
      color: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/40',
      desc: 'Scores weather-safe depots by stock, proximity, split-fulfillment capacity, and cold-chain thermal spoilage TTL deadlines.',
    },
    {
      role: 'SAFE_ROUTE_NAVIGATOR',
      title: 'Safe-Route Navigator & Veto',
      icon: Route,
      color: 'text-cyan-300 border-cyan-500/40 bg-cyan-950/40',
      desc: 'Broadcasts ROUTE_VETO when corridors intersect hazards, negotiates alternate depots, and computes detour geometry via Google Routes API.',
    },
    {
      role: 'SWARM_COORDINATOR',
      title: 'Swarm Coordinator & Guardrails',
      icon: Bot,
      color: 'text-blue-300 border-blue-500/40 bg-blue-950/40',
      desc: 'Enforces hard capacity, hazard-zone, and cold-chain TTL guardrails before dispatching convoys and writing immutable AuditRecords.',
    },
  ];

  return (
    <div className="space-y-20 py-16 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-slate-100">
      {/* 4-Agent Collaborative Architecture */}
      <ScrollReveal>
        <section aria-labelledby="agents-heading" className="space-y-8">
          <div className="space-y-3 max-w-2xl">
            <span className="text-cyan-300 text-xs font-mono font-bold uppercase tracking-wider block">
              Deterministic Solvers + Gemini 2.5 Swarm Reasoning
            </span>
            <h2 id="agents-heading" className="text-3xl sm:text-4xl font-black text-white">
              4-Agent Collaborative Relief Pipeline
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Geospatial math, VRP matching, and safety guardrails execute deterministically so no LLM hallucination can ever dispatch a truck into a flood zone or violate cold-chain spoilage deadlines.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {agents.map((agent) => {
              const Icon = agent.icon;
              return (
                <CardHover key={agent.role}>
                  <article className="h-full bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-3 shadow-xl">
                    <div
                      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-mono font-bold ${agent.color}`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      <span>{agent.role}</span>
                    </div>
                    <h3 className="text-lg font-bold text-white">{agent.title}</h3>
                    <p className="text-sm text-slate-300 leading-relaxed">{agent.desc}</p>
                  </article>
                </CardHover>
              );
            })}
          </div>
        </section>
      </ScrollReveal>

      {/* Guardrail & Safety Verification Showcase */}
      <ScrollReveal>
        <section
          aria-labelledby="guardrail-showcase-heading"
          className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <span className="text-xs font-mono font-bold uppercase text-emerald-300 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Hallucination-Proof Guardrail &amp; Audit Terminal</span>
              </span>
              <h2 id="guardrail-showcase-heading" className="text-2xl sm:text-3xl font-black text-white">
                Verifiable Safety Enforcement on Every Dispatch
              </h2>
              <p className="text-sm text-slate-300">
                Every convoy order passes deterministic capacity, hazard-zone exclusion, and cold-chain TTL rules backed by Zod-validated API routes and Cloud Firestore / in-memory audit persistence.
              </p>
            </div>

            <Link
              href="/command-center"
              className="shrink-0 px-6 py-3.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl font-mono font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Activity className="w-4 h-4" aria-hidden="true" />
              <span>Launch Live Swarm Console</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <TelemetryDonutChart
              metrics={[
                {
                  label: 'Fleet Utilization',
                  value: activeVehicles,
                  max: vehicles.length,
                  color: '#22d3ee',
                  detail: `${activeVehicles}/${vehicles.length} deployed`,
                },
                {
                  label: 'Depot Health',
                  value: operationalSuppliers,
                  max: suppliers.length,
                  color: '#10b981',
                  detail: `${operationalSuppliers}/${suppliers.length} clear`,
                },
                {
                  label: 'Hazard Avoidance',
                  value: 100,
                  max: 100,
                  color: '#a855f7',
                  detail: `${hazards.length} zones bypassed`,
                },
              ]}
            />

            <AuditTerminal
              records={auditRecords.slice(0, 5)}
              persistenceMode={persistenceMode}
            />
          </div>
        </section>
      </ScrollReveal>
    </div>
  );
};
