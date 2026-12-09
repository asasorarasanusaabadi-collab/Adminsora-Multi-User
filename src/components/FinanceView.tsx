import React, { useState, useMemo } from 'react';
import {
  Sale,
  Purchase,
  ProductionBatch,
  HPPHistoryItem,
  Expense,
  NavPage,
  CompanyProfile,
  CashTransaction,
  CashSettings
} from '../types';
import { rupiah, fmtDate, today } from '../utils/formatters';
import { exportFinancePDF, exportFinanceExcel } from '../utils/exportTemplates';
import {
  TrendingUp,
  Plus,
  FileSpreadsheet,
  Printer,
  Trash2,
  ReceiptText,
  Calendar,
  CalendarDays,
  Filter,
  Coins
} from 'lucide-react';
import { CashFlowView } from './CashFlowView';

interface FinanceViewProps {
  sales: Sale[];
  purchases: Purchase[];
  productions: ProductionBatch[];
  hppHistory: HPPHistoryItem[];
  expenses: Expense[];
  cashTransactions?: CashTransaction[];
  cashSettings?: CashSettings;
  companyProfile?: CompanyProfile;
  onAddExpense: (expense: Omit<Expense, 'id'>) => void;
  onDeleteExpense: (id: number) => void;
  onAddCashTransaction?: (tx: Omit<CashTransaction, 'id'>) => void;
  onUpdateCashTransaction?: (tx: CashTransaction) => void;
  onDeleteCashTransaction?: (id: string | number) => void;
  onUpdateCashSettings?: (settings: CashSettings) => void;
  onNavigate?: (page: NavPage) => void;
}

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export const FinanceView: React.FC<FinanceViewProps> = ({
  sales,
  purchases,
  productions,
  hppHistory,
  expenses,
  cashTransactions = [],
  cashSettings = {
    initialBalanceDate: today(),
    initialBalanceAmount: 0,
    initialBalanceNotes: 'Saldo awal kas operasional'
  },
  companyProfile,
  onAddExpense,
  onDeleteExpense,
  onAddCashTransaction = () => {},
  onUpdateCashTransaction = () => {},
  onDeleteCashTransaction = () => {},
  onUpdateCashSettings = () => {},
  onNavigate
}) => {
  // Submodul: 'cashflow' (Arus Kas) | 'pnl' (Laba Rugi)
  const [activeSubTab, setActiveSubTab] = useState<'pnl' | 'cashflow'>('cashflow');

  // Pilihan Periode: 'all' | 'date' | 'month' | 'year'
  const [periodType, setPeriodType] = useState<'all' | 'date' | 'month' | 'year'>('all');
  const [selectedDate, setSelectedDate] = useState<string>(today());
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

  const [isModalOpen, setIsModalOpen] = useState(false);

  // Modal State
  const [expenseDate, setExpenseDate] = useState(today());
  const [category, setCategory] = useState('Listrik / Gas / Air');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState(0);

  // Available years dynamically extracted
  const availableYears = useMemo(() => {
    const yearSet = new Set<number>();
    yearSet.add(new Date().getFullYear());
    yearSet.add(2025);
    yearSet.add(2026);
    sales.forEach((s) => { if (s.date) yearSet.add(new Date(s.date).getFullYear()); });
    purchases.forEach((p) => { if (p.date) yearSet.add(new Date(p.date).getFullYear()); });
    expenses.forEach((e) => { if (e.date) yearSet.add(new Date(e.date).getFullYear()); });
    return Array.from(yearSet).filter(Boolean).sort((a, b) => b - a);
  }, [sales, purchases, expenses]);

  // Filter Checker by Date, Month, or Year
  const matchesPeriod = (dateStr?: string): boolean => {
    if (!dateStr) return false;
    if (periodType === 'all') return true;
    if (periodType === 'date') {
      return dateStr === selectedDate;
    }
    if (periodType === 'month') {
      const monthPrefix = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
      return dateStr.startsWith(monthPrefix);
    }
    if (periodType === 'year') {
      return dateStr.startsWith(String(selectedYear));
    }
    return true;
  };

  // Filtered Datasets
  const filteredSales = useMemo(() => sales.filter((s) => matchesPeriod(s.date)), [sales, periodType, selectedDate, selectedMonth, selectedYear]);
  const filteredPurchases = useMemo(() => purchases.filter((p) => matchesPeriod(p.date)), [purchases, periodType, selectedDate, selectedMonth, selectedYear]);
  const filteredProductions = useMemo(() => productions.filter((p) => matchesPeriod(p.date)), [productions, periodType, selectedDate, selectedMonth, selectedYear]);
  const filteredExpenses = useMemo(() => expenses.filter((e) => matchesPeriod(e.date)), [expenses, periodType, selectedDate, selectedMonth, selectedYear]);

  // Label Periode Aktif
  const activePeriodLabel = useMemo(() => {
    if (periodType === 'all') return 'Semua Periode (Keseluruhan)';
    if (periodType === 'date') return `Tanggal: ${fmtDate(selectedDate)}`;
    if (periodType === 'month') return `Bulan: ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;
    if (periodType === 'year') return `Tahun: ${selectedYear}`;
    return 'Semua Periode';
  }, [periodType, selectedDate, selectedMonth, selectedYear]);

  // Calculations based on Filtered Data
  const revenue = useMemo(() => {
    return filteredSales.reduce(
      (acc, curr) => acc + (Number(curr.total_penjualan ?? curr.total) || 0),
      0
    );
  }, [filteredSales]);

  // HPP Terpakai: prioritaskan total_hpp yang dibekukan saat checkout (termasuk nilai negatif untuk Retur)
  const cogs = useMemo(() => {
    let sum = 0;
    filteredSales.forEach((s) => {
      if (s.total_hpp !== undefined && s.total_hpp !== null) {
        sum += Number(s.total_hpp) || 0;
        return;
      }
      const matchHpp = hppHistory.find((h) => h.productId === s.productId);
      if (matchHpp) {
        sum += (s.qty || 0) * matchHpp.unit;
      } else {
        sum += (Number(s.total_penjualan ?? s.total) || 0) * 0.58;
      }
    });
    return Math.round(sum);
  }, [filteredSales, hppHistory]);

  const grossProfit = revenue - cogs;
  const grossMargin = revenue > 0 ? (grossProfit / revenue) * 100 : 0;

  const totalExpense = useMemo(() => {
    return filteredExpenses.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  }, [filteredExpenses]);

  const netProfit = grossProfit - totalExpense;
  const netMargin = revenue > 0 ? (netProfit / revenue) * 100 : 0;

  const totalPurchases = useMemo(() => {
    return filteredPurchases.reduce((acc, curr) => acc + (Number(curr.total) || 0), 0);
  }, [filteredPurchases]);

  const totalQtySold = filteredSales.reduce((acc, curr) => acc + (Number(curr.qty) || 0), 0);
  const totalQtyProduced = filteredProductions.reduce((acc, curr) => acc + (Number(curr.qty) || 0), 0);

  const handleOpenModal = () => {
    setExpenseDate(today());
    setCategory('Listrik / Gas / Air');
    setDescription('');
    setAmount(250000);
    setIsModalOpen(true);
  };

  const handleSubmitExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || amount <= 0) return;

    onAddExpense({
      date: expenseDate,
      category,
      description: description.trim(),
      amount: Number(amount) || 0
    });

    setIsModalOpen(false);
  };

  const handleExportExcel = () => {
    exportFinanceExcel({
      periodLabel: activePeriodLabel,
      revenue,
      cogs,
      grossProfit,
      grossMargin,
      totalExpense,
      netProfit,
      netMargin,
      totalPurchases,
      totalQtySold,
      totalQtyProduced,
      salesCount: filteredSales.length,
      purchasesCount: filteredPurchases.length,
      productionsCount: filteredProductions.length,
      expenses: filteredExpenses
    }, companyProfile);
  };

  const handleExportPDF = () => {
    exportFinancePDF({
      periodLabel: activePeriodLabel,
      revenue,
      cogs,
      grossProfit,
      grossMargin,
      totalExpense,
      netProfit,
      netMargin,
      totalPurchases,
      totalQtySold,
      totalQtyProduced,
      salesCount: filteredSales.length,
      purchasesCount: filteredPurchases.length,
      productionsCount: filteredProductions.length,
      expenses: filteredExpenses
    }, companyProfile);
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-module Tab Switcher */}
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <span>💼</span> Keuangan &amp; Laba Rugi
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl">
              Pusat pembukuan keuangan {companyProfile?.name?.trim() || 'usaha'}: Pantau Arus Kas riil (masuk &amp; keluar) dan Laporan Laba Rugi komprehensif berbasis akrual.
            </p>
          </div>

          {activeSubTab === 'pnl' && (
            <div className="flex flex-wrap items-center gap-2">
              {onNavigate && (
                <button
                  onClick={() => onNavigate('tax')}
                  className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <ReceiptText className="w-4 h-4 text-amber-600" /> Pajak UMKM (PP 20/2026)
                </button>
              )}
              <button
                onClick={handleExportExcel}
                className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] font-bold text-xs border border-[#cbeedc] flex items-center gap-1.5 cursor-pointer shadow-xs"
                title="Download Spreadsheet Excel (.xlsx)"
              >
                <FileSpreadsheet className="w-4 h-4" /> Export Excel
              </button>
              <button
                onClick={handleExportPDF}
                className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
                title="Download Dokumen PDF Resmi Laba Rugi"
              >
                <Printer className="w-4 h-4" /> Export PDF / Cetak
              </button>
              <button
                onClick={handleOpenModal}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#f47b20] hover:bg-[#e06d17] text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Catat Beban
              </button>
            </div>
          )}
        </div>

        {/* Sub-modul Tab Selector: Arus Kas vs Laba Rugi */}
        <div className="flex items-center gap-2 border-b border-slate-200/80 pb-2 overflow-x-auto no-scrollbar max-w-full">
          <div className="inline-flex rounded-2xl bg-slate-100 p-1.5 border border-slate-200/80 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSubTab('cashflow')}
              className={`min-h-[44px] flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl font-black text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeSubTab === 'cashflow'
                  ? 'bg-[#087443] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Coins className="w-4 h-4" />
              <span>💵 Arus Kas (Cash Flow)</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                activeSubTab === 'cashflow' ? 'bg-white/20 text-white' : 'bg-[#e9f8f0] text-[#087443]'
              }`}>
                Buku Kas
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('pnl')}
              className={`min-h-[44px] flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl font-black text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeSubTab === 'pnl'
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200/60'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>💼</span>
              <span>Laba Rugi (P&amp;L)</span>
            </button>
          </div>
        </div>
      </div>

      {activeSubTab === 'cashflow' ? (
        <CashFlowView
          sales={sales}
          purchases={purchases}
          expenses={expenses}
          cashTransactions={cashTransactions}
          cashSettings={cashSettings}
          companyProfile={companyProfile}
          onAddCashTransaction={onAddCashTransaction}
          onUpdateCashTransaction={onUpdateCashTransaction}
          onDeleteCashTransaction={onDeleteCashTransaction}
          onUpdateCashSettings={onUpdateCashSettings}
          onNavigate={onNavigate}
        />
      ) : (
        <>
          {/* Filter Period Toolbar - Mendukung Tanggal, Bulan, Tahun & Semua */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 font-bold text-slate-700 bg-slate-100 px-3 py-1.5 rounded-xl">
              <Filter className="w-3.5 h-3.5 text-[#087443]" />
              <span>Tipe Periode:</span>
            </div>

            {/* Selector Tipe Periode: Tanggal, Bulan, Tahun, Semua */}
            <div className="flex overflow-x-auto no-scrollbar max-w-full rounded-xl bg-slate-100 p-1 border border-slate-200 gap-1">
              <button
                type="button"
                onClick={() => setPeriodType('date')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  periodType === 'date'
                    ? 'bg-white text-[#087443] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                📅 Per Tanggal
              </button>
              <button
                type="button"
                onClick={() => setPeriodType('month')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  periodType === 'month'
                    ? 'bg-white text-[#087443] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                🗓️ Per Bulan
              </button>
              <button
                type="button"
                onClick={() => setPeriodType('year')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  periodType === 'year'
                    ? 'bg-white text-[#087443] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                📆 Per Tahun
              </button>
              <button
                type="button"
                onClick={() => setPeriodType('all')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  periodType === 'all'
                    ? 'bg-white text-[#087443] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua Periode
              </button>
            </div>

            {/* Input Seleksi Spesifik Sesuai Tipe */}
            {periodType === 'date' && (
              <div className="flex items-center gap-1.5 animate-in fade-in">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="min-h-[44px] bg-[#f5f8f6] border border-[#cbeedc] focus:border-[#087443] rounded-xl py-2 px-3 font-semibold text-slate-800 outline-none text-base sm:text-xs"
                />
              </div>
            )}

            {periodType === 'month' && (
              <div className="flex flex-wrap items-center gap-1.5 animate-in fade-in">
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="min-h-[44px] bg-[#f5f8f6] border border-[#cbeedc] focus:border-[#087443] rounded-xl py-2 px-3 font-semibold text-slate-800 outline-none text-base sm:text-xs"
                >
                  {MONTH_NAMES.map((name, idx) => (
                    <option key={name} value={idx + 1}>
                      {name}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="min-h-[44px] bg-[#f5f8f6] border border-[#cbeedc] focus:border-[#087443] rounded-xl py-2 px-3 font-semibold text-slate-800 outline-none text-base sm:text-xs"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {periodType === 'year' && (
              <div className="flex items-center gap-1.5 animate-in fade-in">
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="min-h-[44px] bg-[#f5f8f6] border border-[#cbeedc] focus:border-[#087443] rounded-xl py-2 px-3 font-semibold text-slate-800 outline-none text-base sm:text-xs"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      Tahun {yr}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-400 font-medium hidden sm:inline">
              Metode: <span className="font-bold text-slate-600">Omzet − HPP Terpakai − Beban = Laba Bersih</span>
            </span>
          </div>
        </div>

        {/* Status Badge Ringkasan Filter */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#087443] bg-[#e9f8f0] px-2.5 py-0.5 rounded-full border border-[#cbeedc]">
              📍 {activePeriodLabel}
            </span>
            <span className="text-slate-500">
              Menampilkan {filteredSales.length} transaksi penjualan &amp; {filteredExpenses.length} beban operasional
            </span>
          </div>
          {periodType !== 'all' && (
            <button
              onClick={() => setPeriodType('all')}
              className="min-h-[44px] px-2 text-[#087443] hover:underline font-bold cursor-pointer"
            >
              Reset ke Semua Periode
            </button>
          )}
        </div>
      </div>

      {/* 6 Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">
            Omzet Penjualan
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
            {rupiah(revenue)}
          </h3>
          <span className="text-[11px] text-slate-400 font-medium">{filteredSales.length} transaksi penjualan</span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">
            HPP Terpakai
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-slate-700 mt-2">
            {rupiah(cogs)}
          </h3>
          <span className="text-[11px] text-slate-400 font-medium">Beban Pokok Penjualan</span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">
            Laba Kotor
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-[#087443] mt-2">
            {rupiah(grossProfit)}
          </h3>
          <span className="text-[11px] font-bold text-[#087443]">
            Margin Kotor: {grossMargin.toFixed(1)}%
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">
            Beban Operasional
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-rose-600 mt-2">
            {rupiah(totalExpense)}
          </h3>
          <span className="text-[11px] text-slate-400 font-medium">{filteredExpenses.length} pos beban tercatat</span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">
            Laba Bersih (Net Profit)
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-[#087443] mt-2">
            {rupiah(netProfit)}
          </h3>
          <span className="text-[11px] font-bold text-[#087443]">
            Net Margin: {netMargin.toFixed(1)}%
          </span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">
            Pembelian Bahan Gudang
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-[#f47b20] mt-2">
            {rupiah(totalPurchases)}
          </h3>
          <span className="text-[11px] text-slate-400 font-medium">{filteredPurchases.length} faktur pembelian</span>
        </div>
      </div>

      {/* Row 2: Laporan Laba Rugi Table & Operational Sync */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Laba Rugi Statement */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#087443]" /> Laporan Laba Rugi Komprehensif
            </h2>
            <span className="text-xs font-bold text-slate-500 uppercase">{companyProfile?.name?.trim() || 'Usaha Saya'}</span>
          </div>

          {/* Mobile P&L Card Summary */}
          <div className="md:hidden space-y-2.5 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">Penjualan / Pendapatan Usaha</span>
              <span className="font-black text-slate-900">{rupiah(revenue)}</span>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 flex items-center justify-between gap-2">
              <span className="text-slate-600">(-) Beban Pokok Penjualan (HPP)</span>
              <span className="font-semibold text-rose-600">({rupiah(cogs)})</span>
            </div>
            <div className="p-3.5 rounded-xl bg-[#f4fbf7] border border-[#cbeedc] flex items-center justify-between gap-2 font-black text-sm">
              <span className="text-[#087443]">Laba Kotor</span>
              <span className="text-[#087443]">{rupiah(grossProfit)}</span>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 flex items-center justify-between gap-2">
              <span className="text-slate-600">(-) Beban Operasional Umum</span>
              <span className="font-semibold text-rose-600">({rupiah(totalExpense)})</span>
            </div>
            <div className="p-4 rounded-xl bg-[#e9f8f0] border-2 border-emerald-600 flex items-center justify-between gap-2 font-black text-base">
              <span className="text-[#087443]">Laba Bersih Usaha</span>
              <span className="text-[#087443]">{rupiah(netProfit)}</span>
            </div>
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs">
              <tbody className="divide-y divide-slate-100">
                <tr className="hover:bg-slate-50">
                  <td className="py-3 px-2 font-bold text-slate-800">
                    Penjualan / Pendapatan Usaha
                  </td>
                  <td className="py-3 px-2 text-right font-black text-slate-900">
                    {rupiah(revenue)}
                  </td>
                </tr>
                <tr className="hover:bg-slate-50">
                  <td className="py-3 px-2 text-slate-600 pl-6">
                    (-) Beban Pokok Penjualan (HPP)
                  </td>
                  <td className="py-3 px-2 text-right text-rose-600 font-semibold">
                    ({rupiah(cogs)})
                  </td>
                </tr>
                <tr className="bg-[#f4fbf7] font-black">
                  <td className="py-3.5 px-2 text-[#087443] text-sm">Laba Kotor</td>
                  <td className="py-3.5 px-2 text-right text-[#087443] text-sm">
                    {rupiah(grossProfit)}
                  </td>
                </tr>
                <tr className="hover:bg-slate-50">
                  <td className="py-3 px-2 text-slate-600 pl-6">(-) Beban Operasional Umum</td>
                  <td className="py-3 px-2 text-right text-rose-600 font-semibold">
                    ({rupiah(totalExpense)})
                  </td>
                </tr>
                <tr className="bg-[#e9f8f0] font-black border-t-2 border-emerald-600">
                  <td className="py-4 px-2 text-[#087443] text-base">Laba Bersih Usaha</td>
                  <td className="py-4 px-2 text-right text-[#087443] text-base">
                    {rupiah(netProfit)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Operational Sync Metrics */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-4">
          <h2 className="text-base font-extrabold text-slate-800">🔄 Sinkronisasi Operasional</h2>

          <div className="divide-y divide-slate-100 text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600">Transaksi Penjualan</span>
              <b className="text-slate-900">{filteredSales.length}</b>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600">Qty Produk Terjual</span>
              <b className="text-[#087443]">{totalQtySold} porsi/pack</b>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600">Batch Produksi Selesai</span>
              <b className="text-slate-900">{filteredProductions.length} batch</b>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600">Total Volume Produksi</span>
              <b className="text-[#087443]">{totalQtyProduced} porsi</b>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600">Faktur Pembelian Bahan</span>
              <b className="text-slate-900">{filteredPurchases.length} transaksi</b>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600">Riwayat Perhitungan HPP</span>
              <b className="text-slate-900">{hppHistory.length} formula</b>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#f4fbf7] border-l-4 border-l-[#087443] text-xs text-slate-600 leading-relaxed">
            💡 <strong>Catatan Akuntansi:</strong> Data keuangan ini terintegrasi penuh secara realtime dengan seluruh modul operasional {companyProfile?.name?.trim() || 'usaha'} sesuai periode yang dipilih.
          </div>
        </div>
      </div>

      {/* Operational Expenses Table */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-800">🧾 Beban Operasional ({filteredExpenses.length})</h2>
            <p className="text-xs text-slate-400">
              Listrik, gas, sewa, transportasi, administrasi, kemasan, dan beban operasional pada {activePeriodLabel}.
            </p>
          </div>
          <button
            onClick={handleOpenModal}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#f47b20] hover:bg-[#e06d17] text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Tambah Beban
          </button>
        </div>

        {/* Mobile Expenses Card View */}
        <div className="md:hidden space-y-3">
          {filteredExpenses.length > 0 ? (
            filteredExpenses.map((ex) => (
              <div key={ex.id} className="rounded-2xl border border-slate-200 bg-[#fbfdfc] p-4 space-y-2.5 shadow-2xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[11px]">
                      {ex.category}
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm mt-1.5">{ex.description}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{fmtDate(ex.date)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-base font-black text-rose-600 block">{rupiah(ex.amount)}</span>
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    onClick={() => {
                      if (window.confirm(`Hapus catatan beban "${ex.description}" (${rupiah(ex.amount)})?`)) {
                        onDeleteExpense(ex.id);
                      }
                    }}
                    title={`Hapus ${ex.description}`}
                    aria-label={`Hapus ${ex.description}`}
                    className="min-h-[44px] px-3 rounded-xl text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" /> Hapus
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              Belum ada catatan beban operasional pada periode {activePeriodLabel}.
            </div>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f7faf8] text-[10px] font-extrabold text-[#61736b] uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-3">Tanggal</th>
                <th className="py-3 px-3">Kategori</th>
                <th className="py-3 px-3">Keterangan</th>
                <th className="py-3 px-3">Nominal (Rp)</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredExpenses.length > 0 ? (
                filteredExpenses.map((ex) => (
                  <tr key={ex.id} className="hover:bg-[#fbfdfc] transition-colors">
                    <td className="py-3 px-3 text-slate-600">{fmtDate(ex.date)}</td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{ex.category}</td>
                    <td className="py-3 px-3 text-slate-600">{ex.description}</td>
                    <td className="py-3 px-3 font-bold text-rose-600">{rupiah(ex.amount)}</td>
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => {
                          if (window.confirm(`Hapus catatan beban "${ex.description}" (${rupiah(ex.amount)})?`)) {
                            onDeleteExpense(ex.id);
                          }
                        }}
                        title={`Hapus ${ex.description}`}
                        aria-label={`Hapus ${ex.description}`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-2 py-1 rounded-lg text-rose-500 hover:bg-rose-50 font-bold text-[11px] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    Belum ada catatan beban operasional pada periode {activePeriodLabel}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Add Expense */}
      {isModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
          className="fixed inset-0 bg-[#062c1d]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
        >
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
              <h2 className="text-base font-black text-slate-900">Catat Beban Operasional</h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitExpense} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Tanggal</label>
                <input
                  type="date"
                  required
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Kategori Beban</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                >
                  <option value="Listrik / Gas / Air">Listrik / Gas / Air</option>
                  <option value="Kemasan & Plastik">Kemasan &amp; Plastik</option>
                  <option value="Transport & Logistik">Transport &amp; Logistik</option>
                  <option value="Gaji & Upah Dapur">Gaji &amp; Upah Dapur</option>
                  <option value="Sanitasi & Kebersihan">Sanitasi &amp; Kebersihan</option>
                  <option value="Administrasi & Sertifikasi">Administrasi &amp; Sertifikasi</option>
                  <option value="Beban Lainnya">Beban Lainnya</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Keterangan Beban *</label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Pembelian gas LPG 12kg untuk oven"
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Nominal Beban (Rp) *</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  required
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-bold text-rose-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold shadow-sm cursor-pointer"
                >
                  Simpan Beban
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
