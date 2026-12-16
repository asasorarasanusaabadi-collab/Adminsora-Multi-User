import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Bluetooth,
  Clock,
  CloudUpload,
  Coins,
  Database,
  Download,
  FileDown,
  History,
  ImagePlus,
  Lock,
  MessageCircle,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Trash2,
  Upload,
  Wallet,
  X
} from 'lucide-react';
import {
  POSPaperWidth,
  POSQrisConfig,
  POSSettings,
  POSShift,
  POSTransaction
} from '../../types/pos';
import { rupiah } from '../../utils/formatters';
import { compressImageForPOS } from '../../utils/imageCompress';
import { POSThermalReceipt } from './POSThermalReceipt';
import {
  buildWhatsAppReceiptUrl,
  connectBluetoothPrinter,
  disconnectBluetoothPrinter,
  getConnectedPrinterName,
  isWebBluetoothSupported,
  printReceiptViaBluetooth,
  testPrintBluetooth
} from '../../utils/escPosPrinter';
import { downloadBlobSafely } from '../../utils/pdfHelper';
import { exportThermalReceiptPDF } from '../../utils/posReceiptPrint';
import { POSDatabaseSnapshot, toLocalDateKey } from '../../services/posDb';
import { usePOS } from '../../context/POSContext';
import { POSPluginsReferralTab } from './POSPluginsReferralTab';
import { CloudBackendKind } from '../../services/posCloudAdapter';

interface POSReportsSettingsTabProps {
  transactions: POSTransaction[];
  shifts: POSShift[];
  activeShift: POSShift | null;
  settings: POSSettings;
  onReturnTransaction: (txId: string, reason: string) => Promise<void>;
  onOpenShift: (cashierName: string, openingCash: number) => Promise<void>;
  onCloseShift: (actualCash: number, notes: string) => Promise<void>;
  onSaveSettings: (nextSettings: POSSettings) => Promise<void>;
  onPrintReceipt: (tx: POSTransaction, customSettings?: POSSettings) => void;
  onExportDatabase: () => Promise<POSDatabaseSnapshot>;
  onRestoreDatabase: (snapshot: POSDatabaseSnapshot) => Promise<void>;
  onClearTodayTransactions?: () => Promise<number>;
  onClearAllData?: () => Promise<void>;
}

