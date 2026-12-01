import React, { useEffect } from 'react';
import {
  Sun,
  Moon,
  Smartphone,
  Palette,
  RotateCcw,
  Check,
  X,
  Sparkles,
  Layers,
  LayoutGrid,
  Pipette
} from 'lucide-react';
import {
  ACCENT_PRESETS,
  DESIGN_STYLE_OPTIONS,
  ThemeMode,
  DesignStyle,
  useTheme
} from '../context/ThemeContext';

export const ThemeStudioDrawer: React.FC = () => {
  const {
    settings,
    resolvedDark,
    activeBrandHex,
    isStudioOpen,
    closeStudio,
    setMode,
    setAccentPreset,
    setCustomColor,
    setDesignStyle,
    resetToDefault
  } = useTheme();

  // Tutup dengan tombol Escape di keyboard desktop
  useEffect(() => {
    if (!isStudioOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeStudio();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isStudioOpen, closeStudio]);

  if (!isStudioOpen) return null;

  const modeOptions: {
    id: ThemeMode;
    label: string;
    sublabel: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'light',
      label: 'Terang',
      sublabel: 'Light',
      icon: <Sun className="w-4 h-4 shrink-0" />
    },
    {
      id: 'dark',
      label: 'Gelap',
      sublabel: 'Dark',
      icon: <Moon className="w-4 h-4 shrink-0" />
    },
    {
      id: 'auto',
      label: 'Sistem HP',
      sublabel: resolvedDark ? 'Auto • Gelap' : 'Auto • Terang',
      icon: <Smartphone className="w-4 h-4 shrink-0" />
    }
  ];

  const getStyleIcon = (styleId: DesignStyle) => {
    if (styleId === 'modern-soft') return <Sparkles className="w-4 h-4 shrink-0" />;
    if (styleId === 'glass') return <Layers className="w-4 h-4 shrink-0" />;
    return <LayoutGrid className="w-4 h-4 shrink-0" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="theme-studio-title"
    >
      {/* Backdrop */}
      <div
        onClick={closeStudio}
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px] transition-opacity"
      />

      {/* Bottom Sheet on Mobile (<768px) / Right Studio Drawer on Desktop (>=768px) */}
      <div className="relative z-10 w-full md:w-[440px] max-h-[88dvh] md:max-h-[calc(100dvh-2rem)] md:m-4 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-t-3xl md:rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-2xl flex flex-col overflow-hidden">
        {/* Mobile Drag / Grab Handle */}
        <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Sticky Header */}
        <div className="px-5 py-3.5 md:py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: 'var(--brand-soft)',
                color: 'var(--brand-on-soft)',
                borderColor: 'var(--brand-soft-border)'
              }}
            >
              <Palette className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="theme-studio-title"
                className="text-base font-black text-slate-900 dark:text-white tracking-tight truncate"
              >
                Kustomisasi Tampilan &amp; Desain
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Perubahan tersimpan otomatis &amp; langsung aktif
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeStudio}
            aria-label="Tutup studio tampilan"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6 custom-scrollbar">
          {/* Live Preview Strip */}
          <div
            className={`p-4 border transition-all ${
              settings.designStyle === 'compact-pro' ? 'rounded-lg p-3' : 'rounded-2xl'
            } ${
              settings.designStyle === 'glass'
                ? 'bg-white/75 dark:bg-slate-800/65 backdrop-blur-md border-slate-200/80 dark:border-slate-700/70 shadow-sm'
                : settings.designStyle === 'compact-pro'
                ? 'bg-slate-50 dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 shadow-2xs'
                : 'bg-slate-50/80 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700/80 shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Pratinjau Langsung
              </span>
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-bold border"
                style={{
                  backgroundColor: 'var(--brand-soft)',
                  color: 'var(--brand-on-soft)',
                  borderColor: 'var(--brand-soft-border)'
                }}
              >
                {activeBrandHex.toUpperCase()}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                  Kartu &amp; Tombol Utama MinSora
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {resolvedDark ? 'Mode Gelap' : 'Mode Terang'} •{' '}
                  {DESIGN_STYLE_OPTIONS.find((d) => d.id === settings.designStyle)?.name}
                </p>
              </div>
              <span
                className={`px-3.5 py-2 text-xs font-extrabold shrink-0 shadow-xs ${
                  settings.designStyle === 'compact-pro' ? 'rounded-lg' : 'rounded-xl'
                }`}
                style={{
                  backgroundColor: 'var(--brand-primary)',
                  color: 'var(--brand-contrast)'
                }}
              >
                Aksi Utama
              </span>
            </div>
          </div>

          {/* 1. Mode Pencahayaan */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                1. Mode Pencahayaan
              </h3>
              <span className="text-[11px] font-semibold text-slate-400">
                {resolvedDark ? 'Gelap Aktif' : 'Terang Aktif'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {modeOptions.map((opt) => {
                const isSelected = settings.mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    aria-pressed={isSelected}
                    className={`min-h-[56px] px-2.5 py-2.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      isSelected
                        ? 'font-extrabold shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold'
                    }`}
                    style={
                      isSelected
                        ? {
                            backgroundColor: 'var(--brand-soft)',
                            borderColor: 'var(--brand-primary)',
                            color: 'var(--brand-on-soft)'
                          }
                        : undefined
                    }
                  >
                    {opt.icon}
                    <span className="text-xs leading-tight">{opt.label}</span>
                    <span className="text-[10px] opacity-75 leading-none">{opt.sublabel}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Pilihan Warna Aksen */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                2. Warna Aksen Merek
              </h3>
              <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400">
                {activeBrandHex.toUpperCase()}
              </span>
            </div>

            {/* 5 Presets */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ACCENT_PRESETS.map((preset) => {
                const isSelected = settings.accentId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setAccentPreset(preset.id)}
                    aria-pressed={isSelected}
                    className={`min-h-[48px] px-3 py-2 rounded-xl border flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 dark:bg-slate-800 text-white border-slate-900 dark:border-white/40 shadow-sm'
                        : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-lg shrink-0 flex items-center justify-center border border-black/10 shadow-2xs"
                      style={{ backgroundColor: preset.hex }}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                    </span>
                    <span className="text-xs font-bold truncate">{preset.name}</span>
                  </button>
                );
              })}

              {/* Custom Color Trigger Button / Native Input */}
              <label
                htmlFor="theme-custom-color-input"
                className={`min-h-[48px] px-3 py-2 rounded-xl border flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                  settings.accentId === 'custom'
                    ? 'bg-slate-900 dark:bg-slate-800 text-white border-slate-900 dark:border-white/40 shadow-sm'
                    : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <span
                  className="w-6 h-6 rounded-lg shrink-0 flex items-center justify-center border border-black/15 shadow-2xs relative overflow-hidden"
                  style={{
                    backgroundColor:
                      settings.accentId === 'custom' ? settings.customColor : activeBrandHex
                  }}
                >
                  <Pipette className="w-3 h-3 text-white drop-shadow" />
                  <input
                    id="theme-custom-color-input"
                    type="color"
                    value={settings.customColor}
                    onChange={(e) => setCustomColor(e.target.value)}
                    aria-label="Pilih warna kustom merek"
                    className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                  />
                </span>
                <div className="min-w-0">
                  <span className="text-xs font-bold block leading-tight">Warna Bebas</span>
                  <span className="text-[10px] opacity-75 font-mono block leading-none mt-0.5">
                    {settings.accentId === 'custom' ? settings.customColor.toUpperCase() : 'Custom'}
                  </span>
                </div>
              </label>
            </div>
          </section>

          {/* 3. Pilihan Gaya Desain */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              3. Gaya Desain Antarmuka
            </h3>

            <div className="space-y-2.5">
              {DESIGN_STYLE_OPTIONS.map((styleOpt) => {
                const isSelected = settings.designStyle === styleOpt.id;
                return (
                  <button
                    key={styleOpt.id}
                    type="button"
                    onClick={() => setDesignStyle(styleOpt.id)}
                    aria-pressed={isSelected}
                    className={`w-full min-h-[60px] p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                      isSelected
                        ? 'shadow-xs'
                        : 'bg-slate-50/80 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                    style={
                      isSelected
                        ? {
                            backgroundColor: 'var(--brand-soft)',
                            borderColor: 'var(--brand-primary)'
                          }
                        : undefined
                    }
                  >
                    <div
                      className={`w-10 h-10 flex items-center justify-center shrink-0 border ${
                        styleOpt.id === 'compact-pro' ? 'rounded-lg' : 'rounded-xl'
                      } ${
                        styleOpt.id === 'glass'
                          ? 'bg-white/70 dark:bg-slate-900/60 backdrop-blur-md border-slate-300/70 dark:border-slate-600'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                      }`}
                      style={isSelected ? { color: 'var(--brand-on-soft)' } : undefined}
                    >
                      {getStyleIcon(styleOpt.id)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-slate-900 dark:text-white">
                          {styleOpt.name}
                        </span>
                        <span className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400">
                          {styleOpt.tagline}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                        {styleOpt.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Sticky Footer */}
        <div className="px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/95 flex items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={resetToDefault}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset ke Default</span>
          </button>

          <button
            type="button"
            onClick={closeStudio}
            className="min-h-[44px] flex-1 sm:flex-initial px-6 py-2.5 rounded-xl text-xs font-extrabold shadow-sm cursor-pointer transition-colors flex items-center justify-center"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-contrast)'
            }}
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};
