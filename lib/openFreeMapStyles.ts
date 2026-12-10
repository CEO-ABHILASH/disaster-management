import { MapStyleMode } from '@/types';

export interface MapStylePreset {
  id: MapStyleMode;
  label: string;
  theme: 'dark' | 'light';
  attribution: string;
}

export const OSM_STANDARD_TILE_URL =
  'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export const ESRI_WORLD_IMAGERY_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

export const MAP_STYLE_MODES: MapStylePreset[] = [
  {
    id: 'satellite',
    label: 'Satellite',
    theme: 'dark',
    attribution: 'Esri World Imagery',
  },
  {
    id: 'normal',
    label: 'Normal',
    theme: 'light',
    attribution: '&copy; OpenStreetMap contributors',
  },
  {
    id: 'dark',
    label: 'Tactical Dark',
    theme: 'dark',
    attribution: '&copy; OpenStreetMap contributors',
  },
];

export const DEFAULT_MAP_STYLE_MODE: MapStyleMode = 'dark';

export interface LeafletTileConfig {
  url: string;
  attribution: string;
  className?: string;
}

export function resolveLeafletTileConfig(mode: MapStyleMode): LeafletTileConfig {
  if (mode === 'satellite') {
    return {
      url: ESRI_WORLD_IMAGERY_TILE_URL,
      attribution: 'Esri World Imagery',
    };
  }
  if (mode === 'normal') {
    return {
      url: OSM_STANDARD_TILE_URL,
      attribution: '&copy; OpenStreetMap contributors',
    };
  }
  return {
    url: OSM_STANDARD_TILE_URL,
    attribution: '&copy; OpenStreetMap contributors',
    className: 'tactical-dark-tiles',
  };
}
