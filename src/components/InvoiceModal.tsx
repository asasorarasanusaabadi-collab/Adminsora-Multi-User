import React, { useState, useEffect } from 'react';
import { Sale, CompanyProfile, InvoiceItem } from '../types';
import { fmtDate, rupiah, today, generateInvoiceNumber } from '../utils/formatters';
import { exportInvoicePDF, getAsasoraInvoiceLogoDataUrl } from '../utils/exportTemplates';
import { Download, Printer, Edit3, Check, X, Plus, Trash2, ShieldCheck, Sparkles, AlertTriangle } from 'lucide-react';

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  sale: Sale | null;
  companyProfile?: CompanyProfile;
  onUpdateSale?: (updatedSale: Sale) => void;
  onDeleteSale?: (id: number) => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  isOpen,
  onClose,
  sale,
  companyProfile,
  onUpdateSale,
  onDeleteSale
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [invoiceNo, setInvoiceNo] = useState('');
  const [date, setDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [buyer, setBuyer] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<'Lunas' | 'Belum Lunas' | 'Retur'>('Lunas');
  const [paymentMethod, setPaymentMethod] = useState('Transfer Bank');
  const [notes, setNotes] = useState('');

  // Bank Info
  const [bankName, setBankName] = useState('');
  const [bankAccountNo, setBankAccountNo] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankSwift, setBankSwift] = useState('');

  const resolvedCompanyName = companyProfile?.name?.trim() || 'Usaha Saya';

  // Preset Rekening Bank Populer
  const BANK_PRESETS = [
    {
      name: 'Bank Central Asia (BCA)',
      accountNo: '8830-1928-33',
      accountName: resolvedCompanyName,
      swift: 'CENAIDJA'
    },
    {
      name: 'Bank Mandiri',
      accountNo: '137-00-98213-441',
      accountName: resolvedCompanyName,
      swift: 'BMRIIDJA'
    },
    {
      name: 'Bank Syariah Indonesia (BSI)',
      accountNo: '719-204-8899',
      accountName: resolvedCompanyName,
      swift: 'BSMDIDJA'
    },
    {
      name: 'Bank Rakyat Indonesia (BRI)',
      accountNo: '0341-01-002847-50-3',
      accountName: resolvedCompanyName,
      swift: 'BRINIDJA'
    },
    {
      name: 'Bank Negara Indonesia (BNI)',
      accountNo: '0289-482-109',
      accountName: resolvedCompanyName,
      swift: 'BNINIDJA'
    }
  ];

  // Items
  const [items, setItems] = useState<InvoiceItem[]>([]);

  // Sync state whenever active sale changes
  useEffect(() => {
    if (sale) {
      setInvoiceNo(sale.invoiceNo || (sale.id ? String(sale.id) : '71'));
      setDate(sale.date || today());

      // Default due date: +14 days from sale date
      if (sale.dueDate) {
        setDueDate(sale.dueDate);
      } else {
        try {
          const d = new Date(sale.date || today());
          d.setDate(d.getDate() + 14);
          setDueDate(d.toISOString().slice(0, 10));
        } catch {
          setDueDate(sale.date || today());
        }
      }

      setBuyer(sale.buyer || '');
      setCustomerAddress(sale.customerAddress || '-');
      setPaymentStatus(sale.paymentStatus || 'Lunas');
      setPaymentMethod(sale.paymentMethod || 'Transfer Bank');
      setNotes(sale.notes || '');

      setBankName(sale.bankInfo?.bankName || companyProfile?.bankName || 'Bank Central Asia (BCA)');
      setBankAccountNo(sale.bankInfo?.accountNo || companyProfile?.bankAccountNo || '-');
      setBankAccountName(sale.bankInfo?.accountName || companyProfile?.bankAccountName || resolvedCompanyName);
      setBankSwift(sale.bankInfo?.swiftBic || companyProfile?.bankSwift || '-');

      if (sale.items && sale.items.length > 0) {
        setItems(sale.items.map((it) => ({ ...it })));
      } else {
        setItems([
          {
            id: 1,
            name: sale.productName || 'Produk Pesanan',
            qty: sale.qty || 1,
            price: sale.price || 0,
            subtotal: sale.total || ((sale.qty || 1) * (sale.price || 0))
          }
        ]);
      }

      setIsEditing(false);
    }
  }, [sale, companyProfile]);

  if (!isOpen || !sale) return null;

  const totalCalculated = items.reduce((acc, curr) => acc + (Number(curr.subtotal) || 0), 0);

  const handleItemChange = (index: number, field: keyof InvoiceItem, value: any) => {
    const updated = [...items];
    const target = { ...updated[index], [field]: value };
    if (field === 'qty' || field === 'price') {
      const q = field === 'qty' ? Number(value) || 0 : Number(target.qty) || 0;
      const p = field === 'price' ? Number(value) || 0 : Number(target.price) || 0;
      target.subtotal = q * p;
    }
    updated[index] = target;
    setItems(updated);
  };

  const handleAddItem = () => {
    setItems([
      ...items,
      {
        id: Date.now(),
        name: 'Produk / Layanan Baru',
        qty: 1,
        price: 0,
        subtotal: 0
      }
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, idx) => idx !== index));
  };

  const handleSaveEdit = () => {
    const updatedSale: Sale = {
      ...sale,
      invoiceNo: invoiceNo.trim() || String(sale.id),
      date,
      dueDate,
      buyer: buyer.trim() || 'Pelanggan',
      customerAddress: customerAddress.trim(),
      paymentStatus,
      paymentMethod,
      notes: notes.trim(),
      total: totalCalculated,
      items,
      bankInfo: {
        bankName: bankName.trim(),
        accountNo: bankAccountNo.trim(),
        accountName: bankAccountName.trim(),
        swiftBic: bankSwift.trim()
      }
    };

    if (onUpdateSale) {
      onUpdateSale(updatedSale);
    }
    setIsEditing(false);
  };

  const getEffectiveSaleForExport = (): Sale => {
    return {
      ...sale,
      invoiceNo: invoiceNo.trim() || String(sale.id),
      date,
      dueDate,
      buyer: buyer.trim() || 'Pelanggan',
      customerAddress: customerAddress.trim(),
      paymentStatus,
      paymentMethod,
      notes: notes.trim(),
      total: totalCalculated,
      items,
      bankInfo: {
        bankName: bankName.trim(),
        accountNo: bankAccountNo.trim(),
        accountName: bankAccountName.trim(),
        swiftBic: bankSwift.trim()
      }
    };
  };

  const handleDownloadPDF = () => {
    const currentData = getEffectiveSaleForExport();
    exportInvoicePDF(currentData, companyProfile, {
      bankName: bankName.trim(),
      accountNo: bankAccountNo.trim(),
      accountName: bankAccountName.trim(),
      swiftBic: bankSwift.trim()
    });
  };

  const handlePrint = () => {
    window.print();
  };

  // Fallback logo
  const logoSrc = companyProfile?.logoUrl || getAsasoraInvoiceLogoDataUrl(resolvedCompanyName);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-[#062c1d]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 z-50 overflow-y-auto animate-in fade-in"
    >
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Modal Top Action Bar */}
        <div className="px-6 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#087443] flex items-center justify-center text-white font-black text-sm shadow-xs">
              INV
            </div>
            <div>
              <h2 className="text-base font-black tracking-tight flex items-center gap-2">
                <span>Invoice Penjualan #{invoiceNo || sale.id}</span>
                <button
                  type="button"
                  onClick={() => {
                    const nextStatus = paymentStatus === 'Lunas' ? 'Belum Lunas' : 'Lunas';
                    setPaymentStatus(nextStatus);
                    if (onUpdateSale && sale) {
                      onUpdateSale({
                        ...sale,
                        paymentStatus: nextStatus
                      });
                    }
                  }}
                  className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer transition-all hover:scale-105 active:scale-95 shadow-2xs ${
                    paymentStatus === 'Lunas'
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-500/35'
                      : 'bg-amber-500/25 text-amber-300 border border-amber-500/50 hover:bg-amber-500/35'
                  }`}
                  title="Klik langsung untuk mengganti status: Lunas / Belum Lunas"
                >
                  {paymentStatus === 'Lunas' ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-3 h-3 text-amber-400" />
                  )}
                  <span>{paymentStatus}</span>
                  <span className="text-[9px] opacity-75 font-normal underline decoration-dotted ml-0.5">(Ubah)</span>
                </button>
              </h2>
              <p className="text-[11px] text-slate-400">
                Format resmi {resolvedCompanyName} • Invoice Penjualan
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(!isEditing)}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border ${
                isEditing
                  ? 'bg-amber-500 text-slate-900 border-amber-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
              title="Edit nomor invoice, tanggal jatuh tempo, alamat, atau rincian item"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isEditing ? 'Tutup Pengeditan' : 'Kustomisasi Invoice'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Cetak langsung ke printer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cetak</span>
            </button>

            {onDeleteSale && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Hapus invoice dan transaksi penjualan ini"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span className="hidden sm:inline">Hapus</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadPDF}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white text-xs font-black shadow-md flex items-center gap-2 transition-all cursor-pointer hover:shadow-emerald-900/40"
              title="Download langsung file PDF invoice dengan komposisi desain resmi"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center text-sm font-bold cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body: Two-panel view if editing, or full modern invoice preview */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100 flex flex-col items-center">
          {/* Edit Drawer Form */}
          {isEditing && (
            <div className="w-full max-w-[760px] bg-white rounded-2xl p-5 mb-5 border border-amber-200/90 shadow-sm animate-in fade-in space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-xs font-black uppercase text-slate-800 flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-amber-600" /> Form Kustomisasi Data Invoice
                </h3>
                <span className="text-[11px] text-slate-400">Perubahan langsung tampil di pratinjau</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-700">Nomor Invoice</label>
                    <button
                      type="button"
                      onClick={() => {
                        const seq = Number(sale?.id) ? (Number(sale?.id) % 1000) || 24 : 24;
                        setInvoiceNo(generateInvoiceNumber(seq, 'ABH88', date));
                      }}
                      className="min-h-[44px] sm:min-h-0 px-2 sm:px-0 text-[11px] sm:text-[10px] text-[#087443] hover:underline font-bold flex items-center gap-0.5 cursor-pointer"
                      title="Format: nomor/kode produk/ABH/bulan/tahun (contoh: 024/ABH88/ABH/X/2026)"
                    >
                      <Sparkles className="w-3 h-3" /> Format Standar
                    </button>
                  </div>
                  <input
                    type="text"
                    value={invoiceNo}
                    onChange={(e) => setInvoiceNo(e.target.value)}
                    placeholder="e.g. 024/ABH88/ABH/X/2026"
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs font-mono font-bold outline-none focus:border-[#087443]"
                  />
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Contoh: 024/ABH88/ABH/X/2026
                  </span>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal Terbit</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Jatuh Tempo</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Pelanggan / Lembaga</label>
                  <input
                    type="text"
                    value={buyer}
                    onChange={(e) => setBuyer(e.target.value)}
                    placeholder="Nama perusahaan pelanggan"
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs font-bold outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Alamat Pelanggan</label>
                  <input
                    type="text"
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="Alamat perusahaan pelanggan"
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
              </div>

              {/* Items Management */}
              <div className="space-y-2 pt-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-700">Rincian Baris Tagihan (Items)</span>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-[#e9f8f0] text-[#087443] font-bold text-xs flex items-center gap-1 border border-[#cbeedc] cursor-pointer hover:bg-[#d8f2e4]"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Baris
                  </button>
                </div>

                <div className="space-y-2">
                  {items.map((it, idx) => (
                    <div key={it.id || idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 sm:p-2 rounded-xl border border-slate-200/70">
                      <div className="sm:col-span-5">
                        <input
                          type="text"
                          value={it.name}
                          onChange={(e) => handleItemChange(idx, 'name', e.target.value)}
                          placeholder="Nama produk / layanan"
                          className="w-full min-h-[44px] bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-base sm:text-xs font-medium outline-none focus:border-[#087443]"
                        />
                      </div>
                      <div className="grid grid-cols-2 sm:contents gap-2">
                        <div className="sm:col-span-2">
                          <input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            value={it.qty}
                            onChange={(e) => handleItemChange(idx, 'qty', e.target.value)}
                            placeholder="Qty"
                            className="w-full min-h-[44px] bg-white border border-slate-200 rounded-lg px-2 py-2 text-base sm:text-xs text-center font-bold outline-none focus:border-[#087443]"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <input
                            type="number"
                            inputMode="numeric"
                            min="0"
                            value={it.price}
                            onChange={(e) => handleItemChange(idx, 'price', e.target.value)}
                            placeholder="Harga Satuan"
                            className="w-full min-h-[44px] bg-white border border-slate-200 rounded-lg px-2 py-2 text-base sm:text-xs text-right font-medium outline-none focus:border-[#087443]"
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:contents">
                        <div className="sm:col-span-2 text-right font-black text-slate-900 pr-1">
                          {rupiah(it.subtotal)}
                        </div>
                        <div className="sm:col-span-1 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            disabled={items.length <= 1}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Status & Metode Pembayaran */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs border-t border-slate-100">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status Pembayaran</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as 'Lunas' | 'Belum Lunas' | 'Retur')}
                    className={`w-full min-h-[44px] font-bold rounded-xl px-3 py-2 text-base sm:text-xs border outline-none cursor-pointer transition-colors ${
                      paymentStatus === 'Lunas'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : paymentStatus === 'Retur'
                        ? 'bg-rose-50 border-rose-300 text-rose-800'
                        : 'bg-amber-50 border-amber-300 text-amber-800'
                    }`}
                  >
                    <option value="Lunas">✓ Lunas (Telah Dibayar)</option>
                    <option value="Belum Lunas">⏳ Belum Lunas (Tempo)</option>
                    <option value="Retur">↩ Retur Penjualan</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Metode Pembayaran</label>
                  <input
                    type="text"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    placeholder="Transfer Bank / Tunai"
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
              </div>

              {/* Bank Account & Transfer Destination Settings */}
              <div className="pt-2 text-xs border-t border-slate-100 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-extrabold text-slate-800 block">Tujuan Transfer &amp; Rekening Bank</span>
                    <span className="text-[11px] text-slate-400">Pilih preset atau masukkan data rekening secara manual</span>
                  </div>
                  {/* Preset bank buttons */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] text-slate-400 font-bold mr-1">Preset Cepat:</span>
                    {BANK_PRESETS.map((bp) => (
                      <button
                        key={bp.name}
                        type="button"
                        onClick={() => {
                          setBankName(bp.name);
                          setBankAccountNo(bp.accountNo);
                          setBankAccountName(bp.accountName);
                          setBankSwift(bp.swift);
                        }}
                        className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                          bankName === bp.name
                            ? 'bg-[#087443] text-white border-[#087443]'
                            : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {bp.name.split('(')[1]?.replace(')', '') || bp.name.split(' ')[1] || bp.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nama Bank</label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="Bank Central Asia (BCA)"
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs outline-none focus:border-[#087443]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nomor Rekening</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={bankAccountNo}
                      onChange={(e) => setBankAccountNo(e.target.value)}
                      placeholder="8830-1928-33"
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs font-mono font-bold outline-none focus:border-[#087443]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Atas Nama (a.n.)</label>
                    <input
                      type="text"
                      value={bankAccountName}
                      onChange={(e) => setBankAccountName(e.target.value)}
                      placeholder={resolvedCompanyName}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs outline-none focus:border-[#087443]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">SWIFT / BIC Code</label>
                    <input
                      type="text"
                      value={bankSwift}
                      onChange={(e) => setBankSwift(e.target.value)}
                      placeholder="CENAIDJA"
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs font-mono outline-none focus:border-[#087443]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Check className="w-4 h-4" /> Simpan Perubahan Invoice
                </button>
              </div>
            </div>
          )}

          {/* THE OFFICIAL INVOICE PAPER VIEW (matches contoh_invoice_asasora_food_a2482af7.pdf) */}
          <div
            id="printable-invoice"
            className="no-dark-adapt w-full max-w-[760px] bg-white rounded-2xl shadow-xl p-8 sm:p-12 text-slate-900 border border-slate-200/80 transition-all flex flex-col justify-between min-h-[960px]"
          >
            <div>
              {/* 1. Header Logo */}
              <div className="flex items-center justify-between pb-6">
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-xl bg-white flex items-center justify-center p-1">
                    {logoSrc ? (
                      <img src={logoSrc} alt="Logo Usaha" className="w-full h-full object-contain" />
                    ) : (
                      <div className="text-center">
                        <span className="text-[#087443] font-black text-sm tracking-tight block">{resolvedCompanyName}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Thin Divider Line Below Logo */}
              <div className="border-b border-slate-200 mb-8" />

              {/* 2. Pelanggan (Left) & Tanggal / Jatuh Tempo (Right) */}
              <div className="flex items-start justify-between gap-6 mb-12">
                <div className="space-y-1 max-w-[340px]">
                  <span className="text-sm text-slate-600 block">Pelanggan:</span>
                  <h4 className="text-base font-bold text-slate-900 tracking-tight">
                    {buyer || '[Nama perusahaan pelanggan]'}
                  </h4>
                  <p className="text-xs text-slate-500 whitespace-pre-line leading-relaxed">
                    {customerAddress || '[Alamat perusahaan pelanggan]'}
                  </p>
                </div>

                <div className="text-right space-y-1">
                  <p className="text-xs sm:text-sm text-slate-800">
                    <span className="font-normal text-slate-600">Tanggal:</span>{' '}
                    <span className="font-medium">{fmtDate(date)}</span>
                  </p>
                  <p className="text-xs sm:text-sm text-slate-800">
                    <span className="font-normal text-slate-600">Jatuh tempo:</span>{' '}
                    <span className="font-medium">{fmtDate(dueDate)}</span>
                  </p>
                </div>
              </div>

              {/* 3. Centered Invoice Number Title */}
              <div className="text-center my-8">
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  Invoice # {invoiceNo || sale.id || '71'}
                </h1>
              </div>

              {/* Thin Divider Line Above Table */}
              <div className="border-b border-slate-200 mb-4" />

              {/* 4. Items Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="text-slate-900 font-bold">
                      <th className="py-2.5 text-left font-bold w-[45%]">Nama</th>
                      <th className="py-2.5 text-right font-bold w-[15%]">Jumlah</th>
                      <th className="py-2.5 text-right font-bold w-[20%]">Harga Satuan</th>
                      <th className="py-2.5 text-right font-bold w-[20%]">Sub total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-0 text-slate-700">
                    {items.map((it, idx) => (
                      <tr key={it.id || idx} className="border-none">
                        <td className="py-2.5 text-left font-normal text-slate-900">{it.name}</td>
                        <td className="py-2.5 text-right font-normal text-slate-700">{it.qty}</td>
                        <td className="py-2.5 text-right font-normal text-slate-700">
                          {Number(it.price || 0).toLocaleString('id-ID')}
                        </td>
                        <td className="py-2.5 text-right font-normal text-slate-900">
                          {Number(it.subtotal || 0).toLocaleString('id-ID')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Thin Divider Line Below Table */}
              <div className="border-b border-slate-200 mt-4 mb-6" />

              {/* 5. Sub total & Total */}
              <div className="flex flex-col items-end space-y-1 mb-16">
                <div className="text-xs sm:text-sm text-slate-800 flex items-center gap-3">
                  <span className="text-slate-600">Sub total:</span>
                  <span className="font-normal">Rp {totalCalculated.toLocaleString('id-ID')}</span>
                </div>
                <div className="text-sm sm:text-base text-slate-900 flex items-center gap-3">
                  <span className="font-bold">Total:</span>
                  <span className="font-black text-slate-900">Rp {totalCalculated.toLocaleString('id-ID')}</span>
                </div>
              </div>
            </div>

            {/* 6. Footer: Alamat Asasora & No Rekening Perusahaan dengan Pemisah Tegas */}
            <div>
              <div className="border-b border-slate-200 mb-5" />

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 text-xs text-slate-600 items-start">
                {/* Zona Kiri: Identitas Resmi Asasora & Alamat Rapi */}
                <div className="md:col-span-7 space-y-1.5 pr-0 md:pr-4">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#087443] shrink-0"></span>
                    <h5 className="font-extrabold text-[#087443] tracking-tight text-xs sm:text-sm uppercase">
                      {resolvedCompanyName}
                    </h5>
                  </div>
                  <p className="text-slate-600 text-xs leading-relaxed font-normal">
                    {companyProfile?.address || '-'}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-500 text-[11px] pt-1">
                    <span>
                      <strong className="text-slate-700">Telepon/WA:</strong>{' '}
                      {companyProfile?.phone || '-'}
                    </span>
                    {companyProfile?.email && (
                      <span>
                        <strong className="text-slate-700">Email:</strong> {companyProfile.email}
                      </span>
                    )}
                  </div>
                </div>

                {/* Zona Kanan: Pemisah Tegas & Rekening Bank Tujuan Transfer */}
                <div className="md:col-span-5 md:border-l-2 md:border-slate-300 md:pl-6 border-t md:border-t-0 pt-4 md:pt-0 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#087443] block">
                      TUJUAN TRANSFER / PEMBAYARAN:
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="text-[10px] text-amber-700 hover:text-amber-800 font-bold flex items-center gap-1 cursor-pointer bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded border border-amber-200 transition-colors"
                      title="Ubah bank & rekening transfer invoice ini"
                    >
                      <Edit3 className="w-3 h-3 text-amber-600" />
                      <span>Ubah Rekening</span>
                    </button>
                  </div>
                  <p className="font-bold text-slate-900 text-xs sm:text-sm">{bankName}</p>
                  <p className="font-mono font-black text-slate-900 text-sm tracking-wider bg-slate-50 px-2.5 py-1 rounded border border-slate-200 inline-block shadow-2xs">
                    {bankAccountNo}
                  </p>
                  <p className="text-slate-600 text-xs font-medium">a.n. {bankAccountName}</p>
                  <p className="text-slate-400 text-[11px] font-mono">SWIFT/BIC: {bankSwift}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Bottom Action Bar */}
        <div className="px-5 sm:px-6 py-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-[#087443]" />
            <span>Dokumen invoice sah {resolvedCompanyName}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
            {onDeleteSale && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Hapus transaksi dan invoice ini secara permanen"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                <span>Hapus Invoice</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer transition-colors"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleDownloadPDF}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-extrabold text-xs shadow-md flex items-center gap-2 cursor-pointer transition-all"
            >
              <Download className="w-4 h-4" /> Unduh PDF Sekarang
            </button>
          </div>
        </div>

        {/* Modal Konfirmasi Hapus Invoice */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 bg-[#062c1d]/75 backdrop-blur-xs flex items-center justify-center p-4 z-60 animate-in fade-in">
            <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-slate-200 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-black text-slate-900">Hapus Invoice &amp; Penjualan?</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Apakah Anda yakin ingin menghapus invoice <strong>#{invoiceNo || sale.id}</strong> atas nama <strong>{buyer || sale.buyer}</strong> senilai <strong>{rupiah(totalCalculated)}</strong>?
              </p>
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="min-h-[44px] flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (onDeleteSale && sale) {
                      onDeleteSale(sale.id);
                    }
                    setShowDeleteConfirm(false);
                    onClose();
                  }}
                  className="min-h-[44px] flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer transition-colors shadow-sm"
                >
                  Ya, Hapus Permanen
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
