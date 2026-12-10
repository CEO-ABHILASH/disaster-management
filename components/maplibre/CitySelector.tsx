'use client';

import React, { useState } from 'react';
import { ChevronDown, MapPin, Search } from 'lucide-react';
import { CITIES_DATA } from '@/data/logisticsData';
import { CityPreset } from '@/types';

interface CitySelectorProps {
  selectedCity: CityPreset;
  onSelectCity: (city: CityPreset) => void;
}

export const CitySelector: React.FC<CitySelectorProps> = ({
  selectedCity,
  onSelectCity,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCities = CITIES_DATA.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.regionLabel.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-label={`Select operational theater, currently ${selectedCity.name}`}
        className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-100 border border-slate-700 text-xs font-mono font-bold transition shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
      >
        <MapPin className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
        <span>{selectedCity.name}</span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Operational theater selector"
          className="absolute left-0 top-12 w-72 bg-slate-950 border border-slate-700 rounded-2xl p-3 shadow-2xl z-30 space-y-2"
        >
          <div className="relative">
            <Search
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-300"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter operational sector..."
              aria-label="Filter operational sector"
              className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-400 font-mono"
            />
          </div>

          <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
            {filteredCities.map((city) => (
              <button
                key={city.id}
                type="button"
                onClick={() => {
                  onSelectCity(city);
                  setIsOpen(false);
                  setSearchQuery('');
                }}
                className={`w-full flex items-center justify-between p-2 rounded-xl text-xs font-mono transition text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                  selectedCity.id === city.id
                    ? 'bg-cyan-700 text-white'
                    : 'text-slate-200 hover:bg-slate-900'
                }`}
              >
                <div>
                  <div className="font-bold">{city.name}</div>
                  <div className="text-[10px] text-slate-300">{city.regionLabel}</div>
                </div>
                <span className="text-[10px] text-slate-300">
                  {city.center[1].toFixed(2)}°N
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
