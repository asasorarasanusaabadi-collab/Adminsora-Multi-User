import React, { useState, useMemo, useEffect } from 'react';
import {
  Sale,
  Purchase,
  Expense,
  CashTransaction,
  CashSettings,
  CompanyProfile,
  NavPage
} from '../types';
import { rupiah, fmtDate, today } from '../utils/formatters';
import {
  exportCashFlowPDF,
  exportCashFlowExcel
} from '../utils/exportTemplates';
import {
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Coins,
  TrendingDown,
  TrendingUp,
  Search,
  Filter,
  FileSpreadsheet,
  Printer,
  Settings as SettingsIcon,
  Trash2,
  Edit2,
  Eye,
  CheckCircle2,
  Calendar,
  Layers,
  CreditCard,
  Building2,
  Info,
  ChevronRight,
  RefreshCw,
  X,
  AlertCircle
} from 'lucide-react';

interface CashFlowViewProps {
  sales: Sale[];
  purchases: Purchase[];
  expenses: Expense[];
  cashTransactions: CashTransaction[];
  cashSettings: CashSettings;
  companyProfile?: CompanyProfile;
  onAddCashTransaction: (tx: Omit<CashTransaction, 'id'>) => void;
  onUpdateCashTransaction: (tx: CashTransaction) => void;
  onDeleteCashTransaction: (id: string | number) => void;
  onUpdateCashSettings: (settings: CashSettings) => void;
  onNavigate?: (page: NavPage) => void;
}

type PeriodFilter = 'today' | 'week' | 'month' | 'year' | 'custom' | 'all';
type TypeFilter = 'all' | 'Pemasukan' | 'Pengeluaran';