export const POSReportsSettingsTab: React.FC<POSReportsSettingsTabProps> = ({
  transactions,
  shifts,
  activeShift,
  settings,
  onReturnTransaction,
  onOpenShift,
  onCloseShift,
  onSaveSettings,
  onPrintReceipt,
  onExportDatabase,
  onRestoreDatabase,
  onClearTodayTransactions,
  onClearAllData
}) => {
  const {
    tenantId,
    activeBranch,
    activeStaff,
    can,
    isPluginEnabled,
    cashMovements,
    addCashMovement,
    deleteTransaction,
    syncQueue,
    outboxItems,
    pendingOutboxCount,
    failedOutboxCount,
    failedOutboxItems,
    pendingSyncCount,
    syncNow,
    retryOutboxItem,
    retryAllFailedOutbox,
    syncAndBackupJSON,
    isSyncing,
    cloudBackend,
    setCloudBackend,
    storageMode
  } = usePOS();

  const canViewHPP = can('viewHPP');
  const canViewProfit = can('viewProfit');
  const canDeleteTx = can('deleteTransaction');
  const canReturnTx = can('returnTransaction');
  const canManageCash = can('manageCash');
  const canManageSettings = can('manageSettings');
  const multiPrinterEnabled = isPluginEnabled('multi_printer');

  const [subTab, setSubTab] = useState<'reports' | 'shifts' | 'plugins' | 'settings'>('reports');
  const [period, setPeriod] = useState<'today' | '7d' | '30d' | 'all'>('7d');
  const [selectedTx, setSelectedTx] = useState<POSTransaction | null>(null);
  const [returnTarget, setReturnTarget] = useState<POSTransaction | null>(null);
  const [returnReason, setReturnReason] = useState('Barang dikembalikan pelanggan');
  const [deleteTxTarget, setDeleteTxTarget] = useState<POSTransaction | null>(null);
  const [notice, setNotice] = useState('');

  // Shift form states
  const [openCashier, setOpenCashier] = useState(activeStaff.name || 'Kasir Utama');
  const [openModal, setOpenModal] = useState('200000');
  const [actualCashInput, setActualCashInput] = useState('');
  const [shiftNotes, setShiftNotes] = useState('');

  // Manual Cash Mutation states
  const [cashType, setCashType] = useState<'in' | 'out'>('out');
  const [cashCategory, setCashCategory] = useState('Biaya Operasional');
  const [cashAmount, setCashAmount] = useState('');
  const [cashNotes, setCashNotes] = useState('');

  // Settings form state
  const [draftSettings, setDraftSettings] = useState<POSSettings>(settings);
  const [btDeviceName, setBtDeviceName] = useState<string | null>(getConnectedPrinterName());
  const [btMsg, setBtMsg] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmClearTodayOpen, setConfirmClearTodayOpen] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const todayTransactionsCount = useMemo(() => {
    const todayKey = toLocalDateKey(new Date());
    return transactions.filter((tx) => toLocalDateKey(tx.createdAt) === todayKey).length;
  }, [transactions]);

  React.useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  const filteredTx = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return transactions.filter((tx) => {
      if (period === 'all') return true;
      const t = new Date(tx.createdAt).getTime();
      if (period === 'today') return t >= startOfToday;
      const days = period === '7d' ? 7 : 30;
      return t >= startOfToday - (days - 1) * 86400000;
    });
  }, [transactions, period]);

  const reportStats = useMemo(() => {
    const completed = filteredTx.filter((t) => t.status === 'completed');
    const netTurnover = completed.reduce((sum, t) => sum + t.total, 0);
    const totalHpp = completed.reduce((sum, t) => sum + t.totalHpp, 0);
    const grossProfit = netTurnover - totalHpp;
    const marginPct = netTurnover > 0 ? Math.round((grossProfit / netTurnover) * 100) : 0;
    const returnedCount = filteredTx.filter((t) => t.status === 'returned').length;
    return {
      count: completed.length,
      returnedCount,
      netTurnover,
      totalHpp,
      grossProfit,
      marginPct
    };
  }, [filteredTx]);

  const cashSummary = useMemo(() => {
    const totalIn = cashMovements
      .filter((c) => c.type === 'in')
      .reduce((sum, c) => sum + c.amount, 0);
    const totalOut = cashMovements
      .filter((c) => c.type === 'out')
      .reduce((sum, c) => sum + c.amount, 0);
    return { totalIn, totalOut, net: totalIn - totalOut };
  }, [cashMovements]);

  const sevenDaySeries = useMemo(() => {
    const days: { label: string; key: string; turnover: number; profit: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const label = d.toLocaleDateString('id-ID', { weekday: 'short' });
      days.push({ label, key, turnover: 0, profit: 0 });
    }
    for (const tx of transactions) {
      if (tx.status !== 'completed') continue;
      const localDate = new Date(tx.createdAt);
      const txKey = `${localDate.getFullYear()}-${String(localDate.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(localDate.getDate()).padStart(2, '0')}`;
      const slot = days.find((d) => d.key === txKey);
      if (slot) {
        slot.turnover += tx.total;
        slot.profit += tx.grossProfit;
      }
    }
    const maxVal = Math.max(10000, ...days.map((d) => d.turnover));
    return { days, maxVal };
  }, [transactions]);

  const previewTxSample: POSTransaction = useMemo(() => {
    if (transactions.length > 0) {
      return transactions[0];
    }
    return {
      id: 'preview',
      tenant_id: tenantId,
      branch_id: activeBranch.id,
      invoiceNo: `POS-${activeBranch.code}-001`,
      createdAt: new Date().toISOString(),
      cashierName: activeStaff.name,
      customerName: 'Pelanggan Umum',
      customerTier: 'Umum',
      items: [
        {
          key: 'sample-1',
          kind: 'product',
          refId: '1',
          name: 'Contoh Item Struk',
          sku: 'SKU-001',
          price: 10000,
          hpp: 5000,
          qty: 1
        }
      ],
      subtotal: 10000,
      tierDiscount: 0,
      promoDiscount: 0,
      pointsRedeemed: 0,
      pointsDiscount: 0,
      pointsEarned: 1,
      total: 10000,
      totalHpp: 5000,
      grossProfit: 5000,
      paymentMethod: 'Tunai',
      cashPaid: 10000,
      changeAmount: 0,
      status: 'completed',
      syncedToServer: false
    };
  }, [transactions, tenantId, activeBranch.id, activeBranch.code, activeStaff.name]);

  const expectedShiftCash = activeShift
    ? activeShift.openingCash + activeShift.cashSalesTotal - activeShift.cashRefundTotal
    : 0;
  const shiftDiff =
    actualCashInput !== '' ? (Number(actualCashInput) || 0) - expectedShiftCash : 0;

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageForPOS(file, 200, 0.7);
      setDraftSettings((prev) => ({ ...prev, logoDataUrl: compressed }));
    } catch {
      setNotice('Gagal mengompres logo toko.');
    }
  };

  const currentQris: POSQrisConfig = {
    enabled: draftSettings.qrisConfig?.enabled ?? true,
    merchantName: draftSettings.qrisConfig?.merchantName ?? '',
    providerName: draftSettings.qrisConfig?.providerName ?? '',
    nmid: draftSettings.qrisConfig?.nmid ?? '',
    imageDataUrl: draftSettings.qrisConfig?.imageDataUrl,
    instructionNote:
      draftSettings.qrisConfig?.instructionNote ??
      'Scan QRIS, masukkan nominal tagihan, lalu tunjukkan bukti bayar ke kasir.',
    showOnCheckout: draftSettings.qrisConfig?.showOnCheckout ?? true,
    autoOpenModalOnSelect: draftSettings.qrisConfig?.autoOpenModalOnSelect ?? false
  };

  const updateQrisDraft = (patch: Partial<POSQrisConfig>) => {
    setDraftSettings((prev) => ({
      ...prev,
      qrisConfig: {
        enabled: prev.qrisConfig?.enabled ?? true,
        merchantName: prev.qrisConfig?.merchantName ?? '',
        providerName: prev.qrisConfig?.providerName ?? '',
        nmid: prev.qrisConfig?.nmid ?? '',
        imageDataUrl: prev.qrisConfig?.imageDataUrl,
        instructionNote:
          prev.qrisConfig?.instructionNote ??
          'Scan QRIS, masukkan nominal tagihan, lalu tunjukkan bukti bayar ke kasir.',
        showOnCheckout: prev.qrisConfig?.showOnCheckout ?? true,
        autoOpenModalOnSelect: prev.qrisConfig?.autoOpenModalOnSelect ?? false,
        ...patch
      }
    }));
  };

  const handleQrisImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageForPOS(file, 640, 0.88);
      updateQrisDraft({ imageDataUrl: compressed, enabled: true });
      setNotice('Gambar QRIS berhasil dimuat. Klik "Simpan Pengaturan QRIS" untuk menerapkan.');
    } catch {
      setNotice('Gagal memproses gambar QRIS. Pastikan file berupa JPG, PNG, atau WebP.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportJson = async () => {
    const snapshot = await onExportDatabase();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    downloadBlobSafely(
      blob,
      `Backup_Kasir_Minsora_${activeBranch.code}_${new Date().toISOString().slice(0, 10)}.json`
    );
    setNotice('Backup Database POS (.json) berhasil diunduh.');
  };

  const handleRestoreJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt) as POSDatabaseSnapshot;
      await onRestoreDatabase(parsed);
      setNotice('Database lokal POS berhasil dipulihkan dari file backup.');
    } catch (err: any) {
      setNotice(err?.message || 'File backup JSON tidak valid.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4 pb-20 lg:pb-6">
      {/* Sub-Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-2xl border border-slate-200 dark:border-slate-700">
        <button
          type="button"
          onClick={() => setSubTab('reports')}
          className={`min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
            subTab === 'reports'
              ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <BarChart3 className="w-4 h-4 shrink-0" />
          <span>Laporan &amp; Retur</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('shifts')}
          className={`min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
            subTab === 'shifts'
              ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Clock className="w-4 h-4 shrink-0" />
          <span>Kas &amp; Shift</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('plugins')}
          className={`min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
            subTab === 'plugins'
              ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Coins className="w-4 h-4 shrink-0 text-amber-500" />
          <span>Plugin &amp; Coin</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('settings')}
          className={`min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
            subTab === 'settings'
              ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>Struk &amp; Sync</span>
        </button>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="cursor-pointer p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SUBTAB 1: LAPORAN, GRAFIK SVG & RETUR */}
      {subTab === 'reports' && (
        <div className="space-y-4">
          {!canViewHPP && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                Proteksi RBAC ({activeStaff.role}): Data HPP, laba kotor, penghapusan, dan retur transaksi disembunyikan.
              </span>
            </div>
          )}

          {failedOutboxCount > 0 && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-black text-rose-800 dark:text-rose-200">
                    {failedOutboxCount} Transaksi Outbox Gagal Terkirim ke Firestore
                  </h4>
                  <p className="text-[11px] text-rose-700/80 dark:text-rose-300">
                    Data tetap aman di IndexedDB perangkat. Periksa koneksi atau pesan galat lalu kirim ulang.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={retryAllFailedOutbox}
                  className="min-h-[38px] px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  Coba Kirim Ulang Semua
                </button>
              </div>
              <div className="space-y-1.5">
                {failedOutboxItems.map((item) => (
                  <div
                    key={item.pos_tx_id}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-rose-200/80 dark:border-rose-900 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-900 dark:text-white truncate">
                        {item.payload?.no_struk || item.pos_tx_id} ({item.event_type}) • Retry #{item.retry_count}
                      </p>
                      <p className="text-[11px] text-rose-600 dark:text-rose-400 break-words">
                        {item.last_error || 'Gagal menghubungi Firestore.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={() => retryOutboxItem(item.pos_tx_id)}
                      className="min-h-[36px] px-3 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      Coba Kirim Ulang
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'today', label: 'Hari Ini' },
                  { id: '7d', label: '7 Hari' },
                  { id: '30d', label: '30 Hari' },
                  { id: 'all', label: 'Semua' }
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriod(p.id)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    period === p.id
                      ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {onClearTodayTransactions && canDeleteTx && (
              <button
                type="button"
                disabled={todayTransactionsCount === 0}
                onClick={() => setConfirmClearTodayOpen(true)}
                className="min-h-[40px] px-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>Kosongkan Transaksi Hari Ini ({todayTransactionsCount})</span>
              </button>
            )}
          </div>

          {/* KPI Cards (HPP/Profit hidden for Kasir & Gudang) */}
          <div className={`grid grid-cols-2 ${canViewHPP && canViewProfit ? 'lg:grid-cols-4' : 'lg:grid-cols-2'} gap-3`}>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5">
              <span className="text-[11px] font-bold text-slate-500">Omzet Bersih ({activeBranch.code})</span>
              <p className="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                {rupiah(reportStats.netTurnover)}
              </p>
              <span className="text-[10px] text-slate-400">
                {reportStats.count} transaksi • {reportStats.returnedCount} retur
              </span>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5">
              <span className="text-[11px] font-bold text-slate-500">Total Transaksi Selesai</span>
              <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {reportStats.count} Nota
              </p>
              <span className="text-[10px] text-slate-400">Cabang {activeBranch.name}</span>
            </div>
            {canViewHPP && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5">
                <span className="text-[11px] font-bold text-slate-500">Total HPP</span>
                <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                  {rupiah(reportStats.totalHpp)}
                </p>
                <span className="text-[10px] text-slate-400">Modal pokok terjual</span>
              </div>
            )}
            {canViewProfit && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5">
                <span className="text-[11px] font-bold text-slate-500">Laba Kotor ({reportStats.marginPct}%)</span>
                <p className="text-lg sm:text-xl font-black text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
                  {rupiah(reportStats.grossProfit)}
                </p>
                <span className="text-[10px] text-slate-400">Omzet dikurangi HPP</span>
              </div>
            )}
          </div>

          {/* Lightweight 7-Day SVG Chart */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                Grafik Penjualan 7 Hari Terakhir
              </h4>
              <div className="flex items-center gap-3 text-[10px] font-bold">
                <span className="flex items-center gap-1 text-emerald-600">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Omzet
                </span>
                {canViewProfit && (
                  <span className="flex items-center gap-1 text-sky-600">
                    <span className="w-2.5 h-2.5 rounded-sm bg-sky-500 inline-block" /> Laba
                  </span>
                )}
              </div>
            </div>

            <svg
              viewBox="0 0 350 130"
              className="w-full h-40 overflow-visible select-none"
              role="img"
              aria-label="Grafik omzet 7 hari terakhir"
            >
              {sevenDaySeries.days.map((d, idx) => {
                const xBase = idx * 50 + 10;
                const turnoverH = Math.max(
                  2,
                  Math.round((d.turnover / sevenDaySeries.maxVal) * 90)
                );
                const profitH = Math.max(
                  2,
                  Math.round((Math.max(0, d.profit) / sevenDaySeries.maxVal) * 90)
                );
                return (
                  <g key={d.key}>
                    <rect
                      x={xBase}
                      y={100 - turnoverH}
                      width={canViewProfit ? 14 : 28}
                      height={turnoverH}
                      rx={3}
                      fill="#10b981"
                    />
                    {canViewProfit && (
                      <rect
                        x={xBase + 16}
                        y={100 - profitH}
                        width={14}
                        height={profitH}
                        rx={3}
                        fill="#0ea5e9"
                      />
                    )}
                    <text
                      x={xBase + 15}
                      y={118}
                      textAnchor="middle"
                      fontSize="10"
                      className="fill-slate-500 dark:fill-slate-400 font-semibold"
                    >
                      {d.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Transaction History + Return/Delete (RBAC Guarded) */}
          <div className="space-y-2.5">
            <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <History className="w-4 h-4 text-emerald-600" />
              <span>Riwayat Transaksi ({filteredTx.length})</span>
            </h4>

            {filteredTx.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-400">
                Belum ada transaksi POS pada periode ini.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredTx.map((tx) => (
                  <div
                    key={tx.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono font-black text-slate-900 dark:text-white">
                            {tx.invoiceNo}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              tx.status === 'returned'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {tx.status === 'returned' ? 'Diretur' : 'Selesai'}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              tx.syncedToServer
                                ? 'bg-sky-100 text-sky-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {tx.syncedToServer ? 'Cloud Synced' : 'Antrean Lokal'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {new Date(tx.createdAt).toLocaleString('id-ID')} • {tx.customerName} (
                          {tx.paymentMethod}) • Kasir: {tx.cashierName}
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                          {rupiah(tx.total)}
                        </p>
                        {canViewProfit && (
                          <p className="text-[10px] text-slate-400">
                            Laba: {rupiah(tx.grossProfit)}
                          </p>
                        )}
                      </div>
                    </div>

                    {tx.status === 'returned' && tx.returnReason && (
                      <p className="text-[11px] text-rose-600 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1.5 rounded-lg">
                        Alasan Retur: {tx.returnReason}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedTx(tx)}
                        className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" /> Struk &amp; WA
                      </button>
                      {canReturnTx && tx.status === 'completed' && (
                        <button
                          type="button"
                          onClick={() => {
                            setReturnTarget(tx);
                            setReturnReason('Barang dikembalikan pelanggan');
                          }}
                          className="min-h-[40px] px-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Retur
                        </button>
                      )}
                      {canDeleteTx && (
                        <button
                          type="button"
                          onClick={() => setDeleteTxTarget(tx)}
                          className="min-h-[40px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Hapus
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 2: KAS CABANG & MANAJEMEN SHIFT */}
      {subTab === 'shifts' && (
        <div className="space-y-4">
          {/* Kas Cabang Ledger (RBAC: Owner & Manager) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  Kas Cabang — {activeBranch.name}
                </h4>
                <p className="text-[11px] text-slate-500">
                  Masuk: <b className="text-emerald-600">{rupiah(cashSummary.totalIn)}</b> • Keluar:{' '}
                  <b className="text-rose-600">{rupiah(cashSummary.totalOut)}</b> • Saldo:{' '}
                  <b className="text-slate-900 dark:text-white">{rupiah(cashSummary.net)}</b>
                </p>
              </div>
            </div>

            {canManageCash ? (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <select
                  value={cashType}
                  onChange={(e) => setCashType(e.target.value as 'in' | 'out')}
                  className="sm:col-span-2 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs font-bold"
                >
                  <option value="out">Kas Keluar</option>
                  <option value="in">Kas Masuk</option>
                </select>
                <input
                  type="text"
                  value={cashCategory}
                  onChange={(e) => setCashCategory(e.target.value)}
                  placeholder="Kategori (contoh: Listrik / Modal)"
                  className="sm:col-span-3 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs"
                />
                <input
                  type="number"
                  inputMode="numeric"
                  value={cashAmount}
                  onChange={(e) => setCashAmount(e.target.value)}
                  placeholder="Nominal (Rp)"
                  className="sm:col-span-3 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs tabular-nums"
                />
                <input
                  type="text"
                  value={cashNotes}
                  onChange={(e) => setCashNotes(e.target.value)}
                  placeholder="Catatan"
                  className="sm:col-span-2 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const amt = Number(cashAmount) || 0;
                    if (amt <= 0) return;
                    await addCashMovement({
                      type: cashType,
                      category: cashCategory,
                      amount: amt,
                      notes: cashNotes
                    });
                    setCashAmount('');
                    setCashNotes('');
                    setNotice('Mutasi kas cabang berhasil dicatat.');
                  }}
                  className="sm:col-span-2 min-h-[42px] rounded-xl bg-[#059669] text-white text-xs font-extrabold cursor-pointer"
                >
                  Catat Kas
                </button>
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>Hanya Owner / Manager yang dapat mencatat kas masuk/keluar manual.</span>
              </div>
            )}

            {cashMovements.length > 0 && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pt-1">
                {cashMovements.slice(0, 15).map((cm) => (
                  <div
                    key={cm.id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {cm.type === 'in' ? (
                        <ArrowDownLeft className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="font-bold truncate">
                          {cm.category} {cm.notes ? `— ${cm.notes}` : ''}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {cm.staffName} • {new Date(cm.createdAt).toLocaleString('id-ID')}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-black tabular-nums shrink-0 ${
                        cm.type === 'in' ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {cm.type === 'in' ? '+' : '-'}
                      {rupiah(cm.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {activeShift ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-200 dark:border-emerald-800 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                    Shift Sedang Berjalan
                  </span>
                  <h4 className="text-base font-black text-slate-900 dark:text-white mt-1">
                    Kasir: {activeShift.cashierName}
                  </h4>
                  <p className="text-xs text-slate-500">
                    Dibuka: {new Date(activeShift.openedAt).toLocaleString('id-ID')}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <span className="text-[10px] text-slate-400 block">Modal Awal</span>
                  <b className="text-slate-900 dark:text-white">{rupiah(activeShift.openingCash)}</b>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <span className="text-[10px] text-slate-400 block">Penjualan Tunai</span>
                  <b className="text-emerald-600">{rupiah(activeShift.cashSalesTotal)}</b>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <span className="text-[10px] text-slate-400 block">Non-Tunai (QRIS/TF)</span>
                  <b className="text-sky-600">{rupiah(activeShift.nonCashSalesTotal)}</b>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40">
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-300 block">
                    Kas Laci (Sistem)
                  </span>
                  <b className="text-emerald-800 dark:text-emerald-200">
                    {rupiah(expectedShiftCash)}
                  </b>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Uang Fisik Aktual di Laci (Rp) *
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={actualCashInput}
                    onChange={(e) => setActualCashInput(e.target.value)}
                    placeholder={String(expectedShiftCash)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm font-bold tabular-nums outline-none"
                  />
                  {actualCashInput !== '' && (
                    <p
                      className={`text-xs font-bold mt-1 tabular-nums ${
                        shiftDiff === 0
                          ? 'text-emerald-600'
                          : shiftDiff > 0
                          ? 'text-sky-600'
                          : 'text-rose-600'
                      }`}
                    >
                      Selisih: {shiftDiff >= 0 ? '+' : ''}
                      {rupiah(shiftDiff)}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Catatan Tutup Shift</label>
                  <input
                    type="text"
                    value={shiftNotes}
                    onChange={(e) => setShiftNotes(e.target.value)}
                    placeholder="Opsional"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  const actual =
                    actualCashInput !== '' ? Number(actualCashInput) || 0 : expectedShiftCash;
                  await onCloseShift(actual, shiftNotes);
                  setActualCashInput('');
                  setShiftNotes('');
                  setNotice('Shift kasir berhasil ditutup dan direkap.');
                }}
                className="w-full sm:w-auto min-h-[46px] px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Tutup Shift Kasir
              </button>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-emerald-600" />
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  Buka Shift Baru
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Nama Kasir</label>
                  <input
                    type="text"
                    value={openCashier}
                    onChange={(e) => setOpenCashier(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Modal Awal Laci (Rp)</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={openModal}
                    onChange={(e) => setOpenModal(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none tabular-nums"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await onOpenShift(openCashier.trim() || activeStaff.name, Number(openModal) || 0);
                  setNotice('Shift kasir baru berhasil dibuka.');
                }}
                className="min-h-[46px] px-5 rounded-xl bg-[#059669] text-white text-xs font-extrabold cursor-pointer"
              >
                Buka Shift Sekarang
              </button>
            </div>
          )}

          {/* Shift History */}
          <div className="space-y-2">
            <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
              Riwayat Shift ({shifts.length})
            </h4>
            {shifts.map((s) => (
              <div
                key={s.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums"
              >
                <div>
                  <p className="font-black text-slate-900 dark:text-white">
                    {s.cashierName}{' '}
                    <span
                      className={`ml-1 text-[10px] px-2 py-0.5 rounded-full ${
                        s.status === 'open'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {s.status === 'open' ? 'Aktif' : 'Tutup'}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Buka: {new Date(s.openedAt).toLocaleString('id-ID')}
                    {s.closedAt ? ` • Tutup: ${new Date(s.closedAt).toLocaleString('id-ID')}` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-800 dark:text-slate-200">
                    Tunai: {rupiah(s.cashSalesTotal)} • Non-Tunai: {rupiah(s.nonCashSalesTotal)}
                  </p>
                  {s.status === 'closed' && (
                    <p className="text-[11px] text-slate-500">
                      Aktual: {rupiah(s.closingActualCash || 0)} (Selisih: {rupiah(s.difference || 0)})
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 3: BUSINESS ACCOUNT PLUGINS & REFERRAL COINS */}
      {subTab === 'plugins' && <POSPluginsReferralTab />}

      {/* SUBTAB 4: STRUK THERMAL, SYNC QUEUE & BACKUP/RESTORE */}
      {subTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 space-y-4">
            {!canManageSettings && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  Proteksi RBAC ({activeStaff.role}): Pengaturan toko, struk, dan restore database dikunci.
                </span>
              </div>
            )}

            {/* Receipt & Loyalty Form */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                Pengaturan Struk Thermal &amp; Loyalty ({activeBranch.name})
              </h4>

              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-xl bg-white dark:bg-slate-800 flex items-center justify-center overflow-hidden border border-slate-200 dark:border-slate-700 p-1 shrink-0">
                  {draftSettings.logoDataUrl ? (
                    <img
                      src={draftSettings.logoDataUrl}
                      alt="Logo Toko"
                      className="max-w-full max-h-full w-auto h-auto object-contain block"
                    />
                  ) : (
                    <ImagePlus className="w-5 h-5 text-slate-400" />
                  )}
                </div>
                <label className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah Logo Struk (200×200px)</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={!canManageSettings}
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Nama Toko di Struk</label>
                  <input
                    type="text"
                    disabled={!canManageSettings}
                    value={draftSettings.storeName}
                    onChange={(e) =>
                      setDraftSettings((p) => ({ ...p, storeName: e.target.value }))
                    }
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs outline-none disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Telepon Toko</label>
                  <input
                    type="text"
                    disabled={!canManageSettings}
                    value={draftSettings.storePhone}
                    onChange={(e) =>
                      setDraftSettings((p) => ({ ...p, storePhone: e.target.value }))
                    }
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Alamat Toko</label>
                <input
                  type="text"
                  disabled={!canManageSettings}
                  value={draftSettings.storeAddress}
                  onChange={(e) =>
                    setDraftSettings((p) => ({ ...p, storeAddress: e.target.value }))
                  }
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs outline-none disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Lebar Kertas Thermal</label>
                  <select
                    disabled={!canManageSettings}
                    value={draftSettings.paperWidth}
                    onChange={(e) =>
                      setDraftSettings((p) => ({
                        ...p,
                        paperWidth: e.target.value as POSPaperWidth
                      }))
                    }
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs disabled:opacity-60"
                  >
                    <option value="58mm">58mm (Standar Mini Thermal)</option>
                    <option value="80mm">80mm (Thermal Lebar)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Header Tambahan</label>
                  <input
                    type="text"
                    disabled={!canManageSettings}
                    value={draftSettings.receiptHeader}
                    onChange={(e) =>
                      setDraftSettings((p) => ({ ...p, receiptHeader: e.target.value }))
                    }
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Footer Struk</label>
                <textarea
                  rows={2}
                  disabled={!canManageSettings}
                  value={draftSettings.receiptFooter}
                  onChange={(e) =>
                    setDraftSettings((p) => ({ ...p, receiptFooter: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-base sm:text-xs outline-none disabled:opacity-60"
                />
              </div>

              {/* Multi-Printer Plugin Routing */}
              {multiPrinterEnabled && (
                <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-2">
                  <span className="text-xs font-black text-sky-900 dark:text-sky-200 block">
                    Plugin Multi-Printer Routing
                  </span>
                  <div className="grid grid-cols-3 gap-2 text-xs font-bold">
                    {(
                      [
                        { key: 'cashierEnabled', label: 'Printer Kasir' },
                        { key: 'kitchenEnabled', label: 'Printer Dapur' },
                        { key: 'warehouseEnabled', label: 'Printer Gudang' }
                      ] as const
                    ).map((r) => (
                      <label key={r.key} className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!canManageSettings}
                          checked={Boolean(draftSettings.printerRoutes?.[r.key])}
                          onChange={(e) =>
                            setDraftSettings((p) => ({
                              ...p,
                              printerRoutes: {
                                cashierEnabled: p.printerRoutes?.cashierEnabled ?? true,
                                kitchenEnabled: p.printerRoutes?.kitchenEnabled ?? false,
                                warehouseEnabled: p.printerRoutes?.warehouseEnabled ?? false,
                                [r.key]: e.target.checked
                              }
                            }))
                          }
                          className="w-4 h-4 accent-emerald-600"
                        />
                        <span>{r.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-[10px] font-bold mb-1">1 Poin / Belanja (Rp)</label>
                  <input
                    type="number"
                    disabled={!canManageSettings}
                    value={draftSettings.pointsEarnPerSpend}
                    onChange={(e) =>
                      setDraftSettings((p) => ({
                        ...p,
                        pointsEarnPerSpend: Number(e.target.value) || 0
                      }))
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold mb-1">Nilai 1 Poin (Rp)</label>
                  <input
                    type="number"
                    disabled={!canManageSettings}
                    value={draftSettings.pointRedeemValue}
                    onChange={(e) =>
                      setDraftSettings((p) => ({
                        ...p,
                        pointRedeemValue: Number(e.target.value) || 0
                      }))
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold mb-1">Diskon VIP (%)</label>
                  <input
                    type="number"
                    disabled={!canManageSettings}
                    value={draftSettings.vipDiscountPct}
                    onChange={(e) =>
                      setDraftSettings((p) => ({
                        ...p,
                        vipDiscountPct: Number(e.target.value) || 0
                      }))
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold mb-1">Diskon Reseller (%)</label>
                  <input
                    type="number"
                    disabled={!canManageSettings}
                    value={draftSettings.resellerDiscountPct}
                    onChange={(e) =>
                      setDraftSettings((p) => ({
                        ...p,
                        resellerDiscountPct: Number(e.target.value) || 0
                      }))
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs tabular-nums"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canManageSettings}
                  checked={Boolean(draftSettings.syncCentralStock)}
                  onChange={(e) =>
                    setDraftSettings((p) => ({ ...p, syncCentralStock: e.target.checked }))
                  }
                  className="mt-0.5 w-4 h-4 accent-emerald-600 shrink-0"
                />
                <div className="text-xs space-y-0.5">
                  <span className="font-extrabold text-slate-900 dark:text-white block">
                    Sinkronkan Stok Pusat ERP (koleksi products)
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    Aktifkan jika penjualan/retur POS perlu memotong atau memulihkan stok produk master MinSora ERP secara otomatis via Outbox Queue.
                  </span>
                </div>
              </label>

              {canManageSettings && (
                <button
                  type="button"
                  onClick={async () => {
                    await onSaveSettings({
                      ...draftSettings,
                      updatedAt: new Date().toISOString()
                    });
                    setNotice('Pengaturan struk, stok pusat & loyalty berhasil disimpan.');
                  }}
                  className="min-h-[46px] px-5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" /> Simpan Pengaturan Struk
                </button>
              )}
            </div>

            {/* Custom QRIS Settings */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">
                      Kustomisasi Pembayaran QRIS ({activeBranch.name})
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Unggah QRIS statis milik toko sendiri tanpa perlu payment gateway.
                    </p>
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canManageSettings}
                    checked={currentQris.enabled}
                    onChange={(e) => updateQrisDraft({ enabled: e.target.checked })}
                    className="w-4 h-4 accent-emerald-600"
                  />
                  <span>Aktifkan Tampilan QRIS</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                <div className="sm:col-span-5 space-y-2">
                  <div className="w-full max-w-[220px] h-[220px] mx-auto rounded-2xl bg-white border border-slate-200 flex items-center justify-center overflow-hidden p-2">
                    {currentQris.imageDataUrl ? (
                      <img
                        src={currentQris.imageDataUrl}
                        alt={currentQris.merchantName || 'QRIS Toko'}
                        referrerPolicy="no-referrer"
                        className="max-w-full max-h-full w-auto h-auto object-contain block"
                      />
                    ) : (
                      <div className="text-center space-y-1.5 px-3">
                        <QrCode className="w-10 h-10 text-slate-300 mx-auto" />
                        <p className="text-[11px] font-semibold text-slate-400">
                          Belum ada gambar QRIS
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap justify-center gap-2">
                    <label
                      className={`min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 ${
                        canManageSettings ? 'cursor-pointer hover:bg-slate-200/70' : 'opacity-60'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{currentQris.imageDataUrl ? 'Ganti Gambar QRIS' : 'Unggah Gambar QRIS'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={!canManageSettings}
                        onChange={handleQrisImageUpload}
                        className="hidden"
                      />
                    </label>
                    {currentQris.imageDataUrl && canManageSettings && (
                      <button
                        type="button"
                        onClick={() => updateQrisDraft({ imageDataUrl: undefined })}
                        className="min-h-[40px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="sm:col-span-7 space-y-2.5">
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Nama Merchant QRIS
                    </label>
                    <input
                      type="text"
                      disabled={!canManageSettings}
                      value={currentQris.merchantName}
                      onChange={(e) => updateQrisDraft({ merchantName: e.target.value })}
                      placeholder={draftSettings.storeName || 'Contoh: Warung Minsora'}
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs outline-none focus:border-emerald-500 disabled:opacity-60"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold mb-1">
                        Bank / Penyedia QRIS
                      </label>
                      <input
                        type="text"
                        disabled={!canManageSettings}
                        value={currentQris.providerName || ''}
                        onChange={(e) => updateQrisDraft({ providerName: e.target.value })}
                        placeholder="BCA / BRI / GoPay / Dana"
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs outline-none focus:border-emerald-500 disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">
                        NMID / ID Merchant (Opsional)
                      </label>
                      <input
                        type="text"
                        disabled={!canManageSettings}
                        value={currentQris.nmid || ''}
                        onChange={(e) => updateQrisDraft({ nmid: e.target.value })}
                        placeholder="ID1020304050607"
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs font-mono outline-none focus:border-emerald-500 disabled:opacity-60"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Catatan Instruksi untuk Pembeli
                    </label>
                    <input
                      type="text"
                      disabled={!canManageSettings}
                      value={currentQris.instructionNote || ''}
                      onChange={(e) => updateQrisDraft({ instructionNote: e.target.value })}
                      placeholder="Scan QRIS, masukkan nominal tagihan, lalu tunjukkan bukti bayar ke kasir."
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs outline-none focus:border-emerald-500 disabled:opacity-60"
                    />
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!canManageSettings}
                        checked={currentQris.showOnCheckout}
                        onChange={(e) => updateQrisDraft({ showOnCheckout: e.target.checked })}
                        className="w-4 h-4 accent-emerald-600"
                      />
                      <span>Tampilkan kartu QRIS di layar kasir saat metode QRIS dipilih</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!canManageSettings}
                        checked={Boolean(currentQris.autoOpenModalOnSelect)}
                        onChange={(e) =>
                          updateQrisDraft({ autoOpenModalOnSelect: e.target.checked })
                        }
                        className="w-4 h-4 accent-emerald-600"
                      />
                      <span>Otomatis buka popup QRIS layar penuh saat kasir klik QRIS</span>
                    </label>
                  </div>
                </div>
              </div>

              {canManageSettings && (
                <button
                  type="button"
                  onClick={async () => {
                    await onSaveSettings({
                      ...draftSettings,
                      updatedAt: new Date().toISOString()
                    });
                    setNotice('Pengaturan pembayaran QRIS kustom berhasil disimpan.');
                  }}
                  className="min-h-[46px] px-5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" /> Simpan Pengaturan QRIS
                </button>
              )}
            </div>

            {/* Web Bluetooth Printer Setup */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Bluetooth className="w-5 h-5 text-sky-500" />
                <div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white">
                    Printer Thermal Bluetooth (ESC/POS)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {btDeviceName
                      ? `Terhubung: ${btDeviceName}`
                      : isWebBluetoothSupported()
                      ? 'Siap dipasangkan langsung dari Chrome Android / Desktop'
                      : 'Browser ini gunakan tombol Cetak Struk standar'}
                  </p>
                </div>
              </div>

              {btMsg && (
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 p-2.5 rounded-xl">
                  {btMsg}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setBtMsg('');
                    try {
                      const name = await connectBluetoothPrinter();
                      setBtDeviceName(name);
                      setBtMsg(`Berhasil terhubung ke ${name}`);
                    } catch (err: any) {
                      setBtMsg(err?.message || 'Gagal menghubungkan printer Bluetooth.');
                    }
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold cursor-pointer"
                >
                  Hubungkan Printer Bluetooth
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setBtMsg('');
                    try {
                      const name = await testPrintBluetooth(draftSettings);
                      setBtDeviceName(name);
                      setBtMsg(`Tes cetak terkirim ke ${name}`);
                    } catch (err: any) {
                      setBtMsg(err?.message || 'Tes cetak gagal.');
                    }
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer"
                >
                  Tes Cetak Struk
                </button>
                {btDeviceName && (
                  <button
                    type="button"
                    onClick={() => {
                      disconnectBluetoothPrinter();
                      setBtDeviceName(null);
                      setBtMsg('Koneksi printer Bluetooth diputus.');
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold cursor-pointer"
                  >
                    Putuskan
                  </button>
                )}
              </div>
            </div>

            {/* Sync Outbox & Cloud Adapter Readiness */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <RefreshCw className={`w-5 h-5 text-emerald-600 ${isSyncing ? 'animate-spin' : ''}`} />
                  <div>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">
                      Outbox Queue &amp; Cloud Sync ({pendingSyncCount} Tertunda)
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Storage: {storageMode === 'indexeddb' ? 'IndexedDB (Dexie.js)' : 'Memory Fallback'} •{' '}
                      Pending: {pendingOutboxCount} • Gagal: {failedOutboxCount} • Tersinkron:{' '}
                      {outboxItems.filter((i) => i.sync_status === 'synced').length}
                    </p>
                  </div>
                </div>
                <select
                  value={cloudBackend}
                  onChange={(e) => setCloudBackend(e.target.value as CloudBackendKind)}
                  className="min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs font-bold"
                >
                  <option value="firebase_firestore">Firebase Firestore</option>
                  <option value="supabase_ready">Supabase Adapter</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={syncNow}
                  className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CloudUpload className="w-4 h-4 text-emerald-400" />
                  <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronisasi Sekarang'}</span>
                </button>
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={syncAndBackupJSON}
                  className="min-h-[44px] px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Sinkronisasi Cloud &amp; Backup JSON</span>
                </button>
              </div>

              {failedOutboxItems.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-rose-700 dark:text-rose-300">
                      Item Outbox Gagal ({failedOutboxItems.length})
                    </span>
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={retryAllFailedOutbox}
                      className="text-[11px] font-extrabold text-rose-600 hover:underline cursor-pointer"
                    >
                      Coba Kirim Ulang Semua
                    </button>
                  </div>
                  {failedOutboxItems.map((item) => (
                    <div
                      key={item.pos_tx_id}
                      className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-slate-900 dark:text-white block truncate">
                          {item.payload?.no_struk || item.pos_tx_id} ({item.event_type}) • Retry #{item.retry_count}
                        </span>
                        <span className="text-[10px] text-rose-700 dark:text-rose-300 break-words block">
                          {item.last_error || 'Gagal menghubungi Firestore.'}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={() => retryOutboxItem(item.pos_tx_id)}
                        className="min-h-[34px] px-3 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        Coba Kirim Ulang
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {outboxItems.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pt-1">
                  {outboxItems
                    .slice()
                    .reverse()
                    .slice(0, 10)
                    .map((ob) => (
                      <div
                        key={ob.pos_tx_id}
                        className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-slate-800 dark:text-slate-100 block truncate">
                            {ob.payload?.no_struk || ob.pos_tx_id} ({ob.event_type})
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(ob.created_at).toLocaleString('id-ID')}
                            {ob.origin_pos_tx_id ? ` • Asal: ${ob.origin_pos_tx_id.slice(0, 8)}` : ''}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            ob.sync_status === 'synced'
                              ? 'bg-emerald-100 text-emerald-700'
                              : ob.sync_status === 'failed'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {ob.sync_status === 'synced'
                            ? 'Synced'
                            : ob.sync_status === 'failed'
                            ? 'Failed'
                            : 'Pending'}
                        </span>
                      </div>
                    ))}
                </div>
              )}

              {syncQueue.length > 0 && (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pt-1 border-t border-slate-100 dark:border-slate-800">
                  {syncQueue.slice(0, 8).map((q) => (
                    <div
                      key={q.id}
                      className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-slate-800 dark:text-slate-100 block truncate">
                          {q.summary}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {q.entityType} • {q.action} • {new Date(q.createdAt).toLocaleTimeString('id-ID')}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          q.status === 'synced'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {q.status === 'synced' ? 'Tersinkron' : 'Menunggu'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-[10px] text-slate-400 leading-relaxed pt-1">
                Composite Index Firestore (<code>sales</code>): <code>tenant_id ASC, tanggal_transaksi DESC</code> &amp;{' '}
                <code>userId ASC, tanggal_transaksi DESC</code>.
              </p>
            </div>

            {/* Backup & Restore IndexedDB JSON */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5 text-emerald-600" />
                <div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white">
                    Backup &amp; Restore Database Lokal
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Cadangkan seluruh cabang, produk, staf, pelanggan, shift, dan transaksi ke file .json
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="min-h-[44px] px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Backup Database (.json)
                </button>
                {canManageSettings && (
                  <button
                    type="button"
                    onClick={() => restoreInputRef.current?.click()}
                    className="min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" /> Restore Database
                  </button>
                )}
                {onClearTodayTransactions && canDeleteTx && (
                  <button
                    type="button"
                    disabled={todayTransactionsCount === 0}
                    onClick={() => setConfirmClearTodayOpen(true)}
                    className="min-h-[44px] px-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-4 h-4" /> Kosongkan Transaksi Hari Ini ({todayTransactionsCount})
                  </button>
                )}
                {onClearAllData && canDeleteTx && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearOpen(true)}
                    className="min-h-[44px] px-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" /> Kosongkan Data Cabang Ini
                  </button>
                )}
                <input
                  ref={restoreInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleRestoreJson}
                  className="hidden"
                />
              </div>
            </div>
          </div>

          {/* Right Live Receipt Preview */}
          <div className="lg:col-span-5 bg-slate-100/80 dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 text-center">
              Live Preview Struk ({draftSettings.paperWidth})
            </h4>
            <POSThermalReceipt tx={previewTxSample} settings={draftSettings} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => onPrintReceipt(previewTxSample, draftSettings)}
                className="min-h-[44px] rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Struk ({draftSettings.paperWidth})</span>
              </button>
              <button
                type="button"
                onClick={() => exportThermalReceiptPDF(previewTxSample, draftSettings)}
                className="min-h-[44px] rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>Simpan PDF ({draftSettings.paperWidth})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transaction Detail / Reprint / WhatsApp Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md max-h-[92vh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Detail Struk {selectedTx.invoiceNo}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-3">
              <POSThermalReceipt tx={selectedTx} settings={settings} compact />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await printReceiptViaBluetooth(selectedTx, settings);
                    } catch (e: any) {
                      setNotice(e?.message || 'Gagal cetak Bluetooth.');
                    }
                  }}
                  className="min-h-[44px] rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Bluetooth className="w-4 h-4" /> Bluetooth
                </button>
                <button
                  type="button"
                  onClick={() => onPrintReceipt(selectedTx)}
                  className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" /> Cetak ({settings.paperWidth})
                </button>
                <button
                  type="button"
                  onClick={() => exportThermalReceiptPDF(selectedTx, settings)}
                  className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileDown className="w-4 h-4" /> PDF ({settings.paperWidth})
                </button>
                <a
                  href={buildWhatsAppReceiptUrl(selectedTx, settings)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" /> WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Return Transaction Modal */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <h4 className="text-base font-black text-slate-900 dark:text-white">
              Retur Transaksi {returnTarget.invoiceNo}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Mengembalikan stok seluruh produk &amp; komponen paket pada transaksi senilai{' '}
              <b>{rupiah(returnTarget.total)}</b>.
            </p>
            <div>
              <label className="block text-xs font-bold mb-1">Alasan Retur</label>
              <input
                type="text"
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = returnTarget.id;
                  const reason = returnReason.trim() || 'Retur pelanggan';
                  setReturnTarget(null);
                  await onReturnTransaction(id, reason);
                  setNotice(`Transaksi ${returnTarget.invoiceNo} berhasil diretur & stok dipulihkan.`);
                }}
                className="min-h-[44px] rounded-xl bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
              >
                Konfirmasi Retur
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Single Transaction Modal */}
      {deleteTxTarget && canDeleteTx && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <h4 className="text-base font-black text-slate-900 dark:text-white">
              Hapus Transaksi {deleteTxTarget.invoiceNo}?
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Transaksi senilai <b>{rupiah(deleteTxTarget.total)}</b> akan dihapus dari cabang ini.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeleteTxTarget(null)}
                className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = deleteTxTarget.id;
                  setDeleteTxTarget(null);
                  await deleteTransaction(id);
                  setNotice('Transaksi berhasil dihapus.');
                }}
                className="min-h-[44px] rounded-xl bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Clear All POS Data Modal */}
      {confirmClearOpen && onClearAllData && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <h4 className="text-base font-black text-slate-900 dark:text-white">
              Kosongkan Data Cabang {activeBranch.name}?
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Seluruh produk, paket bundling, promo, pelanggan, riwayat transaksi, dan shift kasir pada cabang ini akan dihapus permanen.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmClearOpen(false);
                  await onClearAllData();
                  setNotice(`Data Kasir Minsora cabang ${activeBranch.name} berhasil dikosongkan.`);
                }}
                className="min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Ya, Kosongkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Clear Today's POS Transactions Modal */}
      {confirmClearTodayOpen && onClearTodayTransactions && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <h4 className="text-base font-black text-slate-900 dark:text-white">
              Kosongkan Transaksi Hari Ini?
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Sebanyak <b>{todayTransactionsCount} transaksi POS hari ini</b> di cabang {activeBranch.name} akan dihapus dan hitungan kas shift akan disesuaikan ulang.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearTodayOpen(false)}
                className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmClearTodayOpen(false);
                  const count = await onClearTodayTransactions();
                  setNotice(
                    count > 0
                      ? `${count} transaksi hari ini berhasil dikosongkan.`
                      : 'Tidak ada transaksi hari ini untuk dihapus.'
                  );
                }}
                className="min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Ya, Kosongkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
