// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EmergencyProvider } from '@/context/EmergencyContext';
import { Navbar } from '@/components/common/Navbar';
import Home from '@/app/page';
import TrustGuardrailsPage from '@/app/trust/page';
import { AdminFleetMovementView } from '@/components/admin/AdminFleetMovementView';
import { PalantirCommandCenter } from '@/components/command-center/PalantirCommandCenter';
import { UserRequestPortal } from '@/components/portals/UserRequestPortal';
import { SupervisorPortal } from '@/components/portals/SupervisorPortal';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

vi.mock('next/dynamic', () => ({
  default: () => {
    const MockLiveMap = () => (
      <div role="region" aria-label="Mock Tactical Leaflet Viewport">
        Live Map Canvas
      </div>
    );
    return MockLiveMap;
  },
}));

async function assertZeroSevereAxeViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      'color-contrast': { enabled: false },
    },
  });
  const severe = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious'
  );
  expect(severe).toEqual([]);
}

describe('WCAG Accessibility Audits Across All Pages (axe-core)', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/health') || url.includes('/api/ai-status')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              status: 'ok',
              configured: false,
              model: 'gemini-3.5-flash-lite',
              provider: 'Google AI Studio (@google/genai)',
              mode: 'DETERMINISTIC_FALLBACK',
              statusLabel: 'Fallback Mode • Add GEMINI_API_KEY',
              routesConfigured: false,
              firestoreConfigured: false,
              checkedAt: '2026-12-10T12:00:00Z',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }

      return Promise.resolve(
        new Response(
          JSON.stringify({
            lat: 17.415,
            lng: 78.445,
            temperatureC: 26.2,
            windSpeedKmh: 38,
            precipitationMm: 22,
            weatherCode: 63,
            conditionSummary: 'Moderate Rain',
            source: 'TELEMETRY_FALLBACK',
            observedAt: '2026-12-10T12:00:00Z',
            nearbyHazards: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('Overview & Landing Page has semantic landmarks, aria-live audit logs, Trust link, and zero severe axe violations', async () => {
    const { container } = render(
      <EmergencyProvider>
        <Navbar />
        <main id="main-content">
          <Home />
        </main>
      </EmergencyProvider>
    );

    expect(screen.getByRole('banner')).toBeTruthy();
    expect(screen.getByRole('main')).toBeTruthy();
    expect(screen.getByRole('log')).toBeTruthy();
    expect(
      screen.getAllByRole('link', { name: /Trust & Guardrails/i }).length
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByRole('link', { name: /Launch Live Swarm Console/i }).length
    ).toBeGreaterThanOrEqual(1);

    await assertZeroSevereAxeViolations(container);
  });

  it('Swarm Operations Console passes accessibility checks across drawers and replay timeline', async () => {
    const { container } = render(
      <EmergencyProvider>
        <main>
          <PalantirCommandCenter />
        </main>
      </EmergencyProvider>
    );

    expect(
      screen.getByRole('heading', { name: /RESQAI SWARM OPERATIONS CONSOLE/i })
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: /4-Agent Swarm Topology/i })).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: /Natural Language Commander/i })
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Replay & KPIs/i }));
    expect(
      screen.getByRole('heading', { name: /Impact Telemetry & Swarm Replay/i })
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Reasoning$/i }));
    const liveLogs = screen.getAllByRole('log');
    expect(liveLogs.length).toBeGreaterThan(0);
    expect(liveLogs[0].getAttribute('aria-live')).toBe('polite');

    await assertZeroSevereAxeViolations(container);
  });

  it('User Request Portal, Supervisor Portal, Fleet Grid, and /trust Trust & Guardrails pass axe-core WCAG audits', async () => {
    // 1. User Request Portal
    const userRender = render(
      <EmergencyProvider>
        <main>
          <UserRequestPortal />
        </main>
      </EmergencyProvider>
    );
    await assertZeroSevereAxeViolations(userRender.container);
    userRender.unmount();

    // 2. Supervisor Department Portal
    const supRender = render(
      <EmergencyProvider>
        <main>
          <SupervisorPortal />
        </main>
      </EmergencyProvider>
    );
    await assertZeroSevereAxeViolations(supRender.container);
    supRender.unmount();

    // 3. Fleet Grid View
    const fleetRender = render(
      <EmergencyProvider>
        <main>
          <AdminFleetMovementView />
        </main>
      </EmergencyProvider>
    );
    await assertZeroSevereAxeViolations(fleetRender.container);
    fleetRender.unmount();

    // 4. Trust & Guardrails Transparency Page
    const trustRender = render(
      <EmergencyProvider>
        <Navbar />
        <main>
          <TrustGuardrailsPage />
        </main>
      </EmergencyProvider>
    );
    expect(
      screen.getByRole('heading', {
        name: /TRUST, GUARDRAILS & COUNTERFACTUAL SAFETY/i,
      })
    ).toBeTruthy();
    await assertZeroSevereAxeViolations(trustRender.container);
  });
});
