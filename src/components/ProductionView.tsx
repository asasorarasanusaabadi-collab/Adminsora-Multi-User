import React, { useState, useMemo, useEffect } from 'react';
import { Product, Ingredient, ProductionBatch, CompanyProfile } from '../types';
import { fmtDate, today, generateBatchCode, calculateED } from '../utils/formatters';
import { Factory, Printer, Save, RotateCcw, Trash2, Download, AlertTriangle, CheckCircle2, X, Sliders, Eye, Check, Sparkles, Layers, Plus, Wheat } from 'lucide-react';
import { ReportPeriodModal } from './ReportPeriodModal';
import { exportProductionPDF, exportProductionExcel } from '../utils/exportTemplates';
import { ProductSearchSelect } from './ProductSearchSelect';
import { IngredientSearchSelect } from './IngredientSearchSelect';
import {
  LabelPrintModal,
  LabelStickerPreview,
  LABEL_SIZE_OPTIONS,
  LabelSizeOption,
  PrintLabelData,
  printLabelWindow,
  exportLabelPDF,
  FontSizePreset,
  FONT_SIZE_PRESETS,
  LabelFontFamily
} from './LabelPrintModal';

export interface ProductionUsedMaterial {
  ingredientId: number;
  ingredientName: string;
  qtyUsed: number;
  unit: string;
}

interface ProductionMaterialRow {
  rowId: string;
  ingredientId: number;
  qtyTotal: number;
  qtyPerUnit: number;
}

interface ProductionViewProps {
  products: Product[];
  ingredients?: Ingredient[];
  productions: ProductionBatch[];
  companyProfile?: CompanyProfile;
  businessName?: string;
  onSaveProduction: (
    batch: Omit<ProductionBatch, 'id'>,
    usedMaterials?: ProductionUsedMaterial[]
  ) => void;
  onDeleteProduction?: (target: ProductionBatch | number | string) => void | Promise<void>;
  onClearAllProductions?: () => void | Promise<void>;
}