export const CashFlowView: React.FC<CashFlowViewProps> = ({
  sales,
  purchases,
  expenses,
  cashTransactions,
  cashSettings,
  companyProfile,
  onAddCashTransaction,
  onUpdateCashTransaction,
  onDeleteCashTransaction,
  onUpdateCashSettings,
  onNavigate
}) => {
  // Period filter states
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('month');
  const [customStartDate, setCustomStartDate] = useState(today().slice(0, 7) + '-01');
  const [customEndDate, setCustomEndDate] = useState(today());

  // Additional filter states
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [addModalType, setAddModalType] = useState<'Pemasukan' | 'Pengeluaran'>('Pemasukan');
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [editingTransaction, setEditingTransaction] = useState<CashTransaction | null>(null);

  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);
  const [selectedDetailTx, setSelectedDetailTx] = useState<CashTransaction | null>(null);
  const [deleteConfirmTx, setDeleteConfirmTx] = useState<CashTransaction | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Form states for Add / Edit
  const [txDate, setTxDate] = useState<string>(today());
  const [txNumber, setTxNumber] = useState<string>('');
  const [txCategory, setTxCategory] = useState<string>('Penjualan');
  const [txDescription, setTxDescription] = useState<string>('');
  const [txAmount, setTxAmount] = useState<number>(0);
  const [txPaymentMethod, setTxPaymentMethod] = useState<string>('Transfer Bank BCA');
  const [txSource, setTxSource] = useState<string>('Manual');
  const [txNotes, setTxNotes] = useState<string>('');

  // Form states for Cash Settings (Saldo Awal)
  const [settingsDate, setSettingsDate] = useState<string>(cashSettings.initialBalanceDate || today());
  const [settingsAmount, setSettingsAmount] = useState<number>(cashSettings.initialBalanceAmount || 0);
  const [settingsNotes, setSettingsNotes] = useState<string>(cashSettings.initialBalanceNotes || '');

  // Keep settings modal form state synced with props
  useEffect(() => {
    if (!isSettingsModalOpen) {
      setSettingsDate(cashSettings.initialBalanceDate || today());
      setSettingsAmount(cashSettings.initialBalanceAmount || 0);
      setSettingsNotes(cashSettings.initialBalanceNotes || '');
    }
  }, [cashSettings, isSettingsModalOpen]);

  // 1. COMBINE TRANSACTIONS WITHOUT DUPLICATION
  // Sales with status 'Lunas' as Pemasukan, and POS 'Retur' as Pengeluaran
  const salesAsCashIn: CashTransaction[] = useMemo(() => {
    return sales
      .filter((s) => !s.paymentStatus || s.paymentStatus === 'Lunas' || s.paymentStatus === 'Retur' || s.status_lunas === 'retur')
      .map((s) => {
        const inv = s.nomor_invoice || s.invoiceNo || `INV-${String(s.id).padStart(3, '0')}`;
        const rawNet = Number(s.total_penjualan ?? s.total) || 0;
        const isReturn = s.status_lunas === 'retur' || s.paymentStatus === 'Retur' || rawNet < 0;
        return {
          id: `sale-${s.id}`,
          date: s.date,
          trxNo: inv,
          type: isReturn ? 'Pengeluaran' : 'Pemasukan',
          category: isReturn ? 'Retur Penjualan POS' : 'Penjualan',
          description: `${isReturn ? 'Retur' : 'Penjualan'} ${inv} - ${s.productName} (${s.buyer})`,
          paymentMethod: s.metode_bayar || s.paymentMethod || 'Transfer Bank BCA',
          amount: Math.abs(rawNet),
          source: 'Penjualan',
          refId: s.id,
          notes: `Produk: ${s.productName} × ${Math.abs(s.qty)} item, Pembeli: ${s.buyer}`,
          isAuto: true
        };
      });
  }, [sales]);

  // Purchases with status 'Dibayar' (or defaulting to Dibayar)
  const purchasesAsCashOut: CashTransaction[] = useMemo(() => {
    return purchases
      .filter((p) => !p.paymentStatus || p.paymentStatus === 'Dibayar')
      .map((p) => {
        const po = p.poNumber || `PO-${String(p.id).padStart(3, '0')}`;
        return {
          id: `purchase-${p.id}`,
          date: p.date,
          trxNo: po,
          type: 'Pengeluaran',
          category: 'Bahan Baku',
          description: `Pembelian Bahan ${po} - ${p.ingredient} (${p.supplier})`,
          paymentMethod: p.paymentMethod || 'Transfer Bank BCA',
          amount: Number(p.total) || 0,
          source: 'Pembelian Bahan',
          refId: p.id,
          notes: `Bahan: ${p.ingredient} × ${p.qty} ${p.unit}, Supplier: ${p.supplier}`,
          isAuto: true
        };
      });
  }, [purchases]);

  // Operational Expenses as Cash Out
  const expensesAsCashOut: CashTransaction[] = useMemo(() => {
    return expenses.map((e) => {
      const expCode = `EXP-${String(e.id).padStart(3, '0')}`;
      return {
        id: `expense-${e.id}`,
        date: e.date,
        trxNo: expCode,
        type: 'Pengeluaran',
        category: e.category || 'Operasional',
        description: e.description,
        paymentMethod: 'Kas/Bank',
        amount: Number(e.amount) || 0,
        source: 'Biaya Operasional',
        refId: e.id,
        notes: `Pos Beban Operasional: ${e.category}`,
        isAuto: true
      };
    });
  }, [expenses]);

  // All transactions combined and sorted chronologically ASCENDING to calculate running balance
  const allChronologicalTransactions = useMemo(() => {
    const combined = [
      ...cashTransactions,
      ...salesAsCashIn,
      ...purchasesAsCashOut,
      ...expensesAsCashOut
    ];

    // Sort ascending by date, then by ID for deterministic ordering
    combined.sort((a, b) => {
      if (a.date !== b.date) {
        return a.date.localeCompare(b.date);
      }
      return String(a.id).localeCompare(String(b.id));
    });

    // Compute running balance starting from cashSettings.initialBalanceAmount
    let currentBalance = cashSettings.initialBalanceAmount || 0;
    return combined.map((t) => {
      if (t.type === 'Pemasukan') {
        currentBalance += t.amount;
      } else {
        currentBalance -= t.amount;
      }
      return {
        ...t,
        runningBalance: currentBalance
      };
    });
  }, [cashTransactions, salesAsCashIn, purchasesAsCashOut, expensesAsCashOut, cashSettings]);

  // Compute period date range
  const periodRange = useMemo(() => {
    const now = new Date();
    const todayStr = today();

    if (periodFilter === 'today') {
      return { start: todayStr, end: todayStr, label: `Hari Ini (${fmtDate(todayStr)})` };
    }

    if (periodFilter === 'week') {
      const d = new Date();
      const day = d.getDay();
      const diffToMonday = d.getDate() - (day === 0 ? 6 : day - 1);
      const monday = new Date(d.setDate(diffToMonday));
      const startStr = monday.toISOString().split('T')[0];
      return { start: startStr, end: todayStr, label: `Minggu Ini (${fmtDate(startStr)} - ${fmtDate(todayStr)})` };
    }

    if (periodFilter === 'month') {
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const startStr = `${year}-${month}-01`;
      const endStr = todayStr;
      const monthNames = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
      ];
      return { start: startStr, end: endStr, label: `Bulan Ini (${monthNames[now.getMonth()]} ${year})` };
    }

    if (periodFilter === 'year') {
      const year = now.getFullYear();
      const startStr = `${year}-01-01`;
      return { start: startStr, end: todayStr, label: `Tahun ${year}` };
    }

    if (periodFilter === 'custom') {
      return {
        start: customStartDate,
        end: customEndDate,
        label: `Kustom (${fmtDate(customStartDate)} s/d ${fmtDate(customEndDate)})`
      };
    }

    return { start: '1970-01-01', end: '2099-12-31', label: 'Semua Periode' };
  }, [periodFilter, customStartDate, customEndDate]);

  // Calculate Saldo Awal for the active period:
  // Saldo Awal Periode = Initial Setting Balance + All Transactions strictly before periodRange.start
  const initialPeriodBalance = useMemo(() => {
    if (periodFilter === 'all') {
      return cashSettings.initialBalanceAmount || 0;
    }
    let balance = cashSettings.initialBalanceAmount || 0;
    for (const t of allChronologicalTransactions) {
      if (t.date < periodRange.start) {
        if (t.type === 'Pemasukan') {
          balance += t.amount;
        } else {
          balance -= t.amount;
        }
      }
    }
    return balance;
  }, [allChronologicalTransactions, cashSettings.initialBalanceAmount, periodFilter, periodRange.start]);

  // Filter transactions for the selected period and criteria
  const filteredTransactions = useMemo(() => {
    return allChronologicalTransactions.filter((t) => {
      // Period filter
      if (periodFilter !== 'all') {
        if (t.date < periodRange.start || t.date > periodRange.end) {
          return false;
        }
      }

      // Type filter
      if (typeFilter !== 'all' && t.type !== typeFilter) {
        return false;
      }

      // Category filter
      if (categoryFilter !== 'all' && t.category.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }

      // Source filter
      if (sourceFilter !== 'all' && t.source !== sourceFilter) {
        return false;
      }

      // Payment Method filter
      if (paymentMethodFilter !== 'all' && t.paymentMethod !== paymentMethodFilter) {
        return false;
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTrx = t.trxNo.toLowerCase().includes(q);
        const matchDesc = t.description.toLowerCase().includes(q);
        const matchCat = t.category.toLowerCase().includes(q);
        const matchMethod = t.paymentMethod.toLowerCase().includes(q);
        const matchSource = t.source.toLowerCase().includes(q);
        if (!matchTrx && !matchDesc && !matchCat && !matchMethod && !matchSource) {
          return false;
        }
      }

      return true;
    });
  }, [
    allChronologicalTransactions,
    periodFilter,
    periodRange,
    typeFilter,
    categoryFilter,
    sourceFilter,
    paymentMethodFilter,
    searchQuery
  ]);

  // Reverse filtered transactions for display (latest first by default)
  const displayTransactions = useMemo(() => {
    return [...filteredTransactions].reverse();
  }, [filteredTransactions]);

  // Metrics for active period
  const totalInflow = useMemo(() => {
    return filteredTransactions
      .filter((t) => t.type === 'Pemasukan')
      .reduce((acc, curr) => acc + curr.amount, 0);
  }, [filteredTransactions]);

  const totalOutflow = useMemo(() => {
    return filteredTransactions
      .filter((t) => t.type === 'Pengeluaran')
      .reduce((acc, curr) => acc + curr.amount, 0);
  }, [filteredTransactions]);

  const netCashFlow = totalInflow - totalOutflow;
  const finalPeriodBalance = initialPeriodBalance + netCashFlow;

  // Breakdown by Category
  const inflowByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    filteredTransactions
      .filter((t) => t.type === 'Pemasukan')
      .forEach((t) => {
        map[t.category] = (map[t.category] || 0) + t.amount;
      });

    return Object.entries(map)
      .map(([cat, amt]) => ({
        category: cat,
        amount: amt,
        percentage: totalInflow > 0 ? (amt / totalInflow) * 100 : 0
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [filteredTransactions, totalInflow]);

  const outflowByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    filteredTransactions
      .filter((t) => t.type === 'Pengeluaran')
      .forEach((t) => {
        map[t.category] = (map[t.category] || 0) + t.amount;
      });

    return Object.entries(map)
      .map(([cat, amt]) => ({
        category: cat,
        amount: amt,
        percentage: totalOutflow > 0 ? (amt / totalOutflow) * 100 : 0
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [filteredTransactions, totalOutflow]);

  // Unique categories, sources, and payment methods for filters
  const uniqueCategories = useMemo(() => {
    const set = new Set<string>();
    allChronologicalTransactions.forEach((t) => set.add(t.category));
    return Array.from(set).sort();
  }, [allChronologicalTransactions]);

  const uniqueSources = useMemo(() => {
    const set = new Set<string>();
    allChronologicalTransactions.forEach((t) => set.add(t.source));
    return Array.from(set).sort();
  }, [allChronologicalTransactions]);

  const uniquePaymentMethods = useMemo(() => {
    const set = new Set<string>();
    allChronologicalTransactions.forEach((t) => {
      if (t.paymentMethod) set.add(t.paymentMethod);
    });
    return Array.from(set).sort();
  }, [allChronologicalTransactions]);

  // Handlers for Add Transaction Modal
  const handleOpenAddModal = (type: 'Pemasukan' | 'Pengeluaran') => {
    setFormError(null);
    setAddModalType(type);
    setTxDate(today());
    setTxCategory(type === 'Pemasukan' ? 'Penjualan' : 'Operasional');
    setTxDescription('');
    setTxAmount(0);
    setTxPaymentMethod('Transfer Bank BCA');
    setTxSource(type === 'Pemasukan' ? 'Manual' : 'Manual');
    setTxNotes('');

    // Generate auto transaction number
    const count = cashTransactions.filter((t) => t.type === type).length + 1;
    const prefix = type === 'Pemasukan' ? 'KAS-IN' : 'KAS-OUT';
    setTxNumber(`${prefix}-${String(count).padStart(3, '0')}`);

    setIsAddModalOpen(true);
  };

  const handleOpenAddModalForModalInjection = () => {
    setFormError(null);
    setAddModalType('Pemasukan');
    setTxDate(today());
    setTxCategory('Modal');
    setTxDescription('Setoran Modal Pemilik');
    setTxAmount(0); // Input bersih 0 agar pengguna mengetik nominal aktual
    setTxPaymentMethod('Transfer Bank BCA');
    setTxSource('Modal');
    setTxNotes('');
    const count = cashTransactions.filter((t) => t.category === 'Modal').length + 1;
    setTxNumber(`KAS-MOD-${String(count).padStart(3, '0')}`);
    setIsAddModalOpen(true);
  };

  const handleSubmitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (txAmount <= 0) {
      setFormError('Nominal transaksi harus lebih besar dari Rp 0.');
      return;
    }

    onAddCashTransaction({
      date: txDate,
      trxNo: txNumber.trim() || `${addModalType === 'Pemasukan' ? 'KAS-IN' : 'KAS-OUT'}-${Date.now().toString().slice(-4)}`,
      type: addModalType,
      category: txCategory,
      description: txDescription.trim() || `${addModalType} Kas Manual`,
      paymentMethod: txPaymentMethod,
      amount: Number(txAmount),
      source: txCategory === 'Modal' ? 'Modal' : (txSource as any) || 'Manual',
      notes: txNotes.trim(),
      isAuto: false
    });

    setIsAddModalOpen(false);
  };

  // Handlers for Edit Transaction Modal
  const handleOpenEditModal = (tx: CashTransaction) => {
    if (tx.isAuto) {
      alert('Transaksi otomatis dari Penjualan/Pembelian/Beban disinkronkan langsung dari modul asalnya.');
      return;
    }
    setFormError(null);
    setEditingTransaction(tx);
    setTxDate(tx.date);
    setTxNumber(tx.trxNo);
    setAddModalType(tx.type);
    setTxCategory(tx.category);
    setTxDescription(tx.description);
    setTxAmount(tx.amount);
    setTxPaymentMethod(tx.paymentMethod);
    setTxSource(tx.source);
    setTxNotes(tx.notes || '');
    setIsEditModalOpen(true);
  };

  const handleSubmitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTransaction) return;
    if (txAmount <= 0) {
      setFormError('Nominal transaksi harus lebih besar dari Rp 0.');
      return;
    }

    onUpdateCashTransaction({
      ...editingTransaction,
      date: txDate,
      trxNo: txNumber.trim(),
      type: addModalType,
      category: txCategory,
      description: txDescription.trim(),
      paymentMethod: txPaymentMethod,
      amount: Number(txAmount),
      source: txCategory === 'Modal' ? 'Modal' : (txSource as any),
      notes: txNotes.trim()
    });

    setIsEditModalOpen(false);
    setEditingTransaction(null);
  };

  // Handlers for Cash Settings (Saldo Awal) Modal
  const handleOpenSettingsModal = () => {
    setFormError(null);
    setSettingsDate(cashSettings.initialBalanceDate || today());
    setSettingsAmount(cashSettings.initialBalanceAmount || 0);
    setSettingsNotes(cashSettings.initialBalanceNotes || '');
    setIsSettingsModalOpen(true);
  };

  const handleSubmitSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCashSettings({
      initialBalanceDate: settingsDate,
      initialBalanceAmount: Number(settingsAmount) || 0,
      initialBalanceNotes: settingsNotes.trim()
    });
    setIsSettingsModalOpen(false);
  };

  // Export handlers
  const handleExportPDF = () => {
    exportCashFlowPDF(
      {
        periodLabel: periodRange.label,
        initialBalance: initialPeriodBalance,
        totalInflow,
        totalOutflow,
        netCashFlow,
        finalBalance: finalPeriodBalance,
        transactions: filteredTransactions,
        inflowByCategory,
        outflowByCategory
      },
      companyProfile
    );
  };

  const handleExportExcel = () => {
    exportCashFlowExcel(
      {
        periodLabel: periodRange.label,
        initialBalance: initialPeriodBalance,
        totalInflow,
        totalOutflow,
        netCashFlow,
        finalBalance: finalPeriodBalance,
        transactions: filteredTransactions,
        inflowByCategory,
        outflowByCategory
      },
      companyProfile
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Top Action Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Coins className="w-5 h-5 text-[#087443]" /> Buku Kas &amp; Arus Kas
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#e9f8f0] text-[#087443] border border-[#cbeedc] text-[11px] font-extrabold">
              Realtime Sinkron
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Pencatatan mutasi kas riil masuk dan keluar. Penjualan lunas tercatat sebagai pemasukan kas, pembelian dibayar &amp; beban operasional tercatat sebagai pengeluaran kas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleOpenSettingsModal}
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
            title="Atur Saldo Awal Kas Operasional"
          >
            <SettingsIcon className="w-4 h-4 text-slate-500" /> Atur Saldo Awal
          </button>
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
            title="Cetak / Download PDF Resmi Laporan Arus Kas"
          >
            <Printer className="w-4 h-4" /> Cetak PDF
          </button>
          <button
            onClick={handleOpenAddModalForModalInjection}
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
            title="Catat Pemasukan Kas dari Setoran Modal Pemilik"
          >
            <Building2 className="w-4 h-4" /> Setor Modal
          </button>
          <button
            onClick={() => handleOpenAddModal('Pemasukan')}
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Tambah Pemasukan
          </button>
          <button
            onClick={() => handleOpenAddModal('Pengeluaran')}
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Tambah Pengeluaran
          </button>
        </div>
      </div>

      {/* Accounting Distinction Alert */}
      <div className="bg-[#f4fbf7] border border-[#cbeedc] rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs text-slate-700">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-[#087443] text-white flex items-center justify-center shrink-0 mt-0.5">
            <Info className="w-4 h-4" />
          </div>
          <div>
            <span className="font-bold text-[#087443] block text-sm">
              Pedoman Akuntansi: Perbedaan Arus Kas vs Laba Rugi
            </span>
            <span className="text-slate-600 mt-0.5 block leading-relaxed">
              <strong>Arus Kas:</strong> Mengukur aliran uang tunai riil (Uang Masuk − Uang Keluar). Tidak menghitung HPP yang belum terjual.
              <br />
              <strong>Laba Rugi:</strong> Mengukur kinerja usaha berbasis akrual (Omzet Penjualan − HPP Terpakai − Beban Operasional).
            </span>
          </div>
        </div>
        <div className="shrink-0 flex items-center gap-2">
          <span className="bg-white px-3 py-1.5 rounded-xl border border-[#cbeedc] font-extrabold text-[#087443] text-[11px]">
            Formula: Saldo Awal + Masuk − Keluar = Saldo Akhir
          </span>
        </div>
      </div>

      {/* 5 Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Card 1: Saldo Awal */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">
              Saldo Awal
            </span>
            <button
              onClick={handleOpenSettingsModal}
              className="min-h-[44px] min-w-[44px] -my-2 -mr-2 text-slate-400 hover:text-[#087443] rounded-xl hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer"
              title="Ubah Saldo Awal Kas"
            >
              <SettingsIcon className="w-4 h-4" />
            </button>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-2 truncate">
            {rupiah(initialPeriodBalance)}
          </h3>
          <span className="text-[11px] text-slate-400 font-medium block mt-1 truncate">
            {periodFilter === 'all' ? 'Modal Kas Awal Sistem' : `Posisi sebelum ${fmtDate(periodRange.start)}`}
          </span>
        </div>

        {/* Card 2: Total Pemasukan */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs text-emerald-600 font-bold uppercase tracking-wider block">
              Total Pemasukan (+)
            </span>
            <div className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ArrowDownLeft className="w-3.5 h-3.5" />
            </div>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-emerald-600 mt-2 truncate">
            {rupiah(totalInflow)}
          </h3>
          <span className="text-[11px] text-emerald-700 font-medium block mt-1">
            {filteredTransactions.filter((t) => t.type === 'Pemasukan').length} transaksi masuk
          </span>
        </div>

        {/* Card 3: Total Pengeluaran */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs text-rose-600 font-bold uppercase tracking-wider block">
              Total Pengeluaran (-)
            </span>
            <div className="w-6 h-6 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
              <ArrowUpRight className="w-3.5 h-3.5" />
            </div>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-rose-600 mt-2 truncate">
            {rupiah(totalOutflow)}
          </h3>
          <span className="text-[11px] text-rose-700 font-medium block mt-1">
            {filteredTransactions.filter((t) => t.type === 'Pengeluaran').length} transaksi keluar
          </span>
        </div>

        {/* Card 4: Arus Kas Bersih */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">
              Arus Kas Bersih
            </span>
            <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
              netCashFlow >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
            }`}>
              {netCashFlow >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
            </div>
          </div>
          <h3 className={`text-xl sm:text-2xl font-black mt-2 truncate ${
            netCashFlow >= 0 ? 'text-[#087443]' : 'text-rose-600'
          }`}>
            {netCashFlow >= 0 ? `+${rupiah(netCashFlow)}` : `-${rupiah(Math.abs(netCashFlow))}`}
          </h3>
          <span className="text-[11px] text-slate-400 font-medium block mt-1">
            {netCashFlow >= 0 ? 'Surplus Likuiditas' : 'Defisit Kas Periode'}
          </span>
        </div>

        {/* Card 5: Saldo Akhir */}
        <div className="bg-white rounded-2xl p-5 border-2 border-[#087443] shadow-xs relative overflow-hidden bg-linear-to-b from-[#f4fbf7] to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#087443] font-bold uppercase tracking-wider block">
              Saldo Akhir Kas
            </span>
            <div className="w-6 h-6 rounded-full bg-[#087443] text-white flex items-center justify-center">
              <Wallet className="w-3.5 h-3.5" />
            </div>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-[#087443] mt-2 truncate">
            {rupiah(finalPeriodBalance)}
          </h3>
          <span className="text-[11px] font-bold text-[#087443] block mt-1">
            Posisi Kas Riil Tersedia
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs space-y-4">
        {/* Row 1: Period Tabs */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-700 bg-slate-100 px-3 py-1.5 rounded-xl text-xs">
              <Calendar className="w-3.5 h-3.5 text-[#087443]" />
              <span>Periode:</span>
            </div>

            <div className="flex overflow-x-auto no-scrollbar max-w-full rounded-xl bg-slate-100 p-1 border border-slate-200 gap-1">
              <button
                type="button"
                onClick={() => setPeriodFilter('today')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  periodFilter === 'today'
                    ? 'bg-white text-[#087443] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => setPeriodFilter('week')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  periodFilter === 'week'
                    ? 'bg-white text-[#087443] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Minggu Ini
              </button>
              <button
                type="button"
                onClick={() => setPeriodFilter('month')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  periodFilter === 'month'
                    ? 'bg-white text-[#087443] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bulan Ini
              </button>
              <button
                type="button"
                onClick={() => setPeriodFilter('year')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  periodFilter === 'year'
                    ? 'bg-white text-[#087443] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tahun Ini
              </button>
              <button
                type="button"
                onClick={() => setPeriodFilter('custom')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  periodFilter === 'custom'
                    ? 'bg-white text-[#087443] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Custom Tanggal
              </button>
              <button
                type="button"
                onClick={() => setPeriodFilter('all')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  periodFilter === 'all'
                    ? 'bg-white text-[#087443] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua
              </button>
            </div>

            {periodFilter === 'custom' && (
              <div className="flex flex-wrap items-center gap-1.5 animate-in fade-in text-xs">
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="min-h-[44px] bg-[#f5f8f6] border border-[#cbeedc] focus:border-[#087443] rounded-xl py-2 px-2.5 text-base sm:text-xs font-semibold text-slate-800 outline-none"
                />
                <span className="text-slate-400">s/d</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="min-h-[44px] bg-[#f5f8f6] border border-[#cbeedc] focus:border-[#087443] rounded-xl py-2 px-2.5 text-base sm:text-xs font-semibold text-slate-800 outline-none"
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-[#087443] bg-[#e9f8f0] px-3 py-1 rounded-full border border-[#cbeedc]">
              📍 {periodRange.label}
            </span>
          </div>
        </div>

        {/* Row 2: Secondary Filters & Search Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 pt-3 border-t border-slate-100 text-xs">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari No. Trx, Keterangan..."
              className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 focus:border-[#087443] rounded-xl pl-9 pr-3 py-2 outline-none font-medium text-slate-800 text-base sm:text-xs"
            />
          </div>

          {/* Type Filter */}
          <div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
              className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 focus:border-[#087443] rounded-xl px-3 py-2 outline-none font-medium text-slate-800 text-base sm:text-xs cursor-pointer"
            >
              <option value="all">Semua Jenis (Masuk &amp; Keluar)</option>
              <option value="Pemasukan">Pemasukan Saja (+)</option>
              <option value="Pengeluaran">Pengeluaran Saja (-)</option>
            </select>
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 focus:border-[#087443] rounded-xl px-3 py-2 outline-none font-medium text-slate-800 text-base sm:text-xs cursor-pointer"
            >
              <option value="all">Semua Kategori</option>
              {uniqueCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Source Filter */}
          <div>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 focus:border-[#087443] rounded-xl px-3 py-2 outline-none font-medium text-slate-800 text-base sm:text-xs cursor-pointer"
            >
              <option value="all">Semua Sumber</option>
              {uniqueSources.map((src) => (
                <option key={src} value={src}>
                  Sumber: {src}
                </option>
              ))}
            </select>
          </div>

          {/* Payment Method Filter */}
          <div>
            <select
              value={paymentMethodFilter}
              onChange={(e) => setPaymentMethodFilter(e.target.value)}
              className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 focus:border-[#087443] rounded-xl px-3 py-2 outline-none font-medium text-slate-800 text-base sm:text-xs cursor-pointer"
            >
              <option value="all">Semua Metode Bayar</option>
              {uniquePaymentMethods.map((met) => (
                <option key={met} value={met}>
                  {met}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active Filter Indicators */}
        {(typeFilter !== 'all' || categoryFilter !== 'all' || sourceFilter !== 'all' || paymentMethodFilter !== 'all' || searchQuery.trim()) && (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-500 font-medium">
              Menampilkan {displayTransactions.length} dari {allChronologicalTransactions.length} total mutasi kas
            </span>
            <button
              onClick={() => {
                setTypeFilter('all');
                setCategoryFilter('all');
                setSourceFilter('all');
                setPaymentMethodFilter('all');
                setSearchQuery('');
              }}
              className="min-h-[44px] px-2 text-[#087443] hover:underline font-bold cursor-pointer"
            >
              Reset Semua Filter
            </button>
          </div>
        )}
      </div>

      {/* Main Transactions Table */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div>
            <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <span>📋</span> Daftar Mutasi Arus Kas ({displayTransactions.length})
            </h3>
            <span className="text-xs text-slate-400">
              Urutan terbaru di atas. Kolom Saldo mencerminkan saldo berjalan kas riil sesudah transaksi.
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 text-emerald-700 font-bold bg-emerald-50 px-2 py-1 rounded-lg">
              <span className="w-2 h-2 rounded-full bg-emerald-500" /> Masuk: {rupiah(totalInflow)}
            </span>
            <span className="inline-flex items-center gap-1 text-rose-700 font-bold bg-rose-50 px-2 py-1 rounded-lg">
              <span className="w-2 h-2 rounded-full bg-rose-500" /> Keluar: {rupiah(totalOutflow)}
            </span>
          </div>
        </div>

        {/* Mobile Mutations Card View */}
        <div className="md:hidden space-y-3">
          {displayTransactions.length > 0 ? (
            displayTransactions.map((tx) => (
              <div
                key={tx.id}
                className="rounded-2xl border border-slate-200 bg-[#fbfdfc] p-4 space-y-3 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded-md">
                        {tx.trxNo || '-'}
                      </span>
                      {tx.type === 'Pemasukan' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                          <ArrowDownLeft className="w-3 h-3" /> Pemasukan
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800">
                          <ArrowUpRight className="w-3 h-3" /> Pengeluaran
                        </span>
                      )}
                    </div>
                    <h4 className="font-bold text-slate-900 text-sm mt-1.5 leading-snug">{tx.description}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {fmtDate(tx.date)} · {tx.category}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className={`text-base font-black block ${
                      tx.type === 'Pemasukan' ? 'text-emerald-700' : 'text-rose-600'
                    }`}>
                      {tx.type === 'Pemasukan' ? `+${rupiah(tx.amount)}` : `-${rupiah(tx.amount)}`}
                    </span>
                    <span className="text-[10px] text-slate-500 font-semibold block mt-0.5">
                      Saldo: {tx.runningBalance !== undefined ? rupiah(tx.runningBalance) : '-'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200 text-[11px]">
                      <CreditCard className="w-3 h-3 text-slate-400" />
                      {tx.paymentMethod || 'Kas/Bank'}
                    </span>
                    <span className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                      tx.source === 'Penjualan'
                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                        : tx.source === 'Pembelian Bahan'
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : tx.source === 'Biaya Operasional'
                        ? 'bg-purple-50 text-purple-700 border border-purple-200'
                        : tx.source === 'Modal'
                        ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}>
                      {tx.source}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setSelectedDetailTx(tx)}
                      className="min-h-[44px] px-3 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" /> Detail
                    </button>
                    {!tx.isAuto ? (
                      <>
                        <button
                          onClick={() => handleOpenEditModal(tx)}
                          aria-label={`Edit ${tx.trxNo}`}
                          className="min-h-[44px] min-w-[44px] rounded-xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteConfirmTx(tx)}
                          aria-label={`Hapus ${tx.trxNo}`}
                          className="min-h-[44px] min-w-[44px] rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-semibold px-2 py-1">Auto</span>
                    )}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="py-10 text-center text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              <div className="flex flex-col items-center justify-center gap-2">
                <Coins className="w-8 h-8 text-slate-300" />
                <span>Belum ada transaksi arus kas yang sesuai dengan kriteria filter saat ini.</span>
              </div>
            </div>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f7faf8] text-[10px] font-extrabold text-[#61736b] uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-3 text-center">No</th>
                <th className="py-3 px-3">Tanggal</th>
                <th className="py-3 px-3">No. Transaksi</th>
                <th className="py-3 px-3">Jenis</th>
                <th className="py-3 px-3">Kategori</th>
                <th className="py-3 px-3">Keterangan</th>
                <th className="py-3 px-3">Metode</th>
                <th className="py-3 px-3 text-right">Pemasukan</th>
                <th className="py-3 px-3 text-right">Pengeluaran</th>
                <th className="py-3 px-3 text-right">Saldo Berjalan</th>
                <th className="py-3 px-3 text-center">Sumber</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayTransactions.length > 0 ? (
                displayTransactions.map((tx, idx) => (
                  <tr key={tx.id} className="hover:bg-[#fbfdfc] transition-colors">
                    <td className="py-3 px-3 text-center text-slate-400 font-semibold">{idx + 1}</td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">{fmtDate(tx.date)}</td>
                    <td className="py-3 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                      {tx.trxNo || '-'}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {tx.type === 'Pemasukan' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                          <ArrowDownLeft className="w-3 h-3" /> Pemasukan
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800">
                          <ArrowUpRight className="w-3 h-3" /> Pengeluaran
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-bold text-slate-800 whitespace-nowrap">{tx.category}</td>
                    <td className="py-3 px-3 text-slate-700 max-w-xs truncate" title={tx.description}>
                      {tx.description}
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <CreditCard className="w-3 h-3 text-slate-400" />
                        {tx.paymentMethod || 'Kas/Bank'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-black text-emerald-700 whitespace-nowrap">
                      {tx.type === 'Pemasukan' ? rupiah(tx.amount) : '-'}
                    </td>
                    <td className="py-3 px-3 text-right font-black text-rose-600 whitespace-nowrap">
                      {tx.type === 'Pengeluaran' ? rupiah(tx.amount) : '-'}
                    </td>
                    <td className="py-3 px-3 text-right font-black text-slate-900 whitespace-nowrap">
                      {tx.runningBalance !== undefined ? rupiah(tx.runningBalance) : '-'}
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        tx.source === 'Penjualan'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : tx.source === 'Pembelian Bahan'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : tx.source === 'Biaya Operasional'
                          ? 'bg-purple-50 text-purple-700 border border-purple-200'
                          : tx.source === 'Modal'
                          ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}>
                        {tx.source}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setSelectedDetailTx(tx)}
                          title="Lihat Detail Transaksi"
                          aria-label={`Detail ${tx.trxNo}`}
                          className="p-1 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        {!tx.isAuto ? (
                          <>
                            <button
                              onClick={() => handleOpenEditModal(tx)}
                              title="Edit Transaksi Manual"
                              aria-label={`Edit ${tx.trxNo}`}
                              className="p-1 rounded-lg text-blue-600 hover:bg-blue-50 cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setDeleteConfirmTx(tx)}
                              title="Hapus Transaksi Manual"
                              aria-label={`Hapus ${tx.trxNo}`}
                              className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <span
                            className="text-[10px] text-slate-400 font-semibold px-1 py-0.5"
                            title="Transaksi tersinkronisasi otomatis dari modul asalnya"
                          >
                            Auto
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={12} className="py-10 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Coins className="w-8 h-8 text-slate-300" />
                      <span>Belum ada transaksi arus kas yang sesuai dengan kriteria filter saat ini.</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Row: Rekapitulasi Kategori Pemasukan & Pengeluaran */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Rekap Pemasukan */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <ArrowDownLeft className="w-4 h-4 text-emerald-600" /> Rincian Pemasukan per Kategori
            </h3>
            <span className="text-xs font-black text-emerald-700">{rupiah(totalInflow)}</span>
          </div>

          {inflowByCategory.length > 0 ? (
            <div className="space-y-3">
              {inflowByCategory.map((item) => (
                <div key={item.category} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between text-slate-700">
                    <span className="font-bold">{item.category}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-emerald-700">{rupiah(item.amount)}</span>
                      <span className="text-[10px] text-slate-400 font-semibold">({item.percentage.toFixed(1)}%)</span>
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, item.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center text-slate-400 text-xs">
              Belum ada data pemasukan pada periode ini.
            </div>
          )}
        </div>

        {/* Rekap Pengeluaran */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <ArrowUpRight className="w-4 h-4 text-rose-600" /> Rincian Pengeluaran per Kategori
            </h3>
            <span className="text-xs font-black text-rose-600">{rupiah(totalOutflow)}</span>
          </div>

          {outflowByCategory.length > 0 ? (
            <div className="space-y-3">
              {outflowByCategory.map((item) => (
                <div key={item.category} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between text-slate-700">
                    <span className="font-bold">{item.category}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-rose-600">{rupiah(item.amount)}</span>
                      <span className="text-[10px] text-slate-400 font-semibold">({item.percentage.toFixed(1)}%)</span>
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-rose-500 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, item.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center text-slate-400 text-xs">
              Belum ada data pengeluaran pada periode ini.
            </div>
          )}
        </div>
      </div>

      {/* MODAL 1: ADD TRANSACTION (PEMASUKAN / PENGELUARAN) */}
      {isAddModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAddModalOpen(false);
          }}
          className="fixed inset-0 bg-[#062c1d]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
        >
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  addModalType === 'Pemasukan' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                }`}>
                  {addModalType === 'Pemasukan' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                </div>
                <h3 className="text-base font-black text-slate-900">
                  {addModalType === 'Pemasukan' ? 'Catat Pemasukan Kas' : 'Catat Pengeluaran Kas'}
                </h3>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitAdd} className="space-y-3.5 text-xs">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-bold text-xs flex items-center gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal Transaksi *</label>
                  <input
                    type="date"
                    required
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">No. Transaksi</label>
                  <input
                    type="text"
                    required
                    value={txNumber}
                    onChange={(e) => setTxNumber(e.target.value)}
                    placeholder={addModalType === 'Pemasukan' ? 'KAS-IN-001' : 'KAS-OUT-001'}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Kategori *</label>
                <select
                  value={txCategory}
                  onChange={(e) => setTxCategory(e.target.value)}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                >
                  {addModalType === 'Pemasukan' ? (
                    <>
                      <option value="Penjualan">Penjualan</option>
                      <option value="Modal">Modal / Investasi Pemilik</option>
                      <option value="Pendapatan Lainnya">Pendapatan Lainnya / Kemitraan</option>
                      <option value="Penerimaan Piutang">Penerimaan Piutang</option>
                      <option value="Lainnya">Pemasukan Lainnya</option>
                    </>
                  ) : (
                    <>
                      <option value="Bahan Baku">Bahan Baku Dapur</option>
                      <option value="Kemasan & Plastik">Kemasan &amp; Plastik</option>
                      <option value="Transportasi & Logistik">Transportasi &amp; Logistik</option>
                      <option value="Listrik & Air">Listrik &amp; Air</option>
                      <option value="Gas LPG">Gas LPG Dapur</option>
                      <option value="Internet & Komunikasi">Internet &amp; Komunikasi</option>
                      <option value="Gaji / Upah Pegawai">Gaji / Upah Pegawai</option>
                      <option value="Sewa Tempat">Sewa Tempat</option>
                      <option value="Peralatan Dapur">Peralatan Dapur</option>
                      <option value="Maintenance & Perbaikan">Maintenance &amp; Perbaikan</option>
                      <option value="Pajak Usaha">Pajak Usaha</option>
                      <option value="Operasional Umum">Operasional Umum</option>
                      <option value="Lainnya">Pengeluaran Lainnya</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Keterangan Transaksi *</label>
                <input
                  type="text"
                  required
                  value={txDescription}
                  onChange={(e) => setTxDescription(e.target.value)}
                  placeholder={addModalType === 'Pemasukan' ? 'e.g. Setoran modal kas tambahan pemilik' : 'e.g. Pembelian regulator gas dan selang safety'}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nominal (Rp) *</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    required
                    value={txAmount === 0 ? '' : txAmount}
                    onChange={(e) => setTxAmount(e.target.value === '' ? 0 : Number(e.target.value))}
                    placeholder="0"
                    className={`w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 outline-none focus:border-[#087443] font-black text-base sm:text-sm ${
                      addModalType === 'Pemasukan' ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  />
                  {txAmount > 0 && (
                    <div className="mt-1 text-[11px] font-bold text-emerald-700 flex items-center justify-between">
                      <span>Terbaca:</span>
                      <span>{rupiah(txAmount)}</span>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Metode Pembayaran</label>
                  <select
                    value={txPaymentMethod}
                    onChange={(e) => setTxPaymentMethod(e.target.value)}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  >
                    <option value="Kas Tunai">Kas Tunai (Cash)</option>
                    <option value="Transfer Bank BCA">Transfer Bank BCA</option>
                    <option value="Transfer Bank Mandiri">Transfer Bank Mandiri</option>
                    <option value="Transfer Bank BRI">Transfer Bank BRI</option>
                    <option value="Transfer Bank BSI">Transfer Bank BSI (Syariah)</option>
                    <option value="QRIS">QRIS</option>
                    <option value="Giro / Cek">Giro / Cek</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Catatan Tambahan (Opsional)</label>
                <input
                  type="text"
                  value={txNotes}
                  onChange={(e) => setTxNotes(e.target.value)}
                  placeholder="e.g. Bukti transfer no ref 891238912"
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`min-h-[44px] px-5 py-2.5 rounded-xl text-white font-bold shadow-sm cursor-pointer ${
                    addModalType === 'Pemasukan' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  Simpan {addModalType}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: EDIT TRANSACTION (MANUAL) */}
      {isEditModalOpen && editingTransaction && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsEditModalOpen(false);
          }}
          className="fixed inset-0 bg-[#062c1d]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
        >
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">
                Edit Transaksi Kas ({editingTransaction.trxNo})
              </h3>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitEdit} className="space-y-3.5 text-xs">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-bold text-xs flex items-center gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">No. Transaksi</label>
                  <input
                    type="text"
                    required
                    value={txNumber}
                    onChange={(e) => setTxNumber(e.target.value)}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Kategori</label>
                <input
                  type="text"
                  required
                  value={txCategory}
                  onChange={(e) => setTxCategory(e.target.value)}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Keterangan</label>
                <input
                  type="text"
                  required
                  value={txDescription}
                  onChange={(e) => setTxDescription(e.target.value)}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nominal (Rp)</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    required
                    value={txAmount === 0 ? '' : txAmount}
                    onChange={(e) => setTxAmount(e.target.value === '' ? 0 : Number(e.target.value))}
                    placeholder="0"
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 outline-none focus:border-[#087443] font-black text-base sm:text-sm text-slate-900"
                  />
                  {txAmount > 0 && (
                    <div className="mt-1 text-[11px] font-bold text-[#087443] flex items-center justify-between">
                      <span>Terbaca:</span>
                      <span>{rupiah(txAmount)}</span>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Metode Bayar</label>
                  <input
                    type="text"
                    value={txPaymentMethod}
                    onChange={(e) => setTxPaymentMethod(e.target.value)}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Catatan</label>
                <input
                  type="text"
                  value={txNotes}
                  onChange={(e) => setTxNotes(e.target.value)}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold shadow-sm cursor-pointer"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: PENGATURAN SALDO AWAL */}
      {isSettingsModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsSettingsModalOpen(false);
          }}
          className="fixed inset-0 bg-[#062c1d]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
        >
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#e9f8f0] text-[#087443] flex items-center justify-center">
                  <Wallet className="w-4 h-4" />
                </div>
                <h3 className="text-base font-black text-slate-900">Pengaturan Saldo Awal Kas</h3>
              </div>
              <button
                onClick={() => setIsSettingsModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitSettings} className="space-y-3.5 text-xs">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-[11px] leading-relaxed">
                💡 <strong>Catatan Penting:</strong> Saldo awal ini menjadi titik tolak perhitungan akumulasi kas riil. Tidak akan membuat saldo awal ganda setiap kali aplikasi dibuka atau direfresh.
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Tanggal Saldo Awal *</label>
                <input
                  type="date"
                  required
                  value={settingsDate}
                  onChange={(e) => setSettingsDate(e.target.value)}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Nominal Saldo Awal Kas (Rp) *</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  required
                  value={settingsAmount === 0 ? '' : settingsAmount}
                  onChange={(e) => setSettingsAmount(e.target.value === '' ? 0 : Number(e.target.value))}
                  placeholder="0"
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 outline-none focus:border-[#087443] font-black text-base text-[#087443]"
                />
                <div className="mt-1 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 font-medium">Terbaca:</span>
                  <span className="font-extrabold text-[#087443]">{rupiah(settingsAmount || 0)}</span>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Keterangan / Sumber Modal Kas</label>
                <textarea
                  rows={2}
                  value={settingsNotes}
                  onChange={(e) => setSettingsNotes(e.target.value)}
                  placeholder="e.g. Saldo kas operasional awal tahun usaha"
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsSettingsModalOpen(false)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold shadow-sm cursor-pointer"
                >
                  Simpan Saldo Awal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: DETAIL TRANSAKSI */}
      {selectedDetailTx && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedDetailTx(null);
          }}
          className="fixed inset-0 bg-[#062c1d]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
        >
          <div className="w-full max-w-lg bg-white rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Rincian Transaksi Arus Kas
                </span>
                <h3 className="text-lg font-black text-slate-900 flex flex-wrap items-center gap-2">
                  <span>{selectedDetailTx.trxNo}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    selectedDetailTx.type === 'Pemasukan' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}>
                    {selectedDetailTx.type}
                  </span>
                </h3>
              </div>
              <button
                onClick={() => setSelectedDetailTx(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Tanggal Transaksi</span>
                <span className="font-bold text-slate-800">{fmtDate(selectedDetailTx.date)}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Kategori</span>
                <span className="font-bold text-slate-800">{selectedDetailTx.category}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Nominal</span>
                <span className={`font-black text-base ${
                  selectedDetailTx.type === 'Pemasukan' ? 'text-emerald-700' : 'text-rose-600'
                }`}>
                  {rupiah(selectedDetailTx.amount)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Metode Pembayaran</span>
                <span className="font-bold text-slate-800">{selectedDetailTx.paymentMethod || 'Kas/Bank'}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Sumber Data</span>
                <span className="font-bold text-slate-800">{selectedDetailTx.source}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Saldo Berjalan Setelah Trx</span>
                <span className="font-bold text-[#087443]">
                  {selectedDetailTx.runningBalance !== undefined ? rupiah(selectedDetailTx.runningBalance) : '-'}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1 text-xs">
              <span className="text-slate-400 text-[10px] uppercase font-bold block">Keterangan</span>
              <p className="font-semibold text-slate-800">{selectedDetailTx.description}</p>
            </div>

            {selectedDetailTx.notes && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1 text-xs">
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Catatan / Referensi</span>
                <p className="text-slate-600">{selectedDetailTx.notes}</p>
              </div>
            )}

            {selectedDetailTx.isAuto && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Transaksi otomatis terintegrasi dari modul {selectedDetailTx.source}.</span>
                </div>
                {onNavigate && selectedDetailTx.source === 'Penjualan' && (
                  <button
                    onClick={() => {
                      setSelectedDetailTx(null);
                      onNavigate('sales');
                    }}
                    className="min-h-[44px] px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold text-xs cursor-pointer hover:bg-emerald-800 shrink-0"
                  >
                    Buka Modul Penjualan
                  </button>
                )}
                {onNavigate && selectedDetailTx.source === 'Pembelian Bahan' && (
                  <button
                    onClick={() => {
                      setSelectedDetailTx(null);
                      onNavigate('purchases');
                    }}
                    className="min-h-[44px] px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold text-xs cursor-pointer hover:bg-emerald-800 shrink-0"
                  >
                    Buka Modul Pembelian
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedDetailTx(null)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRM DELETE TRANSACTION */}
      {deleteConfirmTx && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteConfirmTx(null);
          }}
          className="fixed inset-0 bg-[#062c1d]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
        >
          <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-black text-slate-900">Hapus Transaksi Kas?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Apakah Anda yakin ingin menghapus transaksi ini? Tindakan ini akan memperbarui saldo kas aktual secara otomatis.
              </p>
              <div className="mt-3 p-3 bg-slate-50 rounded-xl text-left text-xs space-y-1 border border-slate-200">
                <div className="font-mono font-bold text-slate-900">{deleteConfirmTx.trxNo}</div>
                <div className="text-slate-700">{deleteConfirmTx.description}</div>
                <div className="font-black text-rose-600">{rupiah(deleteConfirmTx.amount)}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmTx(null)}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteCashTransaction(deleteConfirmTx.id);
                  setDeleteConfirmTx(null);
                }}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer shadow-sm"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
