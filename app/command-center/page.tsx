import type { Metadata } from 'next';
import { PalantirCommandCenter } from '@/components/command-center/PalantirCommandCenter';

export const metadata: Metadata = {
  title: 'Swarm Operations Console | RESQAI',
  description:
    'Full-viewport autonomous emergency supply chain logistics command center with live hazard rerouting, cold-chain countdowns, and guardrail audit trails.',
};

export default function CommandCenterPage() {
  return <PalantirCommandCenter />;
}
