import React, { useState, useRef, useEffect } from 'react';
import { Menu, Search, CheckCircle2, Bell, Settings, LogOut, UtensilsCrossed, Wheat, Factory, X, Cloud, RefreshCw, ShieldCheck, Palette, Store } from 'lucide-react';
import { NavPage } from './Sidebar';
import { Product, Ingredient, ProductionBatch } from '../types';
import { useTheme } from '../context/ThemeContext';

interface TopbarProps {
  onToggleSidebar: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  userName?: string;
  businessName?: string;
  onNavigateAlerts?: () => void;
  alertCount?: number;
  onNavigateSettings?: () => void;
  onLogout?: () => void;
  logoUrl?: string;
  products?: Product[];
  ingredients?: Ingredient[];
  productions?: ProductionBatch[];
  onNavigate?: (page: NavPage) => void;
  syncStatus?: 'connected' | 'syncing' | 'offline' | 'error';
  isSuperAdmin?: boolean;
}

function getInitials(label?: string): string {
  const clean = (label || 'MS')
    .replace(/^(PT\.?|CV\.?|UD\.?|KOPERASI|TOKO)\s+/i, '')
    .trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const Topbar: React.FC<TopbarProps> = ({
  onToggleSidebar,
  searchQuery,
  onSearchChange,
  userName = 'Pemilik Usaha',
  businessName = 'Usaha Saya',
  onNavigateAlerts,
  alertCount = 0,
  onNavigateSettings,
  onLogout,
  logoUrl,
  products = [],
  ingredients = [],
  productions = [],
  onNavigate,
  syncStatus = 'connected',
  isSuperAdmin = false
}) => {
  const { openStudio, activeBrandHex } = useTheme();
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const brandInitials = getInitials(businessName);
  const userInitials = getInitials(userName);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const query = searchQuery.trim().toLowerCase();

  // Search results
  const matchingProducts = query
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.code.toLowerCase().includes(query) ||
          p.formula?.toLowerCase().includes(query)
      ).slice(0, 4)
    : [];

  const matchingIngredients = query
    ? ingredients.filter(
        (i) =>
          i.name.toLowerCase().includes(query) ||
          i.brand.toLowerCase().includes(query) ||
          i.cert.toLowerCase().includes(query)
      ).slice(0, 4)
    : [];

  const matchingProductions = query
    ? productions.filter(
        (pr) =>
          pr.batch.toLowerCase().includes(query) ||
          pr.productName.toLowerCase().includes(query)
      ).slice(0, 4)
    : [];

  const totalResults = matchingProducts.length + matchingIngredients.length + matchingProductions.length;

  const handleSelectResult = (page: NavPage) => {
    if (onNavigate) {
      onNavigate(page);
    }
    setIsSearchFocused(false);
    setShowMobileSearch(false);
  };

  return (
    <header className="h-[64px] sm:h-[74px] bg-white/95 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-3 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-30 shadow-xs transition-colors">
      {/* Left side: Hamburger & Brand Title */}
      <div className="flex items-center gap-2 sm:gap-4 min-w-0">
        <button
          onClick={onToggleSidebar}
          aria-label="Toggle Menu Sidebar"
          title="Buka/Tutup Menu Navigasi"
          style={{
            backgroundColor: 'var(--brand-soft)',
            color: 'var(--brand-on-soft)',
            borderColor: 'var(--brand-soft-border)'
          }}
          className="min-h-[44px] min-w-[44px] w-11 h-11 rounded-xl hover:opacity-90 flex items-center justify-center transition-all cursor-pointer border shadow-xs shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-center overflow-hidden p-1 shrink-0">
            {logoUrl ? (
              <img src={logoUrl} alt="Logo" className="w-full h-full object-contain" />
            ) : (
              <div
                style={{ backgroundImage: `linear-gradient(135deg, ${activeBrandHex}, #f47b20)` }}
                className="w-full h-full rounded-lg text-white flex items-center justify-center font-black text-xs sm:text-sm"
              >
                {brandInitials}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span
                style={{ color: 'var(--brand-on-soft)' }}
                className="text-base sm:text-lg font-black leading-none truncate"
              >
                MinSora
              </span>
              <span className="hidden md:inline-block text-xs font-semibold text-slate-600 dark:text-slate-300 truncate max-w-[260px]" title={businessName}>
                • {businessName}
              </span>
            </div>
            <span
              style={{ color: 'var(--brand-on-soft)' }}
              className="hidden sm:flex items-center gap-1 text-[11px] font-semibold mt-0.5"
            >
              <CheckCircle2 className="w-3 h-3 inline" /> Sistem Manajemen UMKM
            </span>
          </div>
        </div>
      </div>

      {/* Middle: Desktop Global Search */}
      <div ref={searchContainerRef} className="flex-1 max-w-lg mx-4 hidden md:block relative">
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setIsSearchFocused(true)}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setIsSearchFocused(true);
            }}
            placeholder="Cari produk olahan, bahan halal, nomor batch..."
            className="w-full min-h-[44px] bg-[#f5f8f6] dark:bg-slate-800/80 border border-[#e3ece7] dark:border-slate-700 rounded-xl py-2 pl-10 pr-10 text-base md:text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-[var(--brand-primary)] focus:ring-3 focus:ring-[var(--brand-ring)] outline-none transition-all shadow-2xs"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
          {searchQuery && (
            <button
              onClick={() => {
                onSearchChange('');
                setIsSearchFocused(false);
              }}
              aria-label="Bersihkan pencarian"
              className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        {/* Live Search Results Dropdown */}
        {isSearchFocused && query && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden z-50 text-xs divide-y divide-slate-100 dark:divide-slate-800 max-h-[380px] overflow-y-auto">
            {totalResults > 0 ? (
              <>
                {matchingProducts.length > 0 && (
                  <div className="p-2">
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <UtensilsCrossed className="w-3 h-3 text-[#087443]" /> Master Produk ({matchingProducts.length})
                    </div>
                    {matchingProducts.map((p) => (
                      <div
                        key={p.id}
                        onClick={() => handleSelectResult('products')}
                        className="p-2 rounded-xl hover:bg-[#e9f8f0] cursor-pointer transition-colors flex items-center justify-between"
                      >
                        <div>
                          <b className="text-slate-900 block">{p.name}</b>
                          <span className="text-[11px] text-slate-500 font-mono">Kode: {p.code} • {p.category}</span>
                        </div>
                        <span className="text-[10px] font-bold text-[#087443] bg-emerald-50 px-2 py-0.5 rounded-full">
                          Lihat Produk →
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {matchingIngredients.length > 0 && (
                  <div className="p-2">
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Wheat className="w-3 h-3 text-amber-600" /> Bahan Baku ({matchingIngredients.length})
                    </div>
                    {matchingIngredients.map((i) => (
                      <div
                        key={i.id}
                        onClick={() => handleSelectResult('ingredients')}
                        className="p-2 rounded-xl hover:bg-amber-50/60 cursor-pointer transition-colors flex items-center justify-between"
                      >
                        <div>
                          <b className="text-slate-900 block">{i.name}</b>
                          <span className="text-[11px] text-slate-500">Merek: {i.brand} • Sertifikat: {i.cert}</span>
                        </div>
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-100/70 px-2 py-0.5 rounded-full">
                          Stok: {i.stock} {i.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {matchingProductions.length > 0 && (
                  <div className="p-2">
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Factory className="w-3 h-3 text-blue-600" /> Batch Produksi ({matchingProductions.length})
                    </div>
                    {matchingProductions.map((pr) => (
                      <div
                        key={pr.id}
                        onClick={() => handleSelectResult('production')}
                        className="p-2 rounded-xl hover:bg-blue-50/60 cursor-pointer transition-colors flex items-center justify-between"
                      >
                        <div>
                          <b className="text-slate-900 font-mono block">{pr.batch}</b>
                          <span className="text-[11px] text-slate-500">{pr.productName} ({pr.qty} porsi)</span>
                        </div>
                        <span className="text-[10px] font-bold text-blue-700 bg-blue-100/70 px-2 py-0.5 rounded-full">
                          Batch →
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="p-4 text-center text-slate-400">
                Tidak ada data yang cocok dengan &quot;{query}&quot;
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right side: Quick Actions & Profile */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Firebase Cloud Sync Badge */}
        <div
          title={
            syncStatus === 'syncing'
              ? 'Menyinkronkan data dengan Firebase Firestore Cloud...'
              : syncStatus === 'connected'
              ? 'Tersinkronisasi secara realtime dengan Firebase Firestore Cloud'
              : 'Koneksi Cloud sedang offline — perubahan akan disinkronkan saat koneksi kembali'
          }
          className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all shadow-2xs select-none cursor-default ${
            syncStatus === 'offline' || syncStatus === 'error'
              ? 'bg-amber-50/80 border-amber-200 text-amber-800'
              : 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
          }`}
        >
          {syncStatus === 'syncing' ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600" />
              <span>Syncing Cloud...</span>
            </>
          ) : syncStatus === 'offline' || syncStatus === 'error' ? (
            <>
              <span className="relative flex h-2 w-2">
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
              </span>
              <Cloud className="w-3.5 h-3.5 text-amber-600" />
              <span className="hidden xl:inline">Mode Offline</span>
            </>
          ) : (
            <>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <Cloud className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden xl:inline">Firebase Cloud</span>
            </>
          )}
        </div>

        {/* Quick Kasir Minsora POS Shortcut */}
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('pos')}
            title="Buka Kasir Minsora (POS Offline-First)"
            className="flex min-h-[44px] items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-extrabold transition-colors cursor-pointer shrink-0"
          >
            <Store className="w-4 h-4 text-[#059669] shrink-0" />
            <span className="hidden lg:inline">Kasir Minsora</span>
          </button>
        )}

        {/* Super Admin Quick Shortcut */}
        {isSuperAdmin && onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('superAdmin')}
            title="Buka Menu Admin Pusat — Monitoring UMKM Terdaftar"
            className="hidden sm:flex min-h-[44px] items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-extrabold transition-colors cursor-pointer shrink-0"
          >
            <ShieldCheck className="w-4 h-4 text-[#f47b20]" />
            <span className="hidden lg:inline">Admin Pusat</span>
          </button>
        )}

        {/* Mobile Search Icon Toggle */}
        <button
          onClick={() => setShowMobileSearch((prev) => !prev)}
          title="Cari"
          aria-label="Cari data"
          className="md:hidden min-h-[44px] min-w-[44px] w-11 h-11 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-[var(--brand-soft)] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Theme & Design Studio Button (Mobile + Desktop) */}
        <button
          type="button"
          onClick={openStudio}
          title="Kustomisasi Tampilan & Desain"
          aria-label="Kustomisasi Tampilan & Desain"
          style={{
            backgroundColor: 'var(--brand-soft)',
            color: 'var(--brand-on-soft)',
            borderColor: 'var(--brand-soft-border)'
          }}
          className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-extrabold transition-all hover:opacity-90 cursor-pointer shrink-0 shadow-2xs"
        >
          <Palette className="w-4 h-4 shrink-0" />
          <span className="hidden xl:inline">Tampilan</span>
        </button>

        {/* Notification Bell */}
        {onNavigateAlerts && (
          <button
            onClick={onNavigateAlerts}
            title="Peringatan Kepatuhan Halal & Stok"
            className="relative min-h-[44px] min-w-[44px] w-11 h-11 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-[var(--brand-soft)] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Bell className="w-4 h-4" />
            {alertCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-[#f47b20] text-white text-[9px] sm:text-[10px] font-black flex items-center justify-center shadow-xs animate-pulse">
                {alertCount}
              </span>
            )}
          </button>
        )}

        {/* Settings button */}
        {onNavigateSettings && (
          <button
            onClick={onNavigateSettings}
            title="Profil Perusahaan & Pengaturan"
            className="hidden sm:flex min-h-[44px] min-w-[44px] w-11 h-11 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-[var(--brand-soft)] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Settings className="w-4 h-4" />
          </button>
        )}

        {/* Profile Pill */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 pl-1.5 sm:pl-2 border-l border-slate-200 dark:border-slate-700 shrink-0">
          <div className="hidden lg:block text-right">
            <span className="block text-xs font-black text-slate-800 dark:text-slate-100 leading-tight">
              {userName}
            </span>
            <small
              style={{ color: 'var(--brand-on-soft)' }}
              className="text-[10px] font-bold uppercase tracking-wider block"
            >
              Penyelia Halal
            </small>
          </div>
          <div
            title={`Login sebagai ${userName}`}
            style={{
              backgroundColor: 'var(--brand-soft)',
              color: 'var(--brand-on-soft)',
              borderColor: 'var(--brand-soft-border)'
            }}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center font-black text-xs sm:text-sm shadow-xs select-none shrink-0"
          >
            {userInitials}
          </div>

          {onLogout && (
            <button
              onClick={onLogout}
              title="Keluar"
              aria-label="Keluar dari akun"
              className="min-h-[44px] min-w-[44px] w-11 h-11 flex items-center justify-center rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer lg:hidden shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile Search Overlay */}
      {showMobileSearch && (
        <div className="md:hidden absolute top-[64px] sm:top-[74px] left-0 right-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-3 shadow-lg z-50">
          <div className="relative">
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari produk, bahan halal, nomor batch..."
              className="w-full min-h-[44px] bg-[#f5f8f6] dark:bg-slate-800 border border-[#e3ece7] dark:border-slate-700 rounded-xl py-2.5 pl-10 pr-12 text-base text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-[var(--brand-primary)] outline-none"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
            <button
              onClick={() => setShowMobileSearch(false)}
              aria-label="Tutup pencarian"
              className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {query && totalResults > 0 && (
            <div className="mt-2 max-h-60 overflow-y-auto space-y-1">
              {matchingProducts.map((p) => (
                <div
                  key={p.id}
                  onClick={() => handleSelectResult('products')}
                  className="p-2 rounded-lg bg-slate-50 text-xs flex justify-between items-center"
                >
                  <span className="font-bold text-slate-800">{p.name} ({p.code})</span>
                  <span className="text-[10px] text-[#087443] font-bold">Produk →</span>
                </div>
              ))}
              {matchingIngredients.map((i) => (
                <div
                  key={i.id}
                  onClick={() => handleSelectResult('ingredients')}
                  className="p-2 rounded-lg bg-amber-50/60 text-xs flex justify-between items-center"
                >
                  <span className="font-bold text-slate-800">{i.name}</span>
                  <span className="text-[10px] text-amber-700 font-bold">Stok: {i.stock} {i.unit}</span>
                </div>
              ))}
              {matchingProductions.map((pr) => (
                <div
                  key={pr.id}
                  onClick={() => handleSelectResult('production')}
                  className="p-2 rounded-lg bg-blue-50/60 text-xs flex justify-between items-center"
                >
                  <span className="font-mono font-bold text-slate-800">{pr.batch}</span>
                  <span className="text-[10px] text-blue-700 font-bold">{pr.productName}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </header>
  );
};
