'use client';

import React from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { useEmergency } from '@/context/EmergencyContext';

export const OfflineBanner: React.FC = () => {
  const { isOffline, toggleOfflineMode, offlineQueue, syncOfflineQueue } =
    useEmergency();

  if (!isOffline && offlineQueue.length === 0) return null;

  return (
    <div
      role="alert"
      className="bg-amber-950/95 border-b border-amber-500/60 text-amber-100 px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-3 shadow-md z-50 sticky top-0"
    >
      <div className="flex items-center gap-2">
        <WifiOff className="w-4 h-4 text-amber-300 shrink-0 animate-pulse" aria-hidden="true" />
        <div>
          <span className="font-semibold text-white">
            {isOffline ? 'LOW CONNECTIVITY / OFFLINE BUFFER ACTIVE' : 'NETWORK RESTORED'}
          </span>
          <span className="ml-2 text-amber-200">
            {isOffline
              ? 'Swarm simulation events will queue locally until connection returns.'
              : `${offlineQueue.length} queued swarm event(s) ready to synchronize.`}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {offlineQueue.length > 0 && (
          <span className="bg-amber-900 text-amber-100 px-2 py-0.5 rounded text-[11px] font-mono border border-amber-600">
            {offlineQueue.length} queued
          </span>
        )}

        {isOffline ? (
          <button
            type="button"
            onClick={toggleOfflineMode}
            className="px-3 py-1 bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono font-bold rounded transition text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
          >
            Restore Online Sync
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void syncOfflineQueue()}
            className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-mono font-bold rounded transition flex items-center gap-1 text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>Sync Queue</span>
          </button>
        )}
      </div>
    </div>
  );
};
