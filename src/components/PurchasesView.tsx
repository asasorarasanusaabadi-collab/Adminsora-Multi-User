import React, { useState, useRef } from 'react';
import { Ingredient, Purchase, PurchaseReceipt, CompanyProfile } from '../types';
import { rupiah, fmtDate, today } from '../utils/formatters';
import {
  Plus,
  ShoppingCart,
  CheckCircle2,
  Upload,
  FileText,
  Image as ImageIcon,
  Trash2,
  Eye,
  Download,
  X,
  FileCheck
} from 'lucide-react';
import { ReportPeriodModal } from './ReportPeriodModal';
import { exportPurchasesPDF, exportPurchasesExcel } from '../utils/exportTemplates';
import { IngredientSearchSelect } from './IngredientSearchSelect';

interface PurchasesViewProps {
  purchases: Purchase[];
  ingredients: Ingredient[];
  companyProfile?: CompanyProfile;
  onSavePurchase: (purchase: Omit<Purchase, 'id'>) => void;
  onDeletePurchase?: (id: number) => void;
  onClearAllPurchases?: () => void;
}

export const PurchasesView: React.FC<PurchasesViewProps> = ({
  purchases,
  ingredients,
  companyProfile,
  onSavePurchase,
  onDeletePurchase,
  onClearAllPurchases
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [downloadFilteredPurchases, setDownloadFilteredPurchases] = useState<Purchase[]>(purchases);
  const [date, setDate] = useState(today());
  const [selectedIngredient, setSelectedIngredient] = useState(ingredients[0]?.name || '');
  const [qty, setQty] = useState(10);
  const [unit, setUnit] = useState('kg');
  const [supplier, setSupplier] = useState('');
  const [total, setTotal] = useState(350000);
  const [receiptStatus, setReceiptStatus] = useState('Tersimpan di Google Drive');
  const [receiptFile, setReceiptFile] = useState<PurchaseReceipt | null>(null);
  const [isDraggingReceipt, setIsDraggingReceipt] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // State for previewing receipt modal
  const [previewReceipt, setPreviewReceipt] = useState<{
    receipt: PurchaseReceipt;
    purchase: Purchase;
  } | null>(null);

  const handleOpenModal = () => {
    setDate(today());
    const first = ingredients[0];
    if (first) {
      setSelectedIngredient(first.name);
      setUnit(first.unit);
    } else {
      setSelectedIngredient('');
      setUnit('kg');
    }
    setQty(1);
    setSupplier('');
    setTotal(0);
    setReceiptStatus('Faktur Resmi Lengkap');
    setReceiptFile(null);
    setIsModalOpen(true);
  };

  const handleIngredientChange = (ingName: string) => {
    setSelectedIngredient(ingName);
    const found = ingredients.find((i) => i.name === ingName);
    if (found) {
      setUnit(found.unit);
    }
  };

  const processReceiptFile = (file: File) => {
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
    const extension = file.name.split('.').pop()?.toLowerCase();
    const isExtensionValid = ['jpg', 'jpeg', 'png', 'pdf'].includes(extension || '');

    if (!validTypes.includes(file.type) && !isExtensionValid) {
      alert('Format file tidak didukung. Harap unggah file berformat JPG, JPEG, PNG, atau PDF.');
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      alert('Ukuran file terlalu besar. Maksimal ukuran bukti pembelian adalah 8MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const originalDataUrl = event.target?.result as string;
      if (!originalDataUrl) return;

      // If it's an image, compress and downscale to max 1200px width/height to keep size lightweight
      if (file.type.startsWith('image/') || ['jpg', 'jpeg', 'png'].includes(extension || '')) {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1200;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.75);
            setReceiptFile({
              name: file.name.replace(/\.[^/.]+$/, '') + '.jpg',
              type: 'image/jpeg',
              dataUrl: compressedDataUrl,
              size: Math.round((compressedDataUrl.length * 3) / 4),
              uploadedAt: new Date().toISOString()
            });
            setReceiptStatus('Bukti Terlampir');
            return;
          }
          // Fallback if canvas ctx not available
          setReceiptFile({
            name: file.name,
            type: file.type || 'image/jpeg',
            dataUrl: originalDataUrl,
            size: file.size,
            uploadedAt: new Date().toISOString()
          });
          setReceiptStatus('Bukti Terlampir');
        };
        img.onerror = () => {
          setReceiptFile({
            name: file.name,
            type: file.type || 'image/jpeg',
            dataUrl: originalDataUrl,
            size: file.size,
            uploadedAt: new Date().toISOString()
          });
          setReceiptStatus('Bukti Terlampir');
        };
        img.src = originalDataUrl;
      } else {
        // PDF files
        setReceiptFile({
          name: file.name,
          type: file.type || 'application/pdf',
          dataUrl: originalDataUrl,
          size: file.size,
          uploadedAt: new Date().toISOString()
        });
        setReceiptStatus('Bukti Terlampir');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processReceiptFile(file);
    }
    e.target.value = '';
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingReceipt(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processReceiptFile(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIngredient) return;

    const newPurchaseData: Omit<Purchase, 'id'> = {
      date,
      ingredient: selectedIngredient,
      qty: Number(qty) || 1,
      unit,
      supplier: supplier.trim() || 'Supplier Umum',
      total: Number(total) || 0,
      receiptStatus: receiptFile ? 'Bukti File Terlampir' : receiptStatus,
      ...(receiptFile ? { receipt: receiptFile } : {})
    };

    onSavePurchase(newPurchaseData);

    setIsModalOpen(false);
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  const handleDownloadReceipt = (receipt: PurchaseReceipt) => {
    const a = document.createElement('a');
    a.href = receipt.dataUrl;
    a.download = receipt.name || 'Bukti_Pembelian';
    a.click();
  };

  const handlePeriodFilterPurchases = (startDate: string, endDate: string, isAll: boolean) => {
    if (isAll) {
      setDownloadFilteredPurchases(purchases);
      return;
    }
    const filtered = purchases.filter((p) => {
      if (!p.date) return false;
      if (startDate && p.date < startDate) return false;
      if (endDate && p.date > endDate) return false;
      return true;
    });
    setDownloadFilteredPurchases(filtered);
  };

  const filteredBiaya = downloadFilteredPurchases.reduce((sum, p) => sum + (Number(p.total) || 0), 0);
  const receiptCount = downloadFilteredPurchases.filter((p) => p.receipt && p.receipt.dataUrl).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>🛒</span> Catatan Pembelian Bahan
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Catatan pembelian terhubung langsung dengan master bahan baku, penambahan stok, dan arsip bukti pembayaran (JPG, JPEG, PNG, PDF).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setDownloadFilteredPurchases(purchases);
              setIsDownloadModalOpen(true);
            }}
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] border border-[#cbeedc] font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Download Laporan Pembelian Resmi (PDF / Excel) dengan pilihan periode tanggal"
          >
            <Download className="w-4 h-4 text-[#087443]" />
            <span>Download Laporan PDF</span>
          </button>
          <button
            onClick={handleOpenModal}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Catat Pembelian
          </button>
        </div>
      </div>

      {/* Purchases Table */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-800">Riwayat Pembelian Bahan Baku</h2>
            <p className="text-xs text-slate-500">Histori pengadaan bahan, nota bukti, dan penambahan stok gudang</p>
          </div>
          {purchases.length > 0 && onClearAllPurchases && (
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    'PERINGATAN: Apakah Anda yakin ingin MENGHAPUS SEMUA riwayat pembelian bahan?\n\n' +
                    'Semua catatan faktur pembelian dan bukti struk akan dihapus permanen.'
                  )
                ) {
                  onClearAllPurchases();
                }
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer border border-rose-200 transition-colors shadow-2xs"
              title="Hapus seluruh riwayat pembelian bahan"
            >
              <Trash2 className="w-4 h-4 text-rose-600" /> Hapus Semua Riwayat
            </button>
          )}
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden space-y-3">
          {purchases.length > 0 ? (
            purchases.map((p) => (
              <div
                key={p.id}
                className="p-4 rounded-2xl bg-[#fbfdfc] border border-slate-200/80 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-500 tabular-nums">{fmtDate(p.date)}</p>
                    <h3 className="font-bold text-sm text-slate-900 mt-0.5 leading-snug">{p.ingredient}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">{p.supplier}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-extrabold text-sm text-slate-900 tabular-nums block">
                      {rupiah(p.total)}
                    </span>
                    <span className="text-xs font-bold text-[#087443] tabular-nums">
                      {p.qty} {p.unit}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  {p.receipt ? (
                    <button
                      type="button"
                      onClick={() => setPreviewReceipt({ receipt: p.receipt!, purchase: p })}
                      className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#e9f8f0] text-[#087443] border border-[#cbeedc] hover:bg-[#d8f2e4] cursor-pointer transition-colors"
                    >
                      {p.receipt.type.includes('pdf') ? (
                        <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      ) : (
                        <ImageIcon className="w-3.5 h-3.5 text-[#087443] shrink-0" />
                      )}
                      <span className="truncate max-w-[140px]">{p.receipt.name}</span>
                      <Eye className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> {p.receiptStatus || 'Tercatat'}
                    </span>
                  )}

                  <div className="flex items-center gap-1.5">
                    {p.receipt && (
                      <button
                        type="button"
                        onClick={() => handleDownloadReceipt(p.receipt!)}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-[#e9f8f0] hover:text-[#087443] text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        title="Unduh file bukti"
                      >
                        <Download className="w-3.5 h-3.5" /> Unduh
                      </button>
                    )}
                    {onDeletePurchase && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Hapus catatan pembelian ${p.ingredient} (Rp ${p.total?.toLocaleString()})?`)) {
                            onDeletePurchase(p.id);
                          }
                        }}
                        className="min-h-[44px] min-w-[44px] p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer flex items-center justify-center"
                        title="Hapus catatan pembelian ini"
                        aria-label="Hapus catatan pembelian ini"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-slate-400 text-xs">
              Belum ada catatan pembelian bahan.
            </div>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f7faf8] text-[10px] font-extrabold text-[#61736b] uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-3">Tanggal</th>
                <th className="py-3 px-3">Bahan Baku</th>
                <th className="py-3 px-3">Jumlah (Qty)</th>
                <th className="py-3 px-3">Satuan</th>
                <th className="py-3 px-3">Supplier / Toko</th>
                <th className="py-3 px-3">Total Biaya (Rp)</th>
                <th className="py-3 px-3">Bukti Pembelian</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {purchases.length > 0 ? (
                purchases.map((p) => (
                  <tr key={p.id} className="hover:bg-[#fbfdfc] transition-colors">
                    <td className="py-3 px-3 text-slate-600">{fmtDate(p.date)}</td>
                    <td className="py-3 px-3 font-bold text-slate-900">{p.ingredient}</td>
                    <td className="py-3 px-3 font-bold text-[#087443]">{p.qty}</td>
                    <td className="py-3 px-3 text-slate-600">{p.unit}</td>
                    <td className="py-3 px-3 text-slate-700">{p.supplier}</td>
                    <td className="py-3 px-3 font-bold text-slate-900">{rupiah(p.total)}</td>
                    <td className="py-3 px-3">
                      {p.receipt ? (
                        <button
                          type="button"
                          onClick={() => setPreviewReceipt({ receipt: p.receipt!, purchase: p })}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#e9f8f0] text-[#087443] border border-[#cbeedc] hover:bg-[#d8f2e4] cursor-pointer transition-colors"
                          title="Lihat file bukti pembelian"
                        >
                          {p.receipt.type.includes('pdf') ? (
                            <FileText className="w-3.5 h-3.5 text-rose-600" />
                          ) : (
                            <ImageIcon className="w-3.5 h-3.5 text-[#087443]" />
                          )}
                          <span className="truncate max-w-[120px]">{p.receipt.name}</span>
                          <Eye className="w-3 h-3 text-slate-400" />
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> {p.receiptStatus || 'Tercatat'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {p.receipt && (
                          <button
                            type="button"
                            onClick={() => handleDownloadReceipt(p.receipt!)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-[#e9f8f0] hover:text-[#087443] text-slate-600 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            title="Unduh file bukti"
                          >
                            <Download className="w-3 h-3" /> Unduh
                          </button>
                        )}
                        {onDeletePurchase && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Hapus catatan pembelian ${p.ingredient} (Rp ${p.total?.toLocaleString()})?`)) {
                                onDeletePurchase(p.id);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer border border-transparent hover:border-rose-200"
                            title="Hapus catatan pembelian ini"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Belum ada catatan pembelian bahan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Catat Pembelian Bahan */}
      {isModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
          className="fixed inset-0 bg-[#062c1d]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto animate-in fade-in"
        >
          <div className="w-full max-w-lg bg-white rounded-2xl p-6 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
              <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-[#087443]" /> Catat Pembelian Bahan
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="min-h-[44px] min-w-[44px] w-11 h-11 rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center font-bold text-sm cursor-pointer"
                aria-label="Tutup modal"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal Pembelian</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Supplier / Toko *</label>
                  <input
                    type="text"
                    required
                    value={supplier}
                    onChange={(e) => setSupplier(e.target.value)}
                    placeholder="e.g. Toko Berkah / Superindo"
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
              </div>

              <div>
                <IngredientSearchSelect
                  label="Pilih Bahan Baku"
                  required
                  ingredients={ingredients}
                  selectedIngredientName={selectedIngredient}
                  onSelectIngredient={(ingName, newUnit) => {
                    handleIngredientChange(ingName);
                    if (newUnit) setUnit(newUnit);
                  }}
                  placeholder="Ketik nama atau merek bahan baku..."
                  helperText="💡 Anda dapat langsung mengetik nama bahan untuk mencari cepat, atau klik panah untuk melihat daftar lengkap."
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
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Satuan</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Total Biaya Pembelian (Rp)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  required
                  value={total}
                  onChange={(e) => setTotal(Number(e.target.value))}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 outline-none focus:border-[#087443] font-bold text-[#087443] text-base sm:text-sm"
                />
              </div>

              {/* FITUR UPLOAD BUKTI PEMBELIAN (JPG, JPEG, PNG, PDF) */}
              <div className="pt-1">
                <label className="block font-bold text-slate-800 mb-1 flex items-center justify-between">
                  <span>Lampirkan Bukti Pembelian (Struk / Faktur / Nota)</span>
                  <span className="text-[10px] text-slate-400 font-normal">Format: JPG, JPEG, PNG, PDF</span>
                </label>

                {receiptFile ? (
                  <div className="p-3.5 rounded-2xl bg-[#f8faf9] border border-[#a3e3be] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {receiptFile.type.includes('pdf') ? (
                        <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0 font-bold text-xs">
                          PDF
                        </div>
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center p-1">
                          <img
                            src={receiptFile.dataUrl}
                            alt="Preview Struk"
                            className="max-w-full max-h-full w-auto h-auto object-contain block"
                          />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate text-xs">{receiptFile.name}</div>
                        <div className="text-[10px] text-slate-500">
                          {formatFileSize(receiptFile.size)} • Siap Disimpan
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs cursor-pointer"
                      >
                        Ganti File
                      </button>
                      <button
                        type="button"
                        onClick={() => setReceiptFile(null)}
                        className="min-h-[44px] min-w-[44px] p-2 rounded-xl text-rose-500 hover:bg-rose-50 cursor-pointer flex items-center justify-center"
                        title="Hapus Bukti"
                        aria-label="Hapus Bukti"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingReceipt(true);
                    }}
                    onDragLeave={() => setIsDraggingReceipt(false)}
                    onDrop={handleFileDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`p-4 border-2 border-dashed rounded-2xl text-center cursor-pointer transition-all flex flex-col items-center justify-center ${
                      isDraggingReceipt
                        ? 'border-[#087443] bg-[#e9f8f0]'
                        : 'border-slate-300 hover:border-[#087443] hover:bg-[#fbfdfc] bg-[#fbfdfc]'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#e9f8f0] text-[#087443] flex items-center justify-center mb-1.5">
                      <Upload className="w-4 h-4" />
                    </div>
                    <div className="font-bold text-slate-800 text-xs">
                      Tarik &amp; letakkan file bukti ke sini, atau <span className="text-[#087443] underline">Pilih File</span>
                    </div>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      Mendukung file foto kwitansi (JPG, JPEG, PNG) atau dokumen PDF (Maks. 8MB)
                    </span>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg, image/jpg, image/png, application/pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Status Verifikasi Bukti</label>
                <select
                  value={receiptStatus}
                  onChange={(e) => setReceiptStatus(e.target.value)}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                >
                  <option value="Faktur Resmi Lengkap">Faktur Resmi Lengkap</option>
                  <option value="Nota Stempel Toko">Nota Stempel Toko</option>
                  <option value="Tersimpan di Google Drive">Tersimpan di Google Drive</option>
                  <option value="Menunggu Verifikasi Nota">Menunggu Verifikasi Nota</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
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
                  <FileCheck className="w-4 h-4" /> Simpan Pembelian &amp; Bukti
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Pratinjau Bukti Pembelian */}
      {previewReceipt && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewReceipt(null);
          }}
          className="fixed inset-0 bg-[#062c1d]/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
        >
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-[#fbfdfc]">
              <div className="flex items-center gap-2.5 min-w-0">
                {previewReceipt.receipt.type.includes('pdf') ? (
                  <FileText className="w-5 h-5 text-rose-600 shrink-0" />
                ) : (
                  <ImageIcon className="w-5 h-5 text-[#087443] shrink-0" />
                )}
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 text-sm truncate">
                    {previewReceipt.receipt.name}
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate">
                    Bahan: {previewReceipt.purchase.ingredient} • {rupiah(previewReceipt.purchase.total)} • {previewReceipt.purchase.supplier}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadReceipt(previewReceipt.receipt)}
                  className="min-h-[44px] px-3 py-1.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Unduh
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewReceipt(null)}
                  className="min-h-[44px] min-w-[44px] w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center font-bold cursor-pointer"
                  aria-label="Tutup pratinjau"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Content Preview */}
            <div className="p-4 overflow-y-auto flex-1 flex items-center justify-center bg-slate-50 min-h-[300px]">
              {previewReceipt.receipt.type.includes('pdf') ? (
                <div className="w-full h-[550px] flex flex-col items-center justify-center">
                  <iframe
                    src={previewReceipt.receipt.dataUrl}
                    title="Pratinjau Dokumen PDF Bukti Pembelian"
                    className="w-full h-full rounded-xl border border-slate-200 bg-white"
                  />
                  <div className="mt-3 text-center">
                    <a
                      href={previewReceipt.receipt.dataUrl}
                      download={previewReceipt.receipt.name}
                      className="text-xs text-[#087443] hover:underline font-bold inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> Klik di sini jika PDF tidak tampil di browser
                    </a>
                  </div>
                </div>
              ) : (
                <div className="max-w-full max-h-[550px] flex items-center justify-center">
                  <img
                    src={previewReceipt.receipt.dataUrl}
                    alt="Bukti Pembelian"
                    className="max-h-[500px] w-auto object-contain rounded-xl shadow-xs border border-slate-200 bg-white"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Filter Periode Download Laporan Pembelian */}
      <ReportPeriodModal
        isOpen={isDownloadModalOpen}
        onClose={() => setIsDownloadModalOpen(false)}
        title="Download Laporan Pembelian (PDF)"
        subtitle="Pilih periode tanggal pengadaan. Seluruh foto bukti nota/struk yang diunggah akan otomatis dilampirkan ke dalam dokumen PDF."
        totalAllRecords={purchases.length}
        filteredCount={downloadFilteredPurchases.length}
        summaryText={`Total Belanja: ${rupiah(filteredBiaya)} (${downloadFilteredPurchases.length} Transaksi)${receiptCount > 0 ? ` • ${receiptCount} Foto Bukti Nota Terlampir` : ''}`}
        onFilterChange={handlePeriodFilterPurchases}
        onDownloadPDF={async (periodLabel) => {
          await exportPurchasesPDF(downloadFilteredPurchases, periodLabel, companyProfile);
        }}
        onDownloadExcel={(periodLabel) => {
          exportPurchasesExcel(downloadFilteredPurchases, periodLabel, companyProfile);
        }}
      />
    </div>
  );
};
