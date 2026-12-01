import React from 'react';
import {
  LayoutDashboard,
  UtensilsCrossed,
  Wheat,
  Factory,
  ShoppingCart,
  Calculator,
  BadgePercent,
  TrendingUp,
  ReceiptText,
  FileSpreadsheet,
  Bell,
  Settings,
  LogOut,
  ChevronRight,
  ChevronLeft,
  X,
  Menu,
  ShieldCheck
} from 'lucide-react';
import { NavPage } from '../types';

export type { NavPage };

interface SidebarProps {
  currentPage: NavPage;
  onNavigate: (page: NavPage) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onOpenMobile?: () => void;
  onCloseMobile: () => void;
  onLogout: () => void;
  ingredientIssuesCount?: number;
  alertsCount?: number;
  logoUrl?: string;
  businessName?: string;
  isSuperAdmin?: boolean;
}

function getBusinessInitials(name?: string): string {
  const clean = (name || 'MinSora')
    .replace(/^(PT\.?|CV\.?|UD\.?|KOPERASI|TOKO)\s+/i, '')
    .trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentPage,
  onNavigate,
  isCollapsed,
  onToggleCollapse,
  mobileOpen,
  onOpenMobile,
  onCloseMobile,
  onLogout,
  ingredientIssuesCount = 0,
  alertsCount = 0,
  logoUrl,
  businessName = 'Usaha Saya',
  isSuperAdmin = false
}) => {
  const initials = getBusinessInitials(businessName);

  const handleNav = (page: NavPage) => {
    onNavigate(page);
    if (window.innerWidth <= 1024) {
      onCloseMobile();
    }
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-40 lg:hidden transition-opacity"
        />
      )}

      {/* Main Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 bg-slate-950 text-slate-300 border-r border-slate-800/80 transition-all duration-300 ease-in-out flex flex-col shadow-xl overflow-hidden ${
          mobileOpen ? 'w-[280px] translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${isCollapsed ? 'lg:w-[76px]' : 'lg:w-[264px]'}`}
      >
        {/* Brand Header */}
        <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
          {!isCollapsed ? (
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-sm shrink-0 overflow-hidden p-1">
                {logoUrl ? (
                  <img src={logoUrl} alt="Logo Usaha" className="w-full h-full object-contain" />
                ) : (
                  <span className="text-[#059669] font-black text-sm tracking-wider">{initials}</span>
                )}
              </div>
              <div className="min-w-0 leading-tight">
                <h2 className="text-lg font-black text-white tracking-tight truncate">MinSora</h2>
                <span className="text-[11px] font-semibold text-slate-400 block truncate" title={businessName}>
                  {businessName}
                </span>
              </div>
            </div>
          ) : (
            <div className="w-full flex justify-center">
              <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-sm overflow-hidden p-1">
                {logoUrl ? (
                  <img src={logoUrl} alt="Logo" className="w-full h-full object-contain" />
                ) : (
                  <span className="text-[#059669] font-black text-xs">{initials}</span>
                )}
              </div>
            </div>
          )}

          {/* Controls: Collapse on desktop, Close on mobile */}
          <div className="flex items-center gap-1">
            <button
              onClick={onToggleCollapse}
              title={isCollapsed ? 'Perluas Menu' : 'Ciutkan Menu'}
              className="hidden lg:flex min-h-[44px] min-w-[44px] rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white items-center justify-center transition-colors cursor-pointer"
            >
              {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>

            <button
              onClick={onCloseMobile}
              aria-label="Tutup Menu"
              className="lg:hidden min-h-[44px] min-w-[44px] rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Navigation Menu */}
        <div className="flex-1 overflow-y-auto px-3 py-3 pb-20 lg:pb-4 space-y-4 custom-scrollbar no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {/* SECTION 1: UTAMA */}
          <div>
            {!isCollapsed && (
              <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Utama
              </div>
            )}
            <div className="space-y-1">
              <button
                onClick={() => handleNav('dashboard')}
                title="Dashboard Utama"
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs lg:text-[13px] font-bold transition-all cursor-pointer ${
                  currentPage === 'dashboard'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Dashboard Utama</span>}
              </button>
            </div>
          </div>

          {/* SECTION 2: MASTER DATA */}
          <div>
            {!isCollapsed && (
              <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Master Data
              </div>
            )}

            <div className="space-y-1">
              <button
                onClick={() => handleNav('products')}
                title="Daftar Produk"
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs lg:text-[13px] font-bold transition-all cursor-pointer ${
                  currentPage === 'products' || currentPage === 'productImport'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <UtensilsCrossed className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span className="flex-1 text-left">Daftar Produk</span>}
              </button>

              <button
                onClick={() => handleNav('ingredients')}
                title="Daftar Bahan (Halal)"
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs lg:text-[13px] font-bold transition-all cursor-pointer relative ${
                  currentPage === 'ingredients' || currentPage === 'ingredientImport'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <Wheat className="w-4 h-4 shrink-0" />
                {!isCollapsed && (
                  <>
                    <span className="flex-1 text-left">Daftar Bahan</span>
                    {ingredientIssuesCount > 0 && (
                      <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold px-1.5 py-0.2 rounded-full">
                        {ingredientIssuesCount}
                      </span>
                    )}
                  </>
                )}
                {isCollapsed && ingredientIssuesCount > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-400" />
                )}
              </button>
            </div>
          </div>

          {/* SECTION 3: OPERASIONAL & HPP */}
          <div>
            {!isCollapsed && (
              <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Operasional &amp; Biaya
              </div>
            )}
            <div className="space-y-1">
              <button
                onClick={() => handleNav('production')}
                title="Produksi & Batch"
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs lg:text-[13px] font-bold transition-all cursor-pointer ${
                  currentPage === 'production'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <Factory className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Produksi &amp; Batch</span>}
              </button>

              <button
                onClick={() => handleNav('purchases')}
                title="Pembelian Bahan"
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs lg:text-[13px] font-bold transition-all cursor-pointer ${
                  currentPage === 'purchases'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <ShoppingCart className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Pembelian Bahan</span>}
              </button>

              <button
                onClick={() => handleNav('hpp')}
                title="Kalkulator HPP"
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs lg:text-[13px] font-bold transition-all cursor-pointer ${
                  currentPage === 'hpp'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <Calculator className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Kalkulator HPP</span>}
              </button>
            </div>
          </div>

          {/* SECTION 4: TRANSAKSI */}
          <div>
            {!isCollapsed && (
              <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Transaksi &amp; Finansial
              </div>
            )}
            <div className="space-y-1">
              <button
                onClick={() => handleNav('sales')}
                title="Penjualan & Invoice"
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs lg:text-[13px] font-bold transition-all cursor-pointer ${
                  currentPage === 'sales'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <BadgePercent className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Penjualan</span>}
              </button>

              <button
                onClick={() => handleNav('finance')}
                title="Keuangan & Laba Rugi"
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs lg:text-[13px] font-bold transition-all cursor-pointer ${
                  currentPage === 'finance'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <TrendingUp className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Keuangan &amp; Laba Rugi</span>}
              </button>

              <button
                onClick={() => handleNav('tax')}
                title="Pajak UMKM (PP 20/2026: PPh Final 0.5% Berlaku Selamanya)"
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs lg:text-[13px] font-bold transition-all cursor-pointer ${
                  currentPage === 'tax'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <ReceiptText className="w-4 h-4 shrink-0" />
                {!isCollapsed && (
                  <>
                    <span className="flex-1 text-left">Pajak UMKM (PP 20)</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-extrabold">
                      0.5%
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* SECTION 5: SJPH & AUDIT */}
          <div>
            {!isCollapsed && (
              <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Kepatuhan SJPH
              </div>
            )}
            <div className="space-y-1">
              <button
                onClick={() => handleNav('reports')}
                title="Audit Internal & Laporan"
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs lg:text-[13px] font-bold transition-all cursor-pointer ${
                  currentPage === 'reports'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Audit SJPH &amp; Laporan</span>}
              </button>

              <button
                onClick={() => handleNav('alerts')}
                title="Notifikasi Kepatuhan"
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs lg:text-[13px] font-bold transition-all cursor-pointer ${
                  currentPage === 'alerts'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <Bell className="w-4 h-4 shrink-0" />
                {!isCollapsed && (
                  <>
                    <span className="flex-1 text-left">Peringatan Halal</span>
                    {alertsCount > 0 && (
                      <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full">
                        {alertsCount}
                      </span>
                    )}
                  </>
                )}
              </button>
            </div>
          </div>

          {/* SECTION 6: SISTEM */}
          <div>
            {!isCollapsed && (
              <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Sistem
              </div>
            )}
            <div className="space-y-1">
              <button
                onClick={() => handleNav('settings')}
                title="Profil & Pengaturan"
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs lg:text-[13px] font-bold transition-all cursor-pointer ${
                  currentPage === 'settings'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <Settings className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Profil &amp; Backup</span>}
              </button>

              <button
                onClick={onLogout}
                title="Keluar dari Aplikasi"
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-rose-400 hover:bg-rose-950/50 hover:text-rose-200 transition-all cursor-pointer border border-transparent ${
                  isCollapsed ? 'justify-center px-0' : ''
                }`}
              >
                <LogOut className="w-4 h-4 shrink-0 text-rose-400" />
                {!isCollapsed && <span>Keluar</span>}
              </button>
            </div>
          </div>

          {/* SECTION 7: ADMIN PUSAT (SUPER ADMIN ONLY) */}
          {isSuperAdmin && (
            <div className="pt-2 border-t border-slate-800/80">
              {!isCollapsed && (
                <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-emerald-400/80 mb-1.5">
                  Admin Pusat
                </div>
              )}
              <div className="space-y-1">
                <button
                  onClick={() => handleNav('superAdmin')}
                  title="Admin Pusat — Pantau UMKM Terdaftar"
                  className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs lg:text-[13px] font-bold transition-all cursor-pointer ${
                    currentPage === 'superAdmin'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 shadow-2xs'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                  } ${isCollapsed ? 'justify-center px-0' : ''}`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" />
                  {!isCollapsed && (
                    <>
                      <span className="flex-1 text-left">Monitoring UMKM</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/20 font-extrabold">
                        PUSAT
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer info when expanded (pojok kiri bawah) */}
        {!isCollapsed && (
          <div className="p-3 border-t border-slate-800/80 text-[10px] text-slate-500 flex items-center justify-between gap-2">
            <span className="shrink-0">v2.3.0 • SJPH</span>
            <span
              className="px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-800 font-bold truncate max-w-[140px]"
              title={businessName}
            >
              {businessName}
            </span>
          </div>
        )}
      </aside>

      {/* Fixed Bottom Navigation Bar specifically for Mobile (<768px) */}
      <nav
        aria-label="Navigasi Utama Mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_20px_rgba(15,23,42,0.08)] px-1.5 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] print:hidden"
      >
        <div className="grid grid-cols-5 gap-1">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-colors cursor-pointer ${
              currentPage === 'dashboard'
                ? 'text-[#087443] bg-emerald-50 font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <LayoutDashboard className="w-5 h-5 shrink-0" />
            <span className="text-[11px] leading-none whitespace-nowrap">Beranda</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('products')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-colors cursor-pointer ${
              currentPage === 'products' || currentPage === 'productImport'
                ? 'text-[#087443] bg-emerald-50 font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <UtensilsCrossed className="w-5 h-5 shrink-0" />
            <span className="text-[11px] leading-none whitespace-nowrap">Produk</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('production')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-colors cursor-pointer ${
              currentPage === 'production'
                ? 'text-[#087443] bg-emerald-50 font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <Factory className="w-5 h-5 shrink-0" />
            <span className="text-[11px] leading-none whitespace-nowrap">Produksi</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('sales')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-colors cursor-pointer ${
              currentPage === 'sales'
                ? 'text-[#087443] bg-emerald-50 font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <BadgePercent className="w-5 h-5 shrink-0" />
            <span className="text-[11px] leading-none whitespace-nowrap">Jual</span>
          </button>

          <button
            type="button"
            onClick={() => (mobileOpen ? onCloseMobile() : onOpenMobile?.())}
            aria-expanded={mobileOpen}
            className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-colors cursor-pointer ${
              mobileOpen ||
              [
                'ingredients',
                'ingredientImport',
                'purchases',
                'hpp',
                'finance',
                'tax',
                'reports',
                'alerts',
                'settings',
                'superAdmin'
              ].includes(currentPage)
                ? 'text-[#087443] bg-emerald-50 font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <Menu className="w-5 h-5 shrink-0" />
            <span className="text-[11px] leading-none whitespace-nowrap">Menu</span>
            {(alertsCount > 0 || ingredientIssuesCount > 0) && (
              <span className="absolute top-1.5 right-3 w-2 h-2 rounded-full bg-[#f47b20]" />
            )}
          </button>
        </div>
      </nav>
    </>
  );
};
