import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type AccentPresetId =
  | 'emerald'
  | 'ocean-teal'
  | 'royal-indigo'
  | 'warm-amber'
  | 'rose'
  | 'custom';
export type DesignStyle = 'modern-soft' | 'glass' | 'compact-pro';

export interface ThemeSettings {
  mode: ThemeMode;
  accentId: AccentPresetId;
  customColor: string;
  designStyle: DesignStyle;
}

export interface AccentPreset {
  id: Exclude<AccentPresetId, 'custom'>;
  name: string;
  hex: string;
  description: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  {
    id: 'emerald',
    name: 'Emerald',
    hex: '#059669',
    description: 'Hijau profesional standar MinSora'
  },
  {
    id: 'ocean-teal',
    name: 'Ocean Teal',
    hex: '#0d9488',
    description: 'Biru kehijauan segar & tenang'
  },
  {
    id: 'royal-indigo',
    name: 'Royal Indigo',
    hex: '#4f46e5',
    description: 'Indigo modern bergaya SaaS korporat'
  },
  {
    id: 'warm-amber',
    name: 'Warm Amber',
    hex: '#d97706',
    description: 'Kuning amber hangat berenergi'
  },
  {
    id: 'rose',
    name: 'Rose',
    hex: '#e11d48',
    description: 'Merah mawar tegas & berkarakter'
  }
];

export interface DesignStyleOption {
  id: DesignStyle;
  name: string;
  tagline: string;
  description: string;
}

export const DESIGN_STYLE_OPTIONS: DesignStyleOption[] = [
  {
    id: 'modern-soft',
    name: 'Modern Soft',
    tagline: 'rounded-2xl • Soft Shadow',
    description: 'Kartu bersih dengan sudut membulat lembut dan bayangan halus.'
  },
  {
    id: 'glass',
    name: 'Glassmorphism',
    tagline: 'backdrop-blur-md • Border Halus',
    description: 'Kartu semi-transparan berkaca buram dengan latar gradien bernuansa.'
  },
  {
    id: 'compact-pro',
    name: 'Compact Pro',
    tagline: 'rounded-lg • Padat Data',
    description: 'Sudut tegas dengan jarak lebih ringkas untuk memuat lebih banyak data.'
  }
];

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  mode: 'light',
  accentId: 'emerald',
  customColor: '#059669',
  designStyle: 'modern-soft'
};

const STORAGE_KEY = 'minsora_theme_studio_v1';

