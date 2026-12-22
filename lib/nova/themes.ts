import type {NovaThemeId} from './types';

export interface NovaThemeDefinition {
  id: NovaThemeId;
  name: string;
  subtitle: string;
  swatches: {
    bg: string;
    surface: string;
    accent: string;
    secondary: string;
  };
}

export const NOVA_THEMES: NovaThemeDefinition[] = [
  {
    id: 'navy-cobalt',
    name: 'Titanium Cyan OS',
    subtitle: 'Anodized titanium carbon with telemetry cyan & neural indigo',
    swatches: {
      bg: '#04070E',
      surface: '#09101D',
      accent: '#0284C7',
      secondary: '#6366F1',
    },
  },
  {
    id: 'obsidian-emerald',
    name: 'Circuit Matrix',
    subtitle: 'Dark silicon alloy with laser emerald & precision cyan',
    swatches: {
      bg: '#030907',
      surface: '#07130F',
      accent: '#059669',
      secondary: '#0891B2',
    },
  },
  {
    id: 'graphite-crimson',
    name: 'Mecha Core Crimson',
    subtitle: 'Stealth gunmetal chassis with tactical crimson & alloy blue',
    swatches: {
      bg: '#07070B',
      surface: '#101017',
      accent: '#E11D48',
      secondary: '#2563EB',
    },
  },
  {
    id: 'carbon-amber',
    name: 'Telemetry Amber Rig',
    subtitle: 'Machined obsidian with amber reactor gold & HUD sky blue',
    swatches: {
      bg: '#080705',
      surface: '#12100B',
      accent: '#D97706',
      secondary: '#0EA5E9',
    },
  },
];

export const DEFAULT_NOVA_THEME: NovaThemeId = 'navy-cobalt';

export function isValidNovaTheme(value: unknown): value is NovaThemeId {
  return (
    value === 'navy-cobalt' ||
    value === 'obsidian-emerald' ||
    value === 'graphite-crimson' ||
    value === 'carbon-amber'
  );
}
