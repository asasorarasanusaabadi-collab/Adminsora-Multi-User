import React, { useState } from 'react';
import { Product, Sale, NavPage, CompanyProfile } from '../types';
import { rupiah, fmtDate, today, generateInvoiceNumber } from '../utils/formatters';
import { Plus, Download, DollarSign, ReceiptText, Trash2, FileText, CheckCircle2, Clock, Sparkles, AlertTriangle, ChevronDown } from 'lucide-react';
import { ReportPeriodModal } from './ReportPeriodModal';
import { exportSalesPDF, exportSalesExcel, exportInvoicePDF } from '../utils/exportTemplates';
import { ProductSearchSelect } from './ProductSearchSelect';
import { InvoiceModal } from './InvoiceModal';

interface SalesViewProps {
  sales: Sale[];
  products: Product[];
  companyProfile?: CompanyProfile;
  onSaveSale: (sale: Omit<Sale, 'id'>) => void;
  onUpdateSale?: (sale: Sale) => void;
  onDeleteSale?: (id: number) => void;
  onClearAllSales?: () => void;
  onNavigate?: (page: NavPage) => void;
}

export const SalesView: React.FC<SalesViewProps> = ({
  sales,
  products,
  companyProfile,
  onSaveSale,
  onUpdateSale,
  onDeleteSale,
  onClearAllSales,
  onNavigate
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [downloadFilteredSales, setDownloadFilteredSales] = useState<Sale[]>(sales);

  // In-App Deletion Confirmations (Reliable in iframes)
  const [saleToDelete, setSaleToDelete] = useState<Sale | null>(null);
  const [showClearAllConfirm, setShowClearAllConfirm] = useState(false);

  // Invoice Modal State
  const [selectedInvoiceSale, setSelectedInvoiceSale] = useState<Sale | null>(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);

  // Form Fields
  const [date, setDate] = useState(today());
  const [dueDate, setDueDate] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<number>(products[0]?.id || 0);
  const [qty, setQty] = useState<number>(1);
  const [price, setPrice] = useState<number>(0);
  const [buyer, setBuyer] = useState<string>('');
  const [customerAddress, setCustomerAddress] = useState<string>('');
  const [paymentStatus, setPaymentStatus] = useState<'Lunas' | 'Belum Lunas'>('Lunas');
  const [paymentMethod, setPaymentMethod] = useState<string>('Transfer Bank');

  const totalOmzet = sales.reduce(
    (acc, curr) => acc + (Number(curr.total_penjualan ?? curr.total) || 0),
    0
  );
  const avgTransaction = sales.length > 0 ? totalOmzet / sales.length : 0;

  const handleTogglePaymentStatus = (sale: Sale, newStatus: 'Lunas' | 'Belum Lunas') => {
    if (onUpdateSale) {
      onUpdateSale({
        ...sale,
        paymentStatus: newStatus
      });
    }
  };

  const handleOpenModal = () => {
    const curDate = today();
    setDate(curDate);

    // Auto calculate default due date (+14 days)
    try {
      const d = new Date(curDate);
      d.setDate(d.getDate() + 14);
      setDueDate(d.toISOString().slice(0, 10));
    } catch {
      setDueDate(curDate);
    }

    const defaultProd = products[0];
    const initialProdId = defaultProd?.id || 0;
    setSelectedProductId(initialProdId);

    // Penomoran invoice standar: nomor/kode produk/ABH/bulan/tahun (contoh: 024/ABH88/ABH/X/2026)
    const nextSeq = sales.length + 1;
    const pCode = defaultProd?.code || 'ABH88';
    setInvoiceNo(generateInvoiceNumber(nextSeq, pCode, curDate));

    setQty(1);
    setPrice(defaultProd?.price || 0);
    setBuyer('');
    setCustomerAddress('');
    setPaymentStatus('Lunas');
    setPaymentMethod('Transfer Bank');
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const prod = products.find((p) => p.id === Number(selectedProductId)) || products[0];
    if (!prod) return;

    const safeQty = Number(qty) || 1;
    const safePrice = Number(price) || 0;
    const safeTotal = safeQty * safePrice;

    onSaveSale({
      date,
      dueDate: dueDate || undefined,
      invoiceNo: invoiceNo.trim() || undefined,
      productId: prod.id,
      productName: prod.name,
      qty: safeQty,
      price: safePrice,
      total: safeTotal,
      buyer: buyer.trim() || 'Pelanggan Umum',
      customerAddress: customerAddress.trim() || undefined,
      paymentStatus,
      paymentMethod,
      items: [
        {
          id: Date.now(),
          name: prod.name,
          qty: safeQty,
          price: safePrice,
          subtotal: safeTotal
        }
      ]
    });

    setIsModalOpen(false);
  };

  const handlePeriodFilterSales = (startDate: string, endDate: string, isAll: boolean) => {
    if (isAll) {
      setDownloadFilteredSales(sales);
      return;
    }
    const filtered = sales.filter((s) => {
      if (!s.date) return false;
      if (startDate && s.date < startDate) return false;
      if (endDate && s.date > endDate) return false;
      return true;
    });
    setDownloadFilteredSales(filtered);
  };

  const filteredOmzet = downloadFilteredSales.reduce(
    (sum, s) => sum + (Number(s.total_penjualan ?? s.total) || 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>💰</span> Catatan Penjualan
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Penjualan tercatat untuk memantau omzet, performa produk, dan kepuasan pelanggan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onNavigate && (
            <button
              onClick={() => onNavigate('tax')}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <ReceiptText className="w-4 h-4 text-amber-600" /> Laporan Pajak PP 20/2026
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setDownloadFilteredSales(sales);
              setIsDownloadModalOpen(true);
            }}
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] font-bold text-xs border border-[#cbeedc] flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
            title="Download Laporan Penjualan Resmi (PDF / Excel) dengan pilihan periode"
          >
            <Download className="w-3.5 h-3.5" /> Download Laporan Penjualan
          </button>
          <button
            onClick={handleOpenModal}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#f47b20] hover:bg-[#e06d17] text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Catat Penjualan
          </button>
        </div>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">
            Transaksi
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
            {sales.length}
          </h3>
          <span className="text-[11px] text-slate-400">Total faktur tercatat</span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">
            Omzet Penjualan
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-[#087443] mt-2">
            {rupiah(totalOmzet)}
          </h3>
          <span className="text-[11px] text-slate-400">Akumulasi pendapatan</span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">
            Rata-rata Transaksi
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-[#f47b20] mt-2">
            {rupiah(avgTransaction)}
          </h3>
          <span className="text-[11px] text-slate-400">Nilai rata-rata pesanan</span>
        </div>
      </div>

      {/* Sales Table */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-800">Riwayat Transaksi Penjualan</h2>
            <p className="text-xs text-slate-500">Daftar transaksi penjualan produk, invoice, dan penerimaan omzet</p>
          </div>
          {sales.length > 0 && onClearAllSales && (
            <button
              type="button"
              onClick={() => setShowClearAllConfirm(true)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer border border-rose-200 transition-colors shadow-2xs"
              title="Hapus seluruh riwayat transaksi penjualan"
            >
              <Trash2 className="w-4 h-4 text-rose-600" /> Hapus Semua Riwayat
            </button>
          )}
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden space-y-3">
          {sales.length > 0 ? (
            sales.map((s) => {
              const displayTotal = Number(s.total_penjualan ?? s.total) || 0;
              const isPos = s.source === 'KASIR_MINSORA';
              const isReturn =
                s.paymentStatus === 'Retur' || s.status_lunas === 'retur' || displayTotal < 0;
              return (
              <div
                key={s.id}
                className="rounded-2xl border border-slate-200 bg-[#fbfdfc] p-4 space-y-3 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-block font-mono text-[11px] font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                        #{s.nomor_invoice || s.invoiceNo || s.id}
                      </span>
                      {isPos && (
                        <span className="inline-block text-[10px] font-extrabold text-sky-700 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
                          POS
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-slate-900 text-sm mt-1.5">{s.productName}</h3>
                    {s.items && s.items.length > 1 && (
                      <span className="text-[11px] text-[#087443] font-semibold block">
                        +{s.items.length - 1} item tambahan
                      </span>
                    )}
                    <p className="text-xs text-slate-500 mt-0.5">{fmtDate(s.date)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">
                      {isReturn ? 'Nilai Retur' : 'Total Omzet'}
                    </span>
                    <span className={`text-base font-black ${isReturn ? 'text-rose-600' : 'text-[#087443]'}`}>
                      {rupiah(displayTotal)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-white p-3 rounded-xl border border-slate-100">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Qty &amp; Harga</span>
                    <span className="font-bold text-slate-800">
                      {s.qty} × {rupiah(s.price)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Pembeli</span>
                    <span className="font-semibold text-slate-800 block truncate">{s.buyer}</span>
                    {s.customerAddress && (
                      <span className="text-[10px] text-slate-400 block truncate">{s.customerAddress}</span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {isReturn ? (
                    <span className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold bg-rose-50 text-rose-700 border border-rose-200">
                      Retur
                    </span>
                  ) : (
                  <div className="relative inline-block flex-1 min-w-[140px]">
                    <select
                      value={s.paymentStatus || 'Lunas'}
                      onChange={(e) => {
                        const newStatus = e.target.value as 'Lunas' | 'Belum Lunas';
                        handleTogglePaymentStatus(s, newStatus);
                      }}
                      className={`w-full min-h-[44px] appearance-none text-base sm:text-xs font-extrabold pl-8 pr-8 py-2 rounded-xl cursor-pointer transition-all border outline-none shadow-2xs ${
                        (s.paymentStatus || 'Lunas') === 'Lunas'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-amber-50 text-amber-800 border-amber-300'
                      }`}
                    >
                      <option value="Lunas">Lunas</option>
                      <option value="Belum Lunas">Belum Lunas</option>
                    </select>
                    <div className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2">
                      {(s.paymentStatus || 'Lunas') === 'Lunas' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Clock className="w-4 h-4 text-amber-600" />
                      )}
                    </div>
                    <div className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500">
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedInvoiceSale(s);
                        setIsInvoiceModalOpen(true);
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] font-bold text-xs flex items-center gap-1.5 border border-[#cbeedc] cursor-pointer"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Invoice</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportInvoicePDF(s, companyProfile)}
                      className="min-h-[44px] min-w-[44px] rounded-xl text-slate-600 hover:text-[#087443] bg-white border border-slate-200 flex items-center justify-center cursor-pointer"
                      title="Download PDF Invoice"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    {onDeleteSale && (
                      <button
                        type="button"
                        onClick={() => setSaleToDelete(s)}
                        className="min-h-[44px] min-w-[44px] rounded-xl text-rose-600 bg-rose-50 border border-rose-200 flex items-center justify-center cursor-pointer"
                        title="Hapus transaksi"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
              );
            })
          ) : (
            <div className="py-8 text-center text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              Belum ada catatan penjualan.
            </div>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f7faf8] text-[10px] font-extrabold text-[#61736b] uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-3">No. Invoice</th>
                <th className="py-3 px-3">Tanggal</th>
                <th className="py-3 px-3">Produk / Item</th>
                <th className="py-3 px-3 text-center">Jumlah (Qty)</th>
                <th className="py-3 px-3">Harga Satuan</th>
                <th className="py-3 px-3">Pembeli / Instansi</th>
                <th className="py-3 px-3 font-extrabold">Total Omzet</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-right">Aksi &amp; Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sales.length > 0 ? (
                sales.map((s) => {
                  const displayTotal = Number(s.total_penjualan ?? s.total) || 0;
                  const isPos = s.source === 'KASIR_MINSORA';
                  const isReturn =
                    s.paymentStatus === 'Retur' || s.status_lunas === 'retur' || displayTotal < 0;
                  return (
                  <tr key={s.id} className="hover:bg-[#fbfdfc] transition-colors">
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                          #{s.nomor_invoice || s.invoiceNo || s.id}
                        </span>
                        {isPos && (
                          <span className="text-[10px] font-extrabold text-sky-700 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
                            POS
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-600">{fmtDate(s.date)}</td>
                    <td className="py-3 px-3">
                      <span className="font-bold text-slate-900 block">{s.productName}</span>
                      {s.items && s.items.length > 1 && (
                        <span className="text-[10px] text-[#087443] font-medium block">
                          +{s.items.length - 1} item tambahan
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-[#087443]">{s.qty}</td>
                    <td className="py-3 px-3 text-slate-700">{rupiah(s.price)}</td>
                    <td className="py-3 px-3">
                      <span className="font-medium text-slate-800 block">{s.buyer}</span>
                      {s.customerAddress && (
                        <span className="text-[10px] text-slate-400 block truncate max-w-[140px]">
                          {s.customerAddress}
                        </span>
                      )}
                    </td>
                    <td className={`py-3 px-3 font-black ${isReturn ? 'text-rose-600' : 'text-slate-900'}`}>
                      {rupiah(displayTotal)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {isReturn ? (
                        <span className="inline-flex items-center justify-center text-[10.5px] font-extrabold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                          Retur
                        </span>
                      ) : (
                      <div className="relative inline-block" title="Klik untuk mengubah status pembayaran invoice">
                        <select
                          value={s.paymentStatus || 'Lunas'}
                          onChange={(e) => {
                            const newStatus = e.target.value as 'Lunas' | 'Belum Lunas';
                            handleTogglePaymentStatus(s, newStatus);
                          }}
                          className={`appearance-none text-[10.5px] font-extrabold pl-6 pr-6 py-1 rounded-full cursor-pointer transition-all border outline-none shadow-2xs hover:scale-102 active:scale-98 ${
                            (s.paymentStatus || 'Lunas') === 'Lunas'
                              ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300 focus:ring-1 focus:ring-emerald-400'
                              : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300 focus:ring-1 focus:ring-amber-400'
                          }`}
                        >
                          <option value="Lunas">Lunas</option>
                          <option value="Belum Lunas">Belum Lunas</option>
                        </select>
                        <div className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2">
                          {(s.paymentStatus || 'Lunas') === 'Lunas' ? (
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Clock className="w-3 h-3 text-amber-600" />
                          )}
                        </div>
                        <div className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-500">
                          <ChevronDown className="w-3 h-3" />
                        </div>
                      </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedInvoiceSale(s);
                            setIsInvoiceModalOpen(true);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] font-bold text-xs flex items-center gap-1 border border-[#cbeedc] cursor-pointer transition-colors shadow-2xs"
                          title="Buka Pratinjau & Cetak Invoice Resmi"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Invoice</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => exportInvoicePDF(s, companyProfile)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#087443] hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 transition-colors cursor-pointer"
                          title="Download Langsung Dokumen PDF Invoice Resmi"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>

                        {onDeleteSale && (
                          <button
                            type="button"
                            onClick={() => setSaleToDelete(s)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer border border-transparent hover:border-rose-200 inline-flex items-center"
                            title="Hapus transaksi penjualan & invoice ini"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    Belum ada catatan penjualan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Catat Penjualan & Terbitkan Invoice */}
      {isModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
          className="fixed inset-0 bg-[#062c1d]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in overflow-y-auto"
        >
          <div className="w-full max-w-lg bg-white rounded-2xl p-6 shadow-2xl my-auto">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
              <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-[#087443]" /> Catat Penjualan &amp; Terbitkan Invoice
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-700">No. Invoice</label>
                    <button
                      type="button"
                      onClick={() => {
                        const curProd = products.find((p) => p.id === Number(selectedProductId)) || products[0];
                        const nextSeq = sales.length + 1;
                        const pCode = curProd?.code || 'ABH88';
                        setInvoiceNo(generateInvoiceNumber(nextSeq, pCode, date));
                      }}
                      className="min-h-[44px] sm:min-h-0 px-2 sm:px-0 text-[11px] sm:text-[10px] text-[#087443] hover:underline font-bold flex items-center gap-0.5 cursor-pointer"
                      title="Terapkan format standar: nomor/kode produk/ABH/bulan/tahun (contoh: 024/ABH88/ABH/X/2026)"
                    >
                      <Sparkles className="w-2.5 h-2.5" /> Standar ABH
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={invoiceNo}
                    onChange={(e) => setInvoiceNo(e.target.value)}
                    placeholder="e.g. 024/ABH88/ABH/X/2026"
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-mono font-bold"
                  />
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Format: nomor/kode produk/ABH/bulan/tahun
                  </span>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal Terbit</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => {
                      const newDate = e.target.value;
                      setDate(newDate);
                      try {
                        const d = new Date(newDate);
                        d.setDate(d.getDate() + 14);
                        setDueDate(d.toISOString().slice(0, 10));
                      } catch {
                        // ignore
                      }
                      const curProd = products.find((p) => p.id === Number(selectedProductId)) || products[0];
                      const nextSeq = sales.length + 1;
                      const pCode = curProd?.code || 'ABH88';
                      setInvoiceNo(generateInvoiceNumber(nextSeq, pCode, newDate));
                    }}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Jatuh Tempo</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
              </div>

              <div>
                <ProductSearchSelect
                  label="Produk Yang Terjual"
                  required
                  products={products}
                  selectedProductId={selectedProductId}
                  onSelectProduct={(p) => {
                    setSelectedProductId(p.id);
                    if (p.price && price === 0) {
                      setPrice(p.price);
                    }
                    const nextSeq = sales.length + 1;
                    const pCode = p.code || 'ABH88';
                    setInvoiceNo(generateInvoiceNumber(nextSeq, pCode, date));
                  }}
                  placeholder="Ketik nama atau kode produk..."
                  helperText="💡 Ketik nama/kode produk untuk pencarian cepat, atau pilih dari daftar."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Jumlah (Qty)</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    required
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Harga Satuan (Rp)</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    required
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-bold text-[#087443]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Pembeli / Lembaga</label>
                  <input
                    type="text"
                    required
                    value={buyer}
                    onChange={(e) => setBuyer(e.target.value)}
                    placeholder="e.g. Katering Sehat PT ABC"
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status Pembayaran</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as 'Lunas' | 'Belum Lunas')}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-bold"
                  >
                    <option value="Lunas">Lunas</option>
                    <option value="Belum Lunas">Belum Lunas (Tempo)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Alamat Pembeli / Pengiriman</label>
                <input
                  type="text"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="e.g. Jl. Industri Makanan Sehat No. 12, Jakarta"
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                <span className="font-bold text-slate-600">Total Tagihan Invoice:</span>
                <span className="text-base font-black text-[#087443]">{rupiah(qty * price)}</span>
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
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold shadow-sm cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" /> Simpan &amp; Siapkan Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modern Invoice Preview & Direct PDF Download Modal */}
      <InvoiceModal
        isOpen={isInvoiceModalOpen}
        onClose={() => setIsInvoiceModalOpen(false)}
        sale={selectedInvoiceSale}
        companyProfile={companyProfile}
        onUpdateSale={onUpdateSale}
        onDeleteSale={onDeleteSale}
      />

      {/* In-App Confirmation Modal: Hapus 1 Transaksi & Invoice */}
      {saleToDelete && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setSaleToDelete(null);
          }}
          className="fixed inset-0 bg-[#062c1d]/75 backdrop-blur-xs flex items-center justify-center p-4 z-60 animate-in fade-in"
        >
          <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-slate-200 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-black text-slate-900">Hapus Transaksi &amp; Invoice?</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Apakah Anda yakin ingin menghapus data penjualan <strong>{saleToDelete.productName}</strong> (#{saleToDelete.invoiceNo || saleToDelete.id}) kepada <strong>{saleToDelete.buyer}</strong> senilai <strong>{rupiah(saleToDelete.total)}</strong>?
            </p>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSaleToDelete(null)}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteSale) {
                    onDeleteSale(saleToDelete.id);
                  }
                  setSaleToDelete(null);
                }}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer transition-colors shadow-sm"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-App Confirmation Modal: Hapus Semua Riwayat Penjualan */}
      {showClearAllConfirm && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowClearAllConfirm(false);
          }}
          className="fixed inset-0 bg-[#062c1d]/75 backdrop-blur-xs flex items-center justify-center p-4 z-60 animate-in fade-in"
        >
          <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-rose-200 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
              <AlertTriangle className="w-6 h-6 text-rose-600" />
            </div>
            <h3 className="text-base font-black text-rose-900">Hapus Semua Riwayat Penjualan?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              PERINGATAN: Seluruh {sales.length} data riwayat transaksi penjualan, rekap faktur, dan catatan invoice akan dihapus secara permanen. Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowClearAllConfirm(false)}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onClearAllSales) {
                    onClearAllSales();
                  }
                  setShowClearAllConfirm(false);
                }}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer transition-colors shadow-sm"
              >
                Ya, Kosongkan Semua
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Filter Periode Download Laporan Penjualan */}
      <ReportPeriodModal
        isOpen={isDownloadModalOpen}
        onClose={() => setIsDownloadModalOpen(false)}
        title="Download Laporan Penjualan (PDF)"
        subtitle="Pilih periode tanggal transaksi penjualan produk yang ingin dicetak ke laporan resmi."
        totalAllRecords={sales.length}
        filteredCount={downloadFilteredSales.length}
        summaryText={`Total Omzet: ${rupiah(filteredOmzet)} (${downloadFilteredSales.length} Transaksi)`}
        onFilterChange={handlePeriodFilterSales}
        onDownloadPDF={(periodLabel) => {
          exportSalesPDF(downloadFilteredSales, periodLabel, companyProfile);
        }}
        onDownloadExcel={(periodLabel) => {
          exportSalesExcel(downloadFilteredSales, periodLabel, companyProfile);
        }}
      />
    </div>
  );
};