function normalizeHex(hex: string): string {
  const cleaned = (hex || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) {
    return cleaned.toLowerCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = cleaned[1];
    const g = cleaned[2];
    const b = cleaned[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return '#059669';
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const norm = normalizeHex(hex);
  const num = parseInt(norm.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(hex1: string, hex2: string, weightHex2: number): string {
  const a = hexToRgb(hex1);
  const b = hexToRgb(hex2);
  const w = Math.max(0, Math.min(1, weightHex2));
  return rgbToHex(
    a.r * (1 - w) + b.r * w,
    a.g * (1 - w) + b.g * w,
    a.b * (1 - w) + b.b * w
  );
}

function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const srgb = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
}

export function resolveBrandHex(settings: ThemeSettings): string {
  if (settings.accentId === 'custom') {
    return normalizeHex(settings.customColor);
  }
  const preset = ACCENT_PRESETS.find((p) => p.id === settings.accentId);
  return preset ? preset.hex : '#059669';
}

export function loadStoredThemeSettings(): ThemeSettings {
  if (typeof window === 'undefined') return DEFAULT_THEME_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_THEME_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ThemeSettings>;
    const validModes: ThemeMode[] = ['light', 'dark', 'auto'];
    const validPresets: AccentPresetId[] = [
      'emerald',
      'ocean-teal',
      'royal-indigo',
      'warm-amber',
      'rose',
      'custom'
    ];
    const validStyles: DesignStyle[] = ['modern-soft', 'glass', 'compact-pro'];
    return {
      mode: validModes.includes(parsed.mode as ThemeMode)
        ? (parsed.mode as ThemeMode)
        : DEFAULT_THEME_SETTINGS.mode,
      accentId: validPresets.includes(parsed.accentId as AccentPresetId)
        ? (parsed.accentId as AccentPresetId)
        : DEFAULT_THEME_SETTINGS.accentId,
      customColor: normalizeHex(parsed.customColor || DEFAULT_THEME_SETTINGS.customColor),
      designStyle: validStyles.includes(parsed.designStyle as DesignStyle)
        ? (parsed.designStyle as DesignStyle)
        : DEFAULT_THEME_SETTINGS.designStyle
    };
  } catch {
    return DEFAULT_THEME_SETTINGS;
  }
}

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyThemeToDom(settings: ThemeSettings, systemPrefersDark: boolean): boolean {
  if (typeof document === 'undefined') return false;

  const isDark = settings.mode === 'dark' || (settings.mode === 'auto' && systemPrefersDark);
  const root = document.documentElement;

  root.classList.toggle('dark', isDark);
  root.setAttribute('data-theme-mode', settings.mode);
  root.setAttribute('data-design-style', settings.designStyle);
  root.setAttribute('data-accent-id', settings.accentId);

  const primary = resolveBrandHex(settings);
  const { r, g, b } = hexToRgb(primary);
  const lum = getRelativeLuminance(primary);

  // Darker hover shade (or slightly deeper if already dark)
  const hover = mixHex(primary, '#000000', 0.16);
  // Crisp contrast text on primary fill buttons
  const contrast = lum > 0.58 ? '#0f172a' : '#ffffff';
  // Foreground color for soft-tinted pills & text links
  const onSoft = isDark ? mixHex(primary, '#ffffff', 0.36) : mixHex(primary, '#000000', 0.14);
  const sidebarAccentText = mixHex(primary, '#ffffff', 0.42);

  root.style.setProperty('--brand-primary', primary);
  root.style.setProperty('--brand-hover', hover);
  root.style.setProperty('--brand-contrast', contrast);
  root.style.setProperty('--brand-on-soft', onSoft);
  root.style.setProperty('--brand-sidebar-text', sidebarAccentText);
  root.style.setProperty('--brand-soft', `rgba(${r}, ${g}, ${b}, ${isDark ? 0.18 : 0.11})`);
  root.style.setProperty('--brand-soft-hover', `rgba(${r}, ${g}, ${b}, ${isDark ? 0.28 : 0.18})`);
  root.style.setProperty('--brand-soft-border', `rgba(${r}, ${g}, ${b}, ${isDark ? 0.36 : 0.28})`);
  root.style.setProperty('--brand-ring', `rgba(${r}, ${g}, ${b}, 0.22)`);
  root.style.setProperty('--brand-rgb', `${r}, ${g}, ${b}`);

  return isDark;
}

// Apply immediately on module load to minimize initial flash before React mounts
if (typeof window !== 'undefined') {
  applyThemeToDom(loadStoredThemeSettings(), getSystemPrefersDark());
}

interface ThemeContextValue {
  settings: ThemeSettings;
  resolvedDark: boolean;
  activeBrandHex: string;
  isStudioOpen: boolean;
  openStudio: () => void;
  closeStudio: () => void;
  setMode: (mode: ThemeMode) => void;
  setAccentPreset: (accentId: Exclude<AccentPresetId, 'custom'>) => void;
  setCustomColor: (hex: string) => void;
  setDesignStyle: (designStyle: DesignStyle) => void;
  resetToDefault: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<ThemeSettings>(() => loadStoredThemeSettings());
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => getSystemPrefersDark());
  const [isStudioOpen, setIsStudioOpen] = useState<boolean>(false);

  // Listen for OS/mobile color-scheme changes
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      setSystemPrefersDark(e.matches);
    };
    setSystemPrefersDark(media.matches);
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', handleChange);
      return () => media.removeEventListener('change', handleChange);
    }
    media.addListener(handleChange);
    return () => media.removeListener(handleChange);
  }, []);

  // Apply to DOM & persist in localStorage
  useEffect(() => {
    applyThemeToDom(settings, systemPrefersDark);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings, systemPrefersDark]);

  const resolvedDark = settings.mode === 'dark' || (settings.mode === 'auto' && systemPrefersDark);
  const activeBrandHex = useMemo(() => resolveBrandHex(settings), [settings]);

  const openStudio = useCallback(() => setIsStudioOpen(true), []);
  const closeStudio = useCallback(() => setIsStudioOpen(false), []);

  const setMode = useCallback((mode: ThemeMode) => {
    setSettings((prev) => ({ ...prev, mode }));
  }, []);

  const setAccentPreset = useCallback((accentId: Exclude<AccentPresetId, 'custom'>) => {
    const preset = ACCENT_PRESETS.find((p) => p.id === accentId);
    setSettings((prev) => ({
      ...prev,
      accentId,
      customColor: preset ? preset.hex : prev.customColor
    }));
  }, []);

  const setCustomColor = useCallback((hex: string) => {
    setSettings((prev) => ({
      ...prev,
      accentId: 'custom',
      customColor: normalizeHex(hex)
    }));
  }, []);

  const setDesignStyle = useCallback((designStyle: DesignStyle) => {
    setSettings((prev) => ({ ...prev, designStyle }));
  }, []);

  const resetToDefault = useCallback(() => {
    setSettings(DEFAULT_THEME_SETTINGS);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      settings,
      resolvedDark,
      activeBrandHex,
      isStudioOpen,
      openStudio,
      closeStudio,
      setMode,
      setAccentPreset,
      setCustomColor,
      setDesignStyle,
      resetToDefault
    }),
    [
      settings,
      resolvedDark,
      activeBrandHex,
      isStudioOpen,
      openStudio,
      closeStudio,
      setMode,
      setAccentPreset,
      setCustomColor,
      setDesignStyle,
      resetToDefault
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
