'use client';

import React from 'react';
import {
  AlertTriangle,
  Building2,
  Layers,
  Route,
  ShieldAlert,
  Truck,
  Warehouse,
} from 'lucide-react';

import { MapStyleMode } from '@/types';
import { MAP_STYLE_MODES } from '@/lib/openFreeMapStyles';

export interface MapLayerState {
  suppliers: boolean;
  hubs: boolean;
  vehicles: boolean;
  hazardZones: boolean;
  safeRoutes: boolean;
  blockedRoutes: boolean;
}

interface MapLayerControlProps {
  layers: MapLayerState;
  onToggleLayer: (key: keyof MapLayerState) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  styleMode?: MapStyleMode;
  onSelectStyleMode?: (mode: MapStyleMode) => void;
}

export const MapLayerControl: React.FC<MapLayerControlProps> = ({
  layers,
  onToggleLayer,
  isOpen,
  onToggleOpen,
  styleMode,
  onSelectStyleMode,
}) => {
  const layerItems: {
    key: keyof MapLayerState;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    color: string;
  }[] = [
    { key: 'suppliers', label: 'Supplier Warehouses', icon: Warehouse, color: 'text-emerald-300' },
    { key: 'hubs', label: 'Disaster Relief Hubs', icon: Building2, color: 'text-rose-300' },
    { key: 'vehicles', label: 'Logistics Fleet', icon: Truck, color: 'text-cyan-300' },
    { key: 'hazardZones', label: 'Weather Hazard Zones', icon: AlertTriangle, color: 'text-amber-300' },
    { key: 'safeRoutes', label: 'Safe Detour Routes', icon: Route, color: 'text-emerald-300' },
    { key: 'blockedRoutes', label: 'Blocked Hazard Paths', icon: ShieldAlert, color: 'text-rose-300' },
  ];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        aria-label="Toggle tactical map layer controls"
        className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-mono font-bold transition shadow-lg border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
          isOpen
            ? 'bg-cyan-600 text-white border-cyan-400'
            : 'bg-slate-900 text-slate-200 hover:text-white border-slate-700 hover:bg-slate-800'
        }`}
      >
        <Layers className="w-4 h-4" aria-hidden="true" />
        <span>MAP LAYERS</span>
      </button>

      {isOpen && (
        <div
          role="region"
          aria-label="Map layer visibility toggles"
          className="absolute right-0 top-12 w-64 bg-slate-950 border border-slate-700 rounded-2xl p-4 shadow-2xl z-30 space-y-2"
        >
          <div className="border-b border-slate-800 pb-2 text-[11px] font-mono font-bold uppercase text-slate-200">
            Swarm GIS Layers
          </div>

          {styleMode && onSelectStyleMode && (
            <div className="pb-2 border-b border-slate-800 space-y-1.5">
              <span className="text-[10px] font-mono text-slate-400 uppercase block">
                Base Map View
              </span>
              <div className="grid grid-cols-3 gap-1">
                {MAP_STYLE_MODES.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={styleMode === preset.id}
                    onClick={() => onSelectStyleMode(preset.id)}
                    className={`py-1.5 px-1.5 rounded-lg text-[10px] font-mono font-bold transition cursor-pointer ${
                      styleMode === preset.id
                        ? 'bg-cyan-600 text-white'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {preset.id === 'dark' ? 'Tactical' : preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1">
            {layerItems.map((item) => {
              const Icon = item.icon;
              const active = layers[item.key];
              return (
                <label
                  key={item.key}
                  className={`flex items-center justify-between p-2 rounded-xl text-xs font-mono cursor-pointer transition ${
                    active ? 'bg-slate-900 text-white' : 'text-slate-300 hover:bg-slate-900/60'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className={`w-3.5 h-3.5 ${item.color}`} aria-hidden="true" />
                    <span className="font-semibold text-[11px]">{item.label}</span>
                  </span>

                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => onToggleLayer(item.key)}
                    className="w-4 h-4 rounded text-cyan-500 focus:ring-cyan-400 bg-slate-800 border-slate-600"
                  />
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
