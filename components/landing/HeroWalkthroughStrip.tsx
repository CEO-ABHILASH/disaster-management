'use client';

import React from 'react';
import Link from 'next/link';

const WALKTHROUGH_STEPS = [
  {
    num: '01',
    title: 'Report & Request',
    desc: 'Log urgent deficits or scan flooded roads with Gemini Vision.',
    href: '/user-portal',
    tone: 'hover:border-cyan-400/70',
  },
  {
    num: '02',
    title: 'Watch Swarm Reroute',
    desc: 'Inspect autonomous ROUTE_VETO detours across safe corridors.',
    href: '/command-center',
    tone: 'hover:border-emerald-400/70',
  },
  {
    num: '03',
    title: 'Supervisor Dispatch',
    desc: 'Approve cold-chain ambulances and assign police escorts in 1 tap.',
    href: '/supervisor',
    tone: 'hover:border-blue-400/70',
  },
];

/**
 * Interactive 3-step onboarding walkthrough strip linking evaluators straight into each core desk.
 */
export const HeroWalkthroughStrip: React.FC = () => {
  return (
    <div className="pt-2 space-y-2 text-left">
      <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-cyan-300 block">
        Recommended 3-Step Walkthrough
      </span>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {WALKTHROUGH_STEPS.map((st) => (
          <Link
            key={st.num}
            href={st.href}
            className={`p-3 rounded-xl bg-slate-900/80 border border-slate-800 ${st.tone} hover:-translate-y-0.5 hover:shadow-lg transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400`}
          >
            <div className="text-[10px] font-mono font-bold text-cyan-300">
              STEP {st.num}
            </div>
            <div className="text-xs font-mono font-bold text-white mt-0.5">
              {st.title}
            </div>
            <p className="text-[11px] text-slate-300 mt-1 leading-snug">{st.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
};
