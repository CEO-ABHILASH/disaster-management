'use client';

import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { logger } from '@/lib/logger';

interface MapErrorBoundaryProps {
  children: React.ReactNode;
  fallbackHeightClass?: string;
}

interface MapErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Fault-tolerant React Error Boundary wrapping interactive Leaflet viewports.
 * Prevents WebGL, canvas, or third-party tile failures from crashing the parent route.
 */
export class MapErrorBoundary extends React.Component<
  MapErrorBoundaryProps,
  MapErrorBoundaryState
> {
  constructor(props: MapErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): MapErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Map rendering engine interrupted.',
    };
  }

  componentDidCatch(error: Error): void {
    logger.error('MapErrorBoundary caught Leaflet runtime failure', error);
  }

  handleRetry = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className={`w-full ${
            this.props.fallbackHeightClass ?? 'h-full min-h-[340px]'
          } bg-slate-950 border border-rose-500/40 rounded-2xl p-6 flex flex-col items-center justify-center text-center gap-3 font-mono`}
        >
          <div className="w-11 h-11 rounded-full bg-rose-950 border border-rose-500/50 text-rose-300 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <h3 className="text-sm font-black text-white uppercase">
            Map Telemetry Degraded
          </h3>
          <p className="text-xs text-slate-300 max-w-md">{this.state.message}</p>
          <button
            type="button"
            onClick={this.handleRetry}
            aria-label="Retry Map Engine"
            className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry Map Engine</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
