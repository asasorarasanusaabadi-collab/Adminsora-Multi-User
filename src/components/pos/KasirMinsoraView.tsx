import React, { useCallback, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import {
  ArrowLeft,
  BarChart3,
  CloudUpload,
  Download,
  Package,
  ShoppingBag,
  Smartphone,
  Users,
  X
} from 'lucide-react';
import { POSSettings, POSTransaction } from '../../types/pos';
import { HPPHistoryItem, Ingredient, Product, ProductionBatch } from '../../types';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { POSProvider, usePOS } from '../../context/POSContext';
import { BranchSwitcher } from './BranchSwitcher';
import { StaffSwitcherModal } from './StaffSwitcherModal';
import { POSCashierTab } from './POSCashierTab';
import { POSProductsPromosTab } from './POSProductsPromosTab';
import { POSCustomersTab } from './POSCustomersTab';
import { POSReportsSettingsTab } from './POSReportsSettingsTab';
import { POSThermalReceipt } from './POSThermalReceipt';

type POSTabKey = 'kasir' | 'produk' | 'pelanggan' | 'laporan';

interface KasirMinsoraViewProps {
  tenantId?: string;
  authUid?: string;
  businessProfile?: {
    name?: string;
    address?: string;
    phone?: string;
  };
  cashierDisplayName?: string;
  erpProducts?: Product[];
  erpHppHistory?: HPPHistoryItem[];
  erpIngredients?: Ingredient[];
  erpProductions?: ProductionBatch[];
  isAuthenticated?: boolean;
  onSyncTransactionsToERP?: (unsyncedTxs: POSTransaction[]) => Promise<string[]>;
  onDeleteSyncedPOSTransactions?: (deletedTxs: POSTransaction[]) => Promise<void>;
  onExitStandalonePOS?: () => void;
  onExitToDashboard?: () => void;
  onLogout?: () => void;
}

const KasirMinsoraShell: React.FC<
  Pick<
    KasirMinsoraViewProps,
    | 'erpProducts'
    | 'erpHppHistory'
    | 'erpIngredients'
    | 'erpProductions'
    | 'onExitStandalonePOS'
    | 'onExitToDashboard'
    | 'onLogout'
  >
> = ({
  erpProducts = [],
  erpHppHistory = [],
  erpIngredients = [],
  erpProductions = [],
  onExitStandalonePOS,
  onExitToDashboard,
  onLogout
}) => {
  const {
    isLoading,
    storageMode,
    activeBranch,
    products,
    bundles,
    promos,
    customers,
    transactions,
    shifts,
    activeShift,
    settings,
    cart,
    setCart,
    syncStatus,
    pendingOutboxCount,
    failedOutboxCount,
    pendingSyncCount,
    isSyncing,
    syncMessage,
    setSyncMessage,
    syncAndBackupJSON,
    openShift,
    closeShift,
    completeSale,
    returnTransaction,
    saveProduct,
    saveManyProducts,
    deleteProduct,
    saveBundle,
    deleteBundle,
    savePromo,
    deletePromo,
    saveCustomer,
    deleteCustomer,
    saveSettings,
    addCustomCategory,
    exportDatabase,
    restoreDatabase,
    clearTodayTransactions,
    clearBranchData
  } = usePOS();

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const [activeTab, setActiveTab] = useState<POSTabKey>('kasir');
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [printTx, setPrintTx] = useState<POSTransaction | null>(null);
  const [printSettingsOverride, setPrintSettingsOverride] = useState<POSSettings | null>(null);

  const handlePrintReceipt = useCallback(
    (tx: POSTransaction, customSettings?: POSSettings) => {
      const activeCfg = customSettings || settings;
      flushSync(() => {
        setPrintTx(tx);
        setPrintSettingsOverride(activeCfg);
      });

      let pageStyle = document.getElementById('pos-thermal-page-style') as HTMLStyleElement | null;
      if (!pageStyle) {
        pageStyle = document.createElement('style');
        pageStyle.id = 'pos-thermal-page-style';
        document.head.appendChild(pageStyle);
      }
      pageStyle.textContent = `@media print { @page { size: ${activeCfg.paperWidth} auto; margin: 2mm; } }`;

      document.body.classList.add('printing-pos-receipt');

      const cleanup = () => {
        document.body.classList.remove('printing-pos-receipt');
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);

      try {
        window.focus();
        window.print();
      } finally {
        window.setTimeout(cleanup, 60000);
      }
    },
    [settings]
  );

  const syncStatusConfig = {
    online: {
      pill: 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-200',
      dot: 'bg-emerald-500',
      label: 'Online'
    },
    pending: {
      pill: 'bg-indigo-50 border-indigo-200 text-indigo-800 dark:bg-indigo-950/50 dark:border-indigo-800 dark:text-indigo-200',
      dot: 'bg-indigo-500 animate-pulse',
      label: `Menunggu Sinkronisasi (${pendingSyncCount})`
    },
    syncing: {
      pill: 'bg-sky-50 border-sky-200 text-sky-800 dark:bg-sky-950/50 dark:border-sky-800 dark:text-sky-200',
      dot: 'bg-sky-500 animate-ping',
      label: 'Menyinkronkan...'
    },
    offline: {
      pill: 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/50 dark:border-amber-800 dark:text-amber-200',
      dot: 'bg-amber-500',
      label:
        pendingSyncCount > 0
          ? `Offline • ${pendingSyncCount} Antrean Lokal`
          : 'Offline (Data Aman di HP)'
    }
  }[syncStatus];

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top POS Bar: BranchSwitcher, Staff RBAC, Sync Status & Cloud/JSON Action */}
      <header className="md:sticky md:top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-3 sm:px-5 py-2.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {onExitStandalonePOS && (
              <button
                type="button"
                onClick={onExitStandalonePOS}
                className="min-h-[40px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Portal</span>
              </button>
            )}
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight truncate">
                Kasir Minsora
              </h1>
              <p className="text-[11px] text-slate-500 truncate">
                {activeBranch.name} • {storageMode === 'indexeddb' ? 'IndexedDB' : 'LocalStorage'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Multi-Branch Switcher with Search Cabang */}
            <BranchSwitcher />

            {/* RBAC Staff Switcher */}
            <StaffSwitcherModal
              onExitPOS={onExitStandalonePOS || onExitToDashboard}
              exitPOSLabel={onExitStandalonePOS ? 'Keluar Mode Kasir' : 'Kembali ke Dashboard'}
              onLogoutAccount={onLogout}
            />

            {/* 3-State Sync Status Indicator + Outbox Badges */}
            <div
              className={`min-h-[38px] px-2.5 sm:px-3 rounded-xl border text-xs font-extrabold flex items-center gap-2 ${syncStatusConfig.pill}`}
            >
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${syncStatusConfig.dot}`} />
              <span className="truncate max-w-[160px] sm:max-w-none">{syncStatusConfig.label}</span>
              {pendingOutboxCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-200 text-[10px] font-black tabular-nums">
                  {pendingOutboxCount} Pending
                </span>
              )}
              {failedOutboxCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('laporan')}
                  title="Lihat antrean sinkronisasi yang gagal"
                  className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black tabular-nums cursor-pointer"
                >
                  {failedOutboxCount} Gagal
                </button>
              )}
            </div>

            {/* Sinkronisasi Cloud & Backup JSON CTA */}
            <button
              type="button"
              disabled={isSyncing}
              onClick={syncAndBackupJSON}
              className="min-h-[38px] px-3 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <CloudUpload className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">
                {isSyncing ? 'Menyinkronkan...' : 'Sinkronisasi Cloud & Backup JSON'}
              </span>
              <span className="sm:hidden">Sync &amp; Backup</span>
            </button>

            {!isInstalled && (isInstallable || isIOS) && (
              <button
                type="button"
                onClick={() => {
                  if (isInstallable) install();
                  else setIosGuideOpen(true);
                }}
                className="min-h-[38px] px-3 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="hidden sm:inline">Install Aplikasi ke HP</span>
              </button>
            )}
          </div>
        </div>

        {/* Desktop 4-Tab Bar */}
        <div className="hidden md:grid grid-cols-4 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl">
          {(
            [
              { id: 'kasir', label: 'Kasir', icon: ShoppingBag },
              { id: 'produk', label: 'Produk & Promo', icon: Package },
              { id: 'pelanggan', label: 'Pelanggan', icon: Users },
              { id: 'laporan', label: 'Laporan & Setting', icon: BarChart3 }
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-[1440px] mx-auto p-3 sm:p-5">
        {syncMessage && (
          <div className="mb-3 p-3 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-xs font-bold text-sky-800 dark:text-sky-200 flex items-center justify-between">
            <span>{syncMessage}</span>
            <button type="button" onClick={() => setSyncMessage('')} className="cursor-pointer p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="py-16 text-center text-xs font-bold text-slate-400">
            Memuat database lokal Kasir Minsora...
          </div>
        ) : (
          <>
            {activeTab === 'kasir' && (
              <POSCashierTab
                products={products}
                bundles={bundles}
                promos={promos}
                customers={customers}
                settings={settings}
                activeShift={activeShift}
                cart={cart}
                onChangeCart={setCart}
                onOpenShift={openShift}
                onCompleteSale={completeSale}
                onPrintReceipt={handlePrintReceipt}
              />
            )}

            {activeTab === 'produk' && (
              <POSProductsPromosTab
                products={products}
                bundles={bundles}
                promos={promos}
                erpProducts={erpProducts}
                erpHppHistory={erpHppHistory}
                erpIngredients={erpIngredients}
                erpProductions={erpProductions}
                customCategories={settings.customCategories}
                onAddCustomCategory={addCustomCategory}
                onSaveProduct={saveProduct}
                onSaveManyProducts={saveManyProducts}
                onDeleteProduct={deleteProduct}
                onSaveBundle={saveBundle}
                onDeleteBundle={deleteBundle}
                onSavePromo={savePromo}
                onDeletePromo={deletePromo}
              />
            )}

            {activeTab === 'pelanggan' && (
              <POSCustomersTab
                customers={customers}
                onSaveCustomer={saveCustomer}
                onDeleteCustomer={deleteCustomer}
              />
            )}

            {activeTab === 'laporan' && (
              <POSReportsSettingsTab
                transactions={transactions}
                shifts={shifts}
                activeShift={activeShift}
                settings={settings}
                onReturnTransaction={returnTransaction}
                onOpenShift={openShift}
                onCloseShift={closeShift}
                onSaveSettings={saveSettings}
                onPrintReceipt={handlePrintReceipt}
                onExportDatabase={exportDatabase}
                onRestoreDatabase={restoreDatabase}
                onClearTodayTransactions={clearTodayTransactions}
                onClearAllData={clearBranchData}
              />
            )}
          </>
        )}
      </div>

      {/* Mobile 4-Tab Thumb-Friendly Bottom Navigation (< 768px) */}
      <nav
        aria-label="Navigasi Kasir Minsora"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-1.5 pt-1 pb-[max(0.3rem,env(safe-area-inset-bottom))] print:hidden"
      >
        <div className="grid grid-cols-4 gap-1">
          {(
            [
              { id: 'kasir', label: 'Kasir', icon: ShoppingBag },
              { id: 'produk', label: 'Produk & Promo', icon: Package },
              { id: 'pelanggan', label: 'Pelanggan', icon: Users },
              { id: 'laporan', label: 'Laporan & Setting', icon: BarChart3 }
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 cursor-pointer transition-colors ${
                  active
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 font-extrabold'
                    : 'text-slate-500 dark:text-slate-400 font-semibold'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="text-[10px] leading-tight truncate max-w-full">{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* iOS Safari Add-to-Home-Screen Guide Sheet */}
      {iosGuideOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-emerald-600" />
                <h4 className="text-sm font-black">Install Kasir Minsora di iPhone / iPad</h4>
              </div>
              <button
                type="button"
                onClick={() => setIosGuideOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-2 list-decimal pl-4">
              <li>
                Ketuk tombol <b>Share (Bagikan)</b> pada toolbar Safari di bagian bawah layar.
              </li>
              <li>
                Gulir ke bawah lalu pilih <b>Add to Home Screen (Tambah ke Layar Utama)</b>.
              </li>
              <li>
                Ketuk <b>Add</b>. Aplikasi Kasir Minsora siap dibuka secara offline kapan saja!
              </li>
            </ol>
          </div>
        </div>
      )}

      {/* Scoped Thermal Print Container portaled directly onto document.body */}
      {printTx &&
        typeof document !== 'undefined' &&
        createPortal(
          <div id="pos-thermal-print-root" aria-hidden="true">
            <POSThermalReceipt tx={printTx} settings={printSettingsOverride || settings} />
          </div>,
          document.body
        )}
    </div>
  );
};

export const KasirMinsoraView: React.FC<KasirMinsoraViewProps> = ({
  tenantId,
  authUid,
  businessProfile,
  cashierDisplayName = 'Pemilik Usaha',
  erpProducts = [],
  erpHppHistory = [],
  erpIngredients = [],
  erpProductions = [],
  isAuthenticated = false,
  onSyncTransactionsToERP,
  onDeleteSyncedPOSTransactions,
  onExitStandalonePOS,
  onExitToDashboard,
  onLogout
}) => {
  return (
    <POSProvider
      tenantId={tenantId}
      authUid={authUid}
      ownerDisplayName={cashierDisplayName}
      businessProfile={businessProfile}
      isAuthenticated={isAuthenticated}
      onSyncTransactionsToERP={onSyncTransactionsToERP}
      onDeleteSyncedPOSTransactions={onDeleteSyncedPOSTransactions}
    >
      <KasirMinsoraShell
        erpProducts={erpProducts}
        erpHppHistory={erpHppHistory}
        erpIngredients={erpIngredients}
        erpProductions={erpProductions}
        onExitStandalonePOS={onExitStandalonePOS}
        onExitToDashboard={onExitToDashboard}
        onLogout={onLogout}
      />
    </POSProvider>
  );
};
