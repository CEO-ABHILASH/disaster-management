'use client';

import React, { useEffect, useRef } from 'react';

const NODES = [
  { x: 0.14, y: 0.24, depot: true },
  { x: 0.36, y: 0.72, depot: false },
  { x: 0.56, y: 0.2, depot: true },
  { x: 0.78, y: 0.36, depot: false },
  { x: 0.86, y: 0.74, depot: true },
  { x: 0.62, y: 0.78, depot: false },
];

const ARCS = [
  { a: 0, b: 1, cx: 0.12, cy: 0.58, cold: false },
  { a: 0, b: 2, cx: 0.35, cy: 0.12, cold: true },
  { a: 2, b: 3, cx: 0.7, cy: 0.14, cold: true },
  { a: 1, b: 5, cx: 0.48, cy: 0.86, cold: false },
  { a: 5, b: 4, cx: 0.76, cy: 0.84, cold: false },
  { a: 4, b: 3, cx: 0.9, cy: 0.52, cold: true },
];

const quad = (p0: number, p1: number, p2: number, t: number) =>
  (1 - t) * (1 - t) * p0 + 2 * (1 - t) * t * p1 + t * t * p2;

/**
 * Lightweight client-only HTML5 canvas tactical supply-network backdrop.
 * Renders statically under `prefers-reduced-motion: reduce` and pauses when tab is hidden.
 */
export const LiveGridBackdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let reduced = Boolean(mq?.matches);
    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let phase = 0.25;
    let lastTs = performance.now();
    const pointer = { x: -1, y: -1, active: false };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (tPhase: number) => {
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 64) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
      for (let y = 0; y <= height; y += 64) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
      ctx.stroke();

      const px = pointer.active ? ((pointer.x / Math.max(1, width)) - 0.5) * 14 : 0;
      const py = pointer.active ? ((pointer.y / Math.max(1, height)) - 0.5) * 10 : 0;
      const hx = 0.54 * width + px * 0.4;
      const hy = 0.5 * height + py * 0.4;
      const hr = Math.min(width, height) * 0.085 * (1 + Math.sin(tPhase * Math.PI * 2) * 0.08);

      const grad = ctx.createRadialGradient(hx, hy, 4, hx, hy, hr);
      grad.addColorStop(0, 'rgba(239, 68, 68, 0.22)');
      grad.addColorStop(1, 'rgba(239, 68, 68, 0.01)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(hx, hy, hr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.28)';
      ctx.setLineDash([5, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      ARCS.forEach((arc, i) => {
        const na = NODES[arc.a];
        const nb = NODES[arc.b];
        if (!na || !nb) return;
        const [x0, y0, cx, cy, x2, y2] = [na.x * width + px, na.y * height + py, arc.cx * width + px * 0.6, arc.cy * height + py * 0.6, nb.x * width + px, nb.y * height + py];
        ctx.strokeStyle = arc.cold ? 'rgba(16, 185, 129, 0.2)' : 'rgba(34, 211, 238, 0.16)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(cx, cy, x2, y2);
        ctx.stroke();

        const u = (tPhase + i * 0.19) % 1;
        const [mx, my] = [quad(x0, cx, x2, u), quad(y0, cy, y2, u)];
        ctx.fillStyle = arc.cold ? '#34d399' : '#22d3ee';
        ctx.beginPath();
        ctx.arc(mx, my, 2.6, 0, Math.PI * 2);
        ctx.fill();
        if (arc.cold) {
          ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
          ctx.beginPath();
          ctx.arc(mx, my, 5.2, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      NODES.forEach((n) => {
        const [nx, ny] = [n.x * width + px, n.y * height + py];
        const dist = pointer.active ? Math.hypot(nx - pointer.x, ny - pointer.y) : 999;
        const boost = dist < 160 ? (1 - dist / 160) * 6 : 0;
        ctx.fillStyle = n.depot ? 'rgba(16, 185, 129, 0.25)' : 'rgba(34, 211, 238, 0.25)';
        ctx.beginPath();
        ctx.arc(nx, ny, 7 + boost, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = n.depot ? '#34d399' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(nx, ny, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    const stop = () => { if (animId) cancelAnimationFrame(animId); animId = 0; };
    const tick = (now: number) => {
      if (reduced || document.hidden) return stop();
      phase = (phase + Math.min(0.05, (now - lastTs) / 1000) * 0.085) % 1;
      lastTs = now;
      draw(phase);
      animId = requestAnimationFrame(tick);
    };
    const syncRun = () => {
      stop();
      if (reduced) draw(0.35);
      else if (!document.hidden) { lastTs = performance.now(); animId = requestAnimationFrame(tick); }
    };

    const onMove = (e: MouseEvent) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true; };
    const onResize = () => { resize(); if (reduced) draw(0.35); };
    const onVis = () => (document.hidden ? stop() : syncRun());
    const onMotion = (e: MediaQueryListEvent) => { reduced = e.matches; syncRun(); };

    resize();
    syncRun();
    window.addEventListener('resize', onResize);
    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    mq?.addEventListener('change', onMotion);
    return () => {
      stop();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('visibilitychange', onVis);
      mq?.removeEventListener('change', onMotion);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="fixed inset-0 -z-10 w-full h-full pointer-events-none" />;
};