export const ProductionView: React.FC<ProductionViewProps> = ({
  products,
  ingredients = [],
  productions,
  companyProfile,
  businessName,
  onSaveProduction,
  onDeleteProduction,
  onClearAllProductions
}) => {
  const resolvedCompanyName = companyProfile?.name?.trim() || businessName?.trim() || 'Usaha Saya';
  const [selectedProductId, setSelectedProductId] = useState<number>(products[0]?.id || 1);
  const [qty, setQty] = useState<number>(40);
  const [prodDate, setProdDate] = useState<string>(today());
  const [buyer, setBuyer] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [usedRows, setUsedRows] = useState<ProductionMaterialRow[]>([]);
  const [pickerIngName, setPickerIngName] = useState<string>('');
  const [pickerQty, setPickerQty] = useState<string>('1');

  // Download PDF modal state
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [downloadFilteredProductions, setDownloadFilteredProductions] = useState<ProductionBatch[]>(productions);

  // Deletion modals state
  const [batchToDelete, setBatchToDelete] = useState<ProductionBatch | null>(null);
  const [isClearAllModalOpen, setIsClearAllModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (toastMessage) {
      const t = setTimeout(() => setToastMessage(null), 3500);
      return () => clearTimeout(t);
    }
  }, [toastMessage]);

  const selectedProduct = useMemo(() => {
    return products.find((p) => p.id === Number(selectedProductId)) || products[0];
  }, [products, selectedProductId]);

  const roundStock3 = (val: number) => Math.round(val * 1000) / 1000;

  // Load saved ingredient recipe for selected product if available
  const loadedRecipeProductRef = React.useRef<number | null>(null);
  useEffect(() => {
    if (!selectedProduct || ingredients.length === 0) {
      if (!selectedProduct) setUsedRows([]);
      return;
    }
    const isSameProduct = loadedRecipeProductRef.current === selectedProduct.id;
    if (isSameProduct && usedRows.length > 0) return;

    try {
      const raw = localStorage.getItem(`minsora_prod_recipe_v1_${selectedProduct.id}`);
      if (!raw) {
        if (!isSameProduct) {
          setUsedRows([]);
          loadedRecipeProductRef.current = selectedProduct.id;
        }
        return;
      }
      const parsed = JSON.parse(raw) as Array<{ ingredientId: number; qtyPerUnit: number }>;
      if (!Array.isArray(parsed)) {
        if (!isSameProduct) {
          setUsedRows([]);
          loadedRecipeProductRef.current = selectedProduct.id;
        }
        return;
      }
      const validIds = new Set(ingredients.map((i) => i.id));
      const initialQty = Math.max(1, Number(qty) || 1);
      setUsedRows(
        parsed
          .filter((r) => validIds.has(r.ingredientId) && Number(r.qtyPerUnit) > 0)
          .map((r, idx) => ({
            rowId: `mat_${r.ingredientId}_${idx}`,
            ingredientId: r.ingredientId,
            qtyPerUnit: Number(r.qtyPerUnit),
            qtyTotal: roundStock3(Number(r.qtyPerUnit) * initialQty)
          }))
      );
      loadedRecipeProductRef.current = selectedProduct.id;
    } catch {
      if (!isSameProduct) {
        setUsedRows([]);
        loadedRecipeProductRef.current = selectedProduct.id;
      }
    }
    // Reload when selectedProduct or async ingredients load completes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProduct?.id, ingredients.length]);

  const handleQtyChange = (nextQtyRaw: number) => {
    const nextQty = Math.max(1, Number(nextQtyRaw) || 1);
    setQty(nextQty);
    setUsedRows((prev) =>
      prev.map((row) => ({
        ...row,
        qtyTotal: roundStock3(row.qtyPerUnit * nextQty)
      }))
    );
  };

  const handleAddUsedMaterial = (ingNameOverride?: string) => {
    const targetName = (ingNameOverride ?? pickerIngName).trim();
    if (!targetName) return;
    const ing = ingredients.find((i) => i.name.toLowerCase() === targetName.toLowerCase());
    if (!ing) return;
    const addAmt = Math.max(0, Number(pickerQty) || 0);
    const safeBatchQty = Math.max(1, Number(qty) || 1);
    setUsedRows((prev) => {
      const existing = prev.find((r) => r.ingredientId === ing.id);
      if (existing) {
        const nextTotal = roundStock3(existing.qtyTotal + addAmt);
        return prev.map((r) =>
          r.ingredientId === ing.id
            ? { ...r, qtyTotal: nextTotal, qtyPerUnit: nextTotal / safeBatchQty }
            : r
        );
      }
      return [
        ...prev,
        {
          rowId: `mat_${ing.id}_${Date.now()}`,
          ingredientId: ing.id,
          qtyTotal: roundStock3(addAmt),
          qtyPerUnit: addAmt / safeBatchQty
        }
      ];
    });
    setPickerIngName('');
    setPickerQty('1');
  };

  const handleUpdateMaterialQty = (rowId: string, nextTotalRaw: string) => {
    const nextTotal = Math.max(0, Number(nextTotalRaw) || 0);
    const safeBatchQty = Math.max(1, Number(qty) || 1);
    setUsedRows((prev) =>
      prev.map((r) =>
        r.rowId === rowId
          ? { ...r, qtyTotal: nextTotal, qtyPerUnit: nextTotal / safeBatchQty }
          : r
      )
    );
  };

  const handleRemoveMaterialRow = (rowId: string) => {
    setUsedRows((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const batchCode = useMemo(() => {
    return generateBatchCode(selectedProduct?.code || 'PRD', prodDate);
  }, [selectedProduct, prodDate]);

  const expiryDate = useMemo(() => {
    return calculateED(prodDate, selectedProduct?.shelf || 1);
  }, [prodDate, selectedProduct]);

  const handleReset = () => {
    setQty(40);
    setBuyer('');
    setNotes('');
    setProdDate(today());
    setUsedRows([]);
    setPickerIngName('');
    setPickerQty('1');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;

    // Also include any ingredient currently selected in the picker if user didn't click Tambah
    let effectiveRows = [...usedRows];
    if (pickerIngName.trim()) {
      const pendingIng = ingredients.find(
        (i) => i.name.toLowerCase() === pickerIngName.trim().toLowerCase()
      );
      const pendingAmt = Math.max(0, Number(pickerQty) || 0);
      if (pendingIng && pendingAmt > 0) {
        const safeBatchQty = Math.max(1, Number(qty) || 1);
        const already = effectiveRows.find((r) => r.ingredientId === pendingIng.id);
        if (!already) {
          effectiveRows.push({
            rowId: `mat_${pendingIng.id}_${Date.now()}`,
            ingredientId: pendingIng.id,
            qtyTotal: roundStock3(pendingAmt),
            qtyPerUnit: pendingAmt / safeBatchQty
          });
        }
      }
    }

    const materialsPayload: ProductionUsedMaterial[] = effectiveRows
      .filter((r) => r.qtyTotal > 0)
      .map((r) => {
        const ing = ingredients.find((i) => i.id === r.ingredientId);
        return {
          ingredientId: r.ingredientId,
          ingredientName: ing?.name || 'Bahan Baku',
          qtyUsed: roundStock3(r.qtyTotal),
          unit: ing?.unit || 'unit'
        };
      });

    // Save recipe ratio per unit for next production of this product
    try {
      const safeBatchQty = Math.max(1, Number(qty) || 1);
      if (materialsPayload.length > 0) {
        const recipe = effectiveRows
          .filter((r) => r.qtyTotal > 0)
          .map((r) => ({
            ingredientId: r.ingredientId,
            qtyPerUnit: r.qtyTotal / safeBatchQty
          }));
        localStorage.setItem(
          `minsora_prod_recipe_v1_${selectedProduct.id}`,
          JSON.stringify(recipe)
        );
      }
    } catch {
      // ignore storage errors
    }

    onSaveProduction(
      {
        date: prodDate,
        productName: selectedProduct.name,
        productCode: selectedProduct.code,
        qty: Number(qty) || 1,
        batch: batchCode,
        ed: expiryDate,
        buyer: buyer.trim() || '',
        notes: notes.trim() || ''
      },
      materialsPayload
    );

    setToastMessage(
      materialsPayload.length > 0
        ? `Batch ${batchCode} disimpan & stok ${materialsPayload.length} bahan baku di Daftar Bahan otomatis berkurang.`
        : `Batch produksi ${batchCode} berhasil disimpan.`
    );
    setPickerIngName('');
    setPickerQty('1');
    setBuyer('');
    setNotes('');
  };

  // Label sizing & print modal state
  const [selectedLabelSizeId, setSelectedLabelSizeId] = useState<string>('2.5x5');
  const [selectedFontSizePreset, setSelectedFontSizePreset] = useState<FontSizePreset>('standard');
  const [selectedFontFamily, setSelectedFontFamily] = useState<LabelFontFamily>('modern-sans');
  const [labelOrientation, setLabelOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [previewZoom, setPreviewZoom] = useState<'actual' | 'zoom'>('zoom');
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [modalPrintData, setModalPrintData] = useState<PrintLabelData | null>(null);

  const activeLabelSize = useMemo(() => {
    return LABEL_SIZE_OPTIONS.find((s) => s.id === selectedLabelSizeId) || LABEL_SIZE_OPTIONS[0];
  }, [selectedLabelSizeId]);

  const currentLiveLabelData: PrintLabelData = useMemo(() => {
    return {
      productName: selectedProduct?.name || 'Produk',
      productCode: selectedProduct?.code || 'PRD',
      batch: batchCode,
      pack: selectedProduct?.pack || 'Lunch Box Sekat 4',
      prodDate: fmtDate(prodDate),
      ed: fmtDate(expiryDate),
      qty: Number(qty) || 1
    };
  }, [selectedProduct, batchCode, prodDate, expiryDate, qty]);

  const handleOpenPrintModalForCurrent = () => {
    setModalPrintData(currentLiveLabelData);
    setIsPrintModalOpen(true);
  };

  const handleDirectPrintCurrent = () => {
    printLabelWindow(currentLiveLabelData, activeLabelSize, Number(qty) || 1, {
      companyName: resolvedCompanyName,
      fontSizePreset: selectedFontSizePreset,
      fontFamily: selectedFontFamily,
      orientation: activeLabelSize.id === '10x15' ? labelOrientation : 'landscape'
    });
  };

  const handleDirectDownloadPdfCurrent = () => {
    exportLabelPDF(currentLiveLabelData, activeLabelSize, Number(qty) || 1, {
      companyName: resolvedCompanyName,
      fontSizePreset: selectedFontSizePreset,
      orientation: activeLabelSize.id === '10x15' ? labelOrientation : 'landscape'
    });
  };

  const handleOpenPrintModalForBatch = (p: ProductionBatch, matchedProd?: Product) => {
    setModalPrintData({
      productName: p.productName,
      productCode: p.productCode || matchedProd?.code || 'PRD',
      batch: p.batch,
      pack: matchedProd?.pack || 'Lunch Box Sekat 4',
      prodDate: fmtDate(p.date),
      ed: fmtDate(p.ed),
      qty: p.qty || 1
    });
    setIsPrintModalOpen(true);
  };

  const handlePeriodFilterProductions = (startDate: string, endDate: string, isAll: boolean) => {
    if (isAll) {
      setDownloadFilteredProductions(productions);
      return;
    }
    const filtered = productions.filter((p) => {
      if (!p.date) return false;
      if (startDate && p.date < startDate) return false;
      if (endDate && p.date > endDate) return false;
      return true;
    });
    setDownloadFilteredProductions(filtered);
  };

  const filteredPorsi = downloadFilteredProductions.reduce((sum, p) => sum + (Number(p.qty) || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>🏭</span> Produksi &amp; Nomor Batch
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Pilih produk; kode produk, nomor batch, tanggal kadaluarsa (ED), dan kemasan dibuat secara otomatis.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setDownloadFilteredProductions(productions);
            setIsDownloadModalOpen(true);
          }}
          className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] border border-[#cbeedc] font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer self-start sm:self-auto transition-colors"
          title="Download Laporan Produksi Resmi (PDF / Excel) dengan pilihan periode"
        >
          <Download className="w-4 h-4 text-[#087443]" />
          <span>Download Laporan PDF</span>
        </button>
      </div>

      {/* Grid: Form & Live Label Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Form Input */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-sm">
          <h2 className="text-base font-extrabold text-slate-800 mb-4">Input Produksi Baru</h2>

          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div>
              <ProductSearchSelect
                label="Pilih Produk"
                required
                products={products}
                selectedProductId={selectedProductId}
                onSelectProduct={(p) => setSelectedProductId(p.id)}
                placeholder="Ketik nama atau kode produk untuk mencari..."
                helperText="💡 Anda dapat langsung mengetik nama atau kode produk, atau klik panah untuk melihat daftar lengkap."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Jumlah Hasil Produksi (porsi/pack) *
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  required
                  value={qty}
                  onChange={(e) => handleQtyChange(Number(e.target.value))}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-3 text-base sm:text-xs outline-none focus:border-[#087443] font-bold text-slate-800"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Tanggal Produksi *</label>
                <input
                  type="date"
                  required
                  value={prodDate}
                  onChange={(e) => setProdDate(e.target.value)}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-3 text-base sm:text-xs outline-none focus:border-[#087443] text-slate-800"
                />
              </div>
            </div>

            {/* Pemakaian Bahan Baku (Otomatis Potong Stok Daftar Bahan) */}
            <div className="p-3.5 rounded-2xl bg-[#f7faf8] border border-[#dcebe2] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                    <Wheat className="w-3.5 h-3.5 text-[#087443]" />
                    Bahan Baku yang Digunakan (Pemakaian Stok)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Saat disimpan, stok bahan pada modul <b>Daftar Bahan</b> otomatis berkurang sesuai jumlah terpakai.
                  </p>
                </div>
                {usedRows.length > 0 && (
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#e9f8f0] text-[#087443] border border-[#cbeedc]">
                    {usedRows.length} bahan dipilih
                  </span>
                )}
              </div>

              {ingredients.length === 0 ? (
                <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                  Belum ada data di modul Daftar Bahan. Tambahkan bahan terlebih dahulu agar stok dapat dipotong otomatis.
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                    <div className="sm:col-span-7">
                      <IngredientSearchSelect
                        label="Pilih Bahan dari Daftar Bahan (Otomatis Ditambahkan)"
                        ingredients={ingredients}
                        selectedIngredientName={pickerIngName}
                        onSelectIngredient={(name) => {
                          const matched = ingredients.find(
                            (i) => i.name.toLowerCase() === name.trim().toLowerCase()
                          );
                          if (matched) {
                            handleAddUsedMaterial(matched.name);
                          } else {
                            setPickerIngName(name);
                          }
                        }}
                        placeholder="Cari & pilih bahan untuk langsung ditambahkan..."
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Jumlah Terpakai
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={pickerQty}
                        onChange={(e) => setPickerQty(e.target.value)}
                        placeholder="1"
                        className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl px-3 text-base sm:text-xs font-bold tabular-nums outline-none focus:border-[#087443]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="button"
                        onClick={() => handleAddUsedMaterial()}
                        disabled={!pickerIngName.trim()}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#087443] hover:bg-[#065e36] disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Tambah
                      </button>
                    </div>
                  </div>

                  {usedRows.length > 0 && (
                    <div className="space-y-2 pt-1">
                      {usedRows.map((row) => {
                        const ing = ingredients.find((i) => i.id === row.ingredientId);
                        if (!ing) return null;
                        const currentStock = Number(ing.stock) || 0;
                        const remaining = roundStock3(Math.max(0, currentStock - row.qtyTotal));
                        const isOverStock = row.qtyTotal > currentStock;
                        return (
                          <div
                            key={row.rowId}
                            className="p-2.5 rounded-xl bg-white border border-slate-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-bold text-slate-800 truncate">{ing.name}</p>
                              <p className="text-[11px] text-slate-500 tabular-nums">
                                Stok saat ini: <b>{currentStock} {ing.unit}</b> • Sisa setelah produksi:{' '}
                                <b className={isOverStock ? 'text-rose-600' : 'text-[#087443]'}>
                                  {remaining} {ing.unit}
                                </b>
                                {isOverStock && ' (Melebihi stok, akan menjadi 0)'}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <input
                                type="number"
                                step="any"
                                min="0"
                                value={row.qtyTotal}
                                onChange={(e) => handleUpdateMaterialQty(row.rowId, e.target.value)}
                                className="w-24 min-h-[38px] rounded-lg border border-slate-200 bg-[#fbfdfc] px-2.5 text-sm sm:text-xs font-bold tabular-nums text-right outline-none focus:border-[#087443]"
                              />
                              <span className="text-[11px] font-bold text-slate-500 min-w-[32px]">
                                {ing.unit}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveMaterialRow(row.rowId)}
                                aria-label={`Hapus bahan ${ing.name}`}
                                className="min-h-[38px] min-w-[38px] rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1.5">
                Tujuan Penjualan / Pembeli (Opsional)
              </label>
              <input
                type="text"
                value={buyer}
                onChange={(e) => setBuyer(e.target.value)}
                placeholder="e.g. Katering Sehat PT ABC / Event BUMN"
                className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-3 text-base sm:text-xs outline-none focus:border-[#087443] text-slate-800"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1.5">Catatan Produksi</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan batch produksi, QC rasa, atau suhu penyimpanan..."
                className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-3 text-base sm:text-xs outline-none focus:border-[#087443] text-slate-800"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Simpan Catatan Produksi
              </button>
            </div>
          </form>
        </div>

        {/* Right: Live Preview Label */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            {/* Header Preview & Actions */}
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-800 flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-[#087443]" /> Live Preview Label Produk
                </h2>
                <p className="text-[11px] text-slate-500">
                  Desain label stiker kemasan & barcode otomatis
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleOpenPrintModalForCurrent}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                  title="Buka dialog pengaturan cetak label"
                >
                  <Printer className="w-3.5 h-3.5" /> Cetak Label ({activeLabelSize.name})
                </button>
              </div>
            </div>

            {/* Pilihan Ukuran Label (Tabs) */}
            <div className="mb-3.5 bg-slate-50/90 p-2.5 rounded-2xl border border-slate-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold text-slate-600 uppercase tracking-wider flex items-center gap-1">
                  <Sliders className="w-3 h-3 text-[#087443]" /> Ukuran Stiker:
                </span>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/70 px-1.5 py-0.5 rounded-md">
                  {activeLabelSize.widthMm} × {activeLabelSize.heightMm} mm
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {LABEL_SIZE_OPTIONS.map((sizeOpt) => {
                  const isSelected = sizeOpt.id === selectedLabelSizeId;
                  return (
                    <button
                      key={sizeOpt.id}
                      type="button"
                      onClick={() => setSelectedLabelSizeId(sizeOpt.id)}
                      className={`min-h-[44px] px-2.5 py-2 rounded-xl text-left transition-all border cursor-pointer relative ${
                        isSelected
                          ? 'border-[#087443] bg-white text-[#087443] font-bold shadow-xs ring-1.5 ring-[#087443]/30'
                          : 'border-slate-200 bg-white/70 hover:bg-white text-slate-700 font-medium'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold">{sizeOpt.name}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#087443]" />}
                      </div>
                      <span className="text-[9px] text-slate-500 block truncate">
                        {sizeOpt.widthMm}×{sizeOpt.heightMm} mm {sizeOpt.isPopular ? '• Standar' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Posisi Cetak Khusus 10x15 */}
              {selectedLabelSizeId === '10x15' && (
                <div className="pt-2 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                  <span className="font-extrabold text-slate-700 flex items-center gap-1">
                    <span>🔄</span> Posisi Cetak:
                  </span>
                  <div className="inline-flex rounded-xl bg-white border border-slate-200 p-0.5">
                    <button
                      type="button"
                      onClick={() => setLabelOrientation('portrait')}
                      className={`min-h-[44px] sm:min-h-[34px] px-2.5 py-1 rounded-lg font-black cursor-pointer transition-colors ${
                        labelOrientation === 'portrait'
                          ? 'bg-[#087443] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ↕ Vertikal (Tegak)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLabelOrientation('landscape')}
                      className={`min-h-[44px] sm:min-h-[34px] px-2.5 py-1 rounded-lg font-black cursor-pointer transition-colors ${
                        labelOrientation === 'landscape'
                          ? 'bg-[#087443] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ↔ Horizontal
                    </button>
                  </div>
                </div>
              )}

              {/* Setting Font & Mode Tampilan */}
              <div className="pt-2 border-t border-slate-200/60 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-bold text-slate-600">Ukuran Font:</span>
                    <span className="text-[9px] font-extrabold text-emerald-700 bg-emerald-100/60 px-1 py-0.2 rounded">
                      {FONT_SIZE_PRESETS[selectedFontSizePreset].badge}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {(Object.keys(FONT_SIZE_PRESETS) as FontSizePreset[]).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setSelectedFontSizePreset(k)}
                        className={`min-h-[44px] sm:min-h-[34px] px-1 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer text-center ${
                          selectedFontSizePreset === k
                            ? 'bg-[#087443] text-white border-[#087443] shadow-2xs'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                        title={FONT_SIZE_PRESETS[k].description}
                      >
                        {k === 'compact' ? 'Kecil' : k === 'standard' ? 'Normal' : k === 'large' ? 'Besar' : 'XL'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-bold text-slate-600">Mode Tampilan:</span>
                  </div>
                  <div className="inline-flex w-full rounded-xl bg-white border border-slate-200 p-0.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setPreviewZoom('actual')}
                      className={`flex-1 min-h-[44px] sm:min-h-[34px] py-1 rounded-lg font-semibold cursor-pointer text-center ${
                        previewZoom === 'actual'
                          ? 'bg-[#087443] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Skala 1:1
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewZoom('zoom')}
                      className={`flex-1 min-h-[44px] sm:min-h-[34px] py-1 rounded-lg font-semibold cursor-pointer text-center ${
                        previewZoom === 'zoom'
                          ? 'bg-[#087443] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Zoom HD
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Label Card Container */}
            <div className="flex items-center justify-center p-3 bg-slate-100/70 rounded-2xl border border-slate-200/80 shadow-inner overflow-x-auto">
              <LabelStickerPreview
                data={currentLiveLabelData}
                activeSize={activeLabelSize}
                companyName={resolvedCompanyName}
                fontSizePreset={selectedFontSizePreset}
                fontFamily={selectedFontFamily}
                orientation={activeLabelSize.id === '10x15' ? labelOrientation : 'landscape'}
                zoomMode={previewZoom}
              />
            </div>
          </div>

          {/* Quick Print and Settings Info */}
          <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 text-center sm:text-left">
              Ukuran aktif: <b className="text-slate-800">{activeLabelSize.name}</b> ({activeLabelSize.widthMm}×{activeLabelSize.heightMm} mm)
            </span>
            <div className="flex items-center gap-1.5 w-full sm:w-auto flex-wrap">
              <button
                type="button"
                onClick={handleDirectPrintCurrent}
                className="flex-1 sm:flex-initial min-h-[44px] px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#087443] font-bold text-xs border border-emerald-200 cursor-pointer transition-colors flex items-center justify-center gap-1"
                title="Cetak langsung dengan ukuran aktif"
              >
                <Printer className="w-3.5 h-3.5" /> Cetak Cepat ({qty} Porsi)
              </button>
              <button
                type="button"
                onClick={handleDirectDownloadPdfCurrent}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-emerald-50 text-[#087443] font-bold text-xs border border-emerald-200 cursor-pointer transition-colors flex items-center justify-center gap-1"
                title={`Unduh label PDF ukuran ${activeLabelSize.widthMm}×${activeLabelSize.heightMm} mm`}
              >
                <Download className="w-3.5 h-3.5" /> PDF
              </button>
              <button
                type="button"
                onClick={handleOpenPrintModalForCurrent}
                className="flex-1 sm:flex-initial min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs border border-slate-200 cursor-pointer transition-colors flex items-center justify-center gap-1"
                title="Atur opsi cetak dan salinan lembar"
              >
                <Sliders className="w-3.5 h-3.5" /> Opsi Cetak
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* History Table */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-800">Riwayat Batch Produksi</h2>
            <p className="text-xs text-slate-500">Daftar rekaman batch produksi makanan & cetak label stiker halal</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setDownloadFilteredProductions(productions);
                setIsDownloadModalOpen(true);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] font-bold text-xs flex items-center gap-1.5 cursor-pointer border border-[#cbeedc] transition-colors shadow-2xs"
              title="Download Laporan PDF berdasarkan rentang tanggal"
            >
              <Download className="w-4 h-4 text-[#087443]" /> Download PDF
            </button>
            {productions.length > 0 && onClearAllProductions && (
              <button
                type="button"
                id="open-clear-all-productions-btn"
                onClick={() => setIsClearAllModalOpen(true)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer border border-rose-200 transition-colors shadow-2xs"
                title="Hapus seluruh riwayat batch produksi"
              >
                <Trash2 className="w-4 h-4 text-rose-600" /> Hapus Semua Riwayat
              </button>
            )}
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden space-y-3">
          {productions.length > 0 ? (
            productions.map((p) => {
              const matchedProd = products.find((prod) => prod.name === p.productName);
              return (
                <div
                  key={p._docId || p.batch || String(p.id)}
                  className="p-4 rounded-2xl bg-[#fbfdfc] border border-slate-200/80 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] text-slate-500 tabular-nums">{fmtDate(p.date)}</p>
                      <h3 className="font-bold text-sm text-slate-900 mt-0.5 leading-snug">{p.productName}</h3>
                      <p className="font-mono text-xs font-bold text-[#087443] mt-0.5">{p.batch}</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#e9f8f0] text-[#087443] tabular-nums shrink-0">
                      {p.qty} Porsi
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-2 border-t border-slate-100">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Kedaluwarsa (ED)</span>
                      <span className="font-bold text-rose-600 tabular-nums">{fmtDate(p.ed)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Tujuan / Pembeli</span>
                      <span className="font-medium text-slate-700 truncate block">{p.buyer || '-'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleOpenPrintModalForBatch(p, matchedProd)}
                      className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors border border-[#cbeedc]"
                    >
                      <Printer className="w-3.5 h-3.5" /> Cetak Label
                    </button>
                    {onDeleteProduction && (
                      <button
                        type="button"
                        onClick={() => setBatchToDelete(p)}
                        className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer transition-colors border border-rose-200"
                        title={`Hapus riwayat batch ${p.batch}`}
                        aria-label={`Hapus riwayat batch ${p.batch}`}
                      >
                        <Trash2 className="w-4 h-4 text-rose-600" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-8 text-center text-slate-400 text-xs">
              Belum ada catatan batch produksi.
            </div>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f7faf8] text-[10px] font-extrabold text-[#61736b] uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-3">Tanggal</th>
                <th className="py-3 px-3">Produk</th>
                <th className="py-3 px-3">Jumlah (Porsi)</th>
                <th className="py-3 px-3">Kode Batch</th>
                <th className="py-3 px-3">Kedaluwarsa (ED)</th>
                <th className="py-3 px-3">Tujuan / Pembeli</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {productions.length > 0 ? (
                productions.map((p) => {
                  const matchedProd = products.find((prod) => prod.name === p.productName);
                  return (
                    <tr key={p._docId || p.batch || String(p.id)} className="hover:bg-[#fbfdfc] transition-colors">
                      <td className="py-3 px-3 text-slate-600">{fmtDate(p.date)}</td>
                      <td className="py-3 px-3 font-bold text-slate-900">{p.productName}</td>
                      <td className="py-3 px-3 font-bold text-slate-800">{p.qty}</td>
                      <td className="py-3 px-3 font-mono font-bold text-[#087443]">{p.batch}</td>
                      <td className="py-3 px-3 font-semibold text-rose-600">{fmtDate(p.ed)}</td>
                      <td className="py-3 px-3 text-slate-600">{p.buyer || '-'}</td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenPrintModalForBatch(p, matchedProd)}
                            className="px-2.5 py-1 rounded-lg bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors border border-[#cbeedc]"
                            title="Cetak Label untuk batch ini"
                          >
                            <Printer className="w-3 h-3" /> Cetak
                          </button>
                          {onDeleteProduction && (
                            <button
                              type="button"
                              onClick={() => setBatchToDelete(p)}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors border border-rose-200"
                              title={`Hapus riwayat batch ${p.batch}`}
                            >
                              <Trash2 className="w-3 h-3 text-rose-600" /> Hapus
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    Belum ada catatan batch produksi.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Filter Periode Download Laporan Produksi */}
      <ReportPeriodModal
        isOpen={isDownloadModalOpen}
        onClose={() => setIsDownloadModalOpen(false)}
        title="Download Laporan Produksi (PDF)"
        subtitle="Pilih periode tanggal batch produksi makanan yang ingin dicetak ke laporan resmi."
        totalAllRecords={productions.length}
        filteredCount={downloadFilteredProductions.length}
        summaryText={`Total Volume: ${filteredPorsi.toLocaleString('id-ID')} Porsi (${downloadFilteredProductions.length} Batch Produksi)`}
        onFilterChange={handlePeriodFilterProductions}
        onDownloadPDF={(periodLabel) => {
          exportProductionPDF(downloadFilteredProductions, periodLabel, companyProfile);
        }}
        onDownloadExcel={(periodLabel) => {
          exportProductionExcel(downloadFilteredProductions, periodLabel, companyProfile);
        }}
      />

      {/* Modal Konfirmasi Hapus Satu Batch Produksi */}
      {batchToDelete && (
        <div
          id="delete-batch-modal"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150 relative">
            <button
              type="button"
              onClick={() => setBatchToDelete(null)}
              className="min-h-[44px] min-w-[44px] absolute top-3 right-3 text-slate-400 hover:text-slate-600 p-2 rounded-xl flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Tutup modal"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0 text-rose-600">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-slate-900">
                  Hapus Catatan Batch Produksi?
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Catatan ini akan dihapus permanen dari riwayat produksi dan database cloud.
                </p>

                <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Kode Batch:</span>
                    <span className="font-mono font-bold text-[#087443]">{batchToDelete.batch}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Nama Produk:</span>
                    <span className="font-bold text-slate-800">{batchToDelete.productName}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Tanggal Produksi:</span>
                    <span className="text-slate-700">{fmtDate(batchToDelete.date)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Jumlah:</span>
                    <span className="font-semibold text-slate-800">{batchToDelete.qty} Porsi</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setBatchToDelete(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold text-xs cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                id="confirm-delete-batch-btn"
                disabled={isDeleting}
                onClick={async () => {
                  if (onDeleteProduction && batchToDelete) {
                    try {
                      setIsDeleting(true);
                      await onDeleteProduction(batchToDelete);
                      setToastMessage(`Batch ${batchToDelete.batch} berhasil dihapus.`);
                      setBatchToDelete(null);
                    } catch (err) {
                      console.error('Gagal menghapus batch:', err);
                    } finally {
                      setIsDeleting(false);
                    }
                  }
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer transition-colors shadow-sm inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" /> {isDeleting ? 'Menghapus...' : 'Ya, Hapus Batch'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Semua Riwayat Produksi */}
      {isClearAllModalOpen && (
        <div
          id="clear-all-productions-modal"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150 relative">
            <button
              type="button"
              onClick={() => setIsClearAllModalOpen(false)}
              className="min-h-[44px] min-w-[44px] absolute top-3 right-3 text-slate-400 hover:text-slate-600 p-2 rounded-xl flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Tutup modal"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0 text-rose-600">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-slate-900">
                  Hapus Semua Riwayat Produksi?
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  PERINGATAN: Tindakan ini akan menghapus <strong>seluruh {productions.length} catatan</strong> nomor batch produksi secara permanen dari riwayat dan database cloud.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsClearAllModalOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold text-xs cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                id="confirm-clear-all-productions-btn"
                disabled={isDeleting}
                onClick={async () => {
                  if (onClearAllProductions) {
                    try {
                      setIsDeleting(true);
                      await onClearAllProductions();
                      setToastMessage('Seluruh riwayat batch produksi berhasil dikosongkan.');
                      setIsClearAllModalOpen(false);
                    } catch (err) {
                      console.error('Gagal mengosongkan riwayat produksi:', err);
                    } finally {
                      setIsDeleting(false);
                    }
                  }
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer transition-colors shadow-sm inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" /> {isDeleting ? 'Mengosongkan...' : 'Ya, Hapus Semua'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Dialog Cetak Label Interaktif */}
      {isPrintModalOpen && (
        <LabelPrintModal
          isOpen={isPrintModalOpen}
          onClose={() => setIsPrintModalOpen(false)}
          data={modalPrintData || currentLiveLabelData}
          companyProfile={companyProfile}
          businessName={resolvedCompanyName}
          initialSizeId={selectedLabelSizeId}
          initialFontSizePreset={selectedFontSizePreset}
          initialFontFamily={selectedFontFamily}
          initialOrientation={labelOrientation}
        />
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-24 md:bottom-5 right-4 sm:right-5 z-50 flex items-center gap-2 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg border border-slate-800 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
