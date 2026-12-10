// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EmergencyProvider } from '@/context/EmergencyContext';
import { Navbar } from '@/components/common/Navbar';
import Home from '@/app/page';
import { PalantirCommandCenter } from '@/components/command-center/PalantirCommandCenter';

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

describe('WCAG Accessibility Audits (axe-core)', () => {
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

  it('Landing Page has semantic landmarks, aria-live audit logs, and zero critical/serious axe violations', async () => {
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
      screen.getAllByRole('link', { name: /Launch Live Swarm Console/i }).length
    ).toBeGreaterThanOrEqual(1);

    const results = await axe.run(container, {
      rules: {
        'color-contrast': { enabled: false },
      },
    });
    const criticalOrSerious = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    );
    expect(criticalOrSerious).toEqual([]);
  });

  it('Operations Console has accessible drawers, live reasoning log, and zero critical/serious axe violations', async () => {
    const { container } = render(
      <EmergencyProvider>
        <main>
          <PalantirCommandCenter />
        </main>
      </EmergencyProvider>
    );

    expect(screen.getByRole('heading', { name: /RESQAI SWARM OPERATIONS CONSOLE/i })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /4-Agent Swarm Topology/i })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Natural Language Commander/i })).toBeTruthy();
    expect(screen.getAllByText(/Fallback Mode/i).length).toBeGreaterThan(0);

    const replayTab = screen.getByRole('button', { name: /Replay & KPIs/i });
    fireEvent.click(replayTab);
    expect(screen.getByRole('heading', { name: /Impact Telemetry & Swarm Replay/i })).toBeTruthy();
    expect(screen.getByLabelText(/Replay swarm adaptation timeline/i)).toBeTruthy();

    const reasoningTab = screen.getByRole('button', { name: /^Reasoning$/i });
    fireEvent.click(reasoningTab);
    const liveLogs = screen.getAllByRole('log');
    expect(liveLogs.length).toBeGreaterThan(0);
    expect(liveLogs[0].getAttribute('aria-live')).toBe('polite');

    const results = await axe.run(container, {
      rules: {
        'color-contrast': { enabled: false },
      },
    });
    const criticalOrSerious = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    );
    expect(criticalOrSerious).toEqual([]);
  });
});
