import type { Metadata, Viewport } from 'next';
import 'leaflet/dist/leaflet.css';
import './globals.css';
import { EmergencyProvider } from '@/context/EmergencyContext';
import { Navbar } from '@/components/common/Navbar';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { ServiceWorkerRegistrar } from '@/components/common/ServiceWorkerRegistrar';

export const viewport: Viewport = {
  themeColor: '#020617',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'RESQAI — Autonomous Emergency Response & Supply Chain Logistics Swarm',
  description:
    'Multi-agent disaster relief logistics platform with deterministic guardrails, cold-chain prioritization, Gemini swarm reasoning, and offline PWA resilience.',
  manifest: '/manifest.webmanifest',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#090D16] text-slate-100 min-h-screen flex flex-col font-sans antialiased selection:bg-cyan-500/30 selection:text-cyan-100">
        <EmergencyProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-cyan-600 focus:text-white focus:rounded-lg font-mono text-xs focus:ring-2 focus:ring-white"
          >
            Skip to Main Content
          </a>
          <OfflineBanner />
          <ServiceWorkerRegistrar />
          <Navbar />
          <main id="main-content" className="flex-1 safe-pb">
            {children}
          </main>
        </EmergencyProvider>
      </body>
    </html>
  );
}
