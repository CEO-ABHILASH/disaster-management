// @vitest-environment jsdom
import React from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Home from '@/app/page';
import { Navbar } from '@/components/common/Navbar';
import { LiveGridBackdrop } from '@/components/landing/LiveGridBackdrop';
import { EmergencyProvider } from '@/context/EmergencyContext';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

describe('Landing Page Live Canvas, Hover-Reactive Radar & Guided Spotlight Tour', () => {
  beforeEach(() => {
    window.localStorage.clear();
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

  it('renders LiveGridBackdrop canvas with aria-hidden="true" and cleans up on unmount', () => {
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame');
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(42);
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        clearRect: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        stroke: vi.fn(),
        arc: vi.fn(),
        fill: vi.fn(),
        quadraticCurveTo: vi.fn(),
        setLineDash: vi.fn(),
        setTransform: vi.fn(),
        createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      } as unknown as CanvasRenderingContext2D);

    const { container, unmount } = render(<LiveGridBackdrop />);
    const canvas = container.querySelector('canvas');
    expect(canvas).toBeTruthy();
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');
    expect(canvas?.className).toContain('-z-10');
    expect(rafSpy).toHaveBeenCalled();

    unmount();
    expect(cancelSpy).toHaveBeenCalled();
    getContextSpy.mockRestore();
  });

  it('updates hover-reactive Corridor Sentinel Radar caption and opens/navigates/closes GuidedSpotlightTour cleanly', async () => {
    const { container } = render(
      <EmergencyProvider>
        <Navbar />
        <main id="main-content">
          <Home />
        </main>
      </EmergencyProvider>
    );

    // Verify Recommended 3-Step Walkthrough & hover-reactive Radar caption
    expect(screen.getByText(/Recommended 3-Step Walkthrough/i)).toBeTruthy();
    const userPortalLinks = screen.getAllByRole('link', {
      name: /User Request Portal/i,
    });
    const heroUserPortal = userPortalLinks.find(
      (el) => el.getAttribute('data-tour-step') === '2'
    );
    expect(heroUserPortal).toBeTruthy();
    if (!heroUserPortal) throw new Error('Expected hero User Request Portal link');

    fireEvent.mouseEnter(heroUserPortal);
    expect(
      screen.getByText(
        /Submit field supply requests & Gemini Vision road hazard scans/i
      )
    ).toBeTruthy();

    // Open GuidedSpotlightTour via Interactive Guide pill
    const guideBtn = screen.getByRole('button', { name: /Interactive Guide/i });
    fireEvent.click(guideBtn);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeTruthy();
    expect(dialog.getAttribute('aria-live')).toBe('polite');
    expect(screen.getByText(/Guide 1 of 4/i)).toBeTruthy();

    // Advance step via Next button
    fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));
    expect(screen.getByText(/Guide 2 of 4/i)).toBeTruthy();

    // Advance via ArrowRight & rewind via Previous
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByText(/Guide 3 of 4/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Previous/i }));
    expect(screen.getByText(/Guide 2 of 4/i)).toBeTruthy();

    // Run axe-core WCAG audit while Spotlight Dialog is active
    const openAxeResults = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(openAxeResults.violations).toEqual([]);

    // Dismiss via Escape key
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    // Run axe-core audit on resting homepage
    const restAxeResults = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(restAxeResults.violations).toEqual([]);
  });
});
