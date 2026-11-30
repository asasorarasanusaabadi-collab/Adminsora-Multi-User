import React, { useState, useMemo } from 'react';
import { Product, Ingredient, HPPHistoryItem, CompanyProfile } from '../types';
import { rupiah, fmtDate, today } from '../utils/formatters';
import { Calculator, Plus, Trash2, Save, RotateCcw, Lightbulb, Download, CheckCircle2, FileText } from 'lucide-react';
import { generateHPPPDF } from '../utils/hppPdfGenerator';
import { ProductSearchSelect } from './ProductSearchSelect';

interface HPPIngredientRow {
  id: number;
  ingredientId: number;
  qty: number;
  price: number;
}

interface HPPViewProps {
  products: Product[];
  ingredients: Ingredient[];
  hppHistory: HPPHistoryItem[];
  companyProfile?: CompanyProfile;
  onSaveHPP: (item: Omit<HPPHistoryItem, 'id'>) => void;
  onClearHPPHistory: () => void;
}

export const HPPView: React.FC<HPPViewProps> = ({
  products,
  ingredients,
  hppHistory,
  companyProfile,
  onSaveHPP,
  onClearHPPHistory
}) => {
  const [selectedProductId, setSelectedProductId] = useState<number>(products[0]?.id || 0);
  const [hppDate, setHppDate] = useState<string>(today());
  const [batchQty, setBatchQty] = useState<number>(100);
  const [targetMargin, setTargetMargin] = useState<number>(30);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  // Dynamic ingredient rows
  const [rows, setRows] = useState<HPPIngredientRow[]>([]);

  // Overhead costs
  const [laborCost, setLaborCost] = useState<number>(0);
  const [packCost, setPackCost] = useState<number>(0);
  const [utilCost, setUtilCost] = useState<number>(0);
  const [ovhCost, setOvhCost] = useState<number>(0);

  const selectedProduct = useMemo(() => {
    return products.find((p) => p.id === Number(selectedProductId)) || products[0];
  }, [products, selectedProductId]);

  // Calculations
  const rawMaterialTotal = useMemo(() => {
    return rows.reduce((sum, r) => sum + (Number(r.qty) || 0) * (Number(r.price) || 0), 0);
  }, [rows]);

  const otherCostTotal = useMemo(() => {
    return (
      (Number(laborCost) || 0) +
      (Number(packCost) || 0) +
      (Number(utilCost) || 0) +
      (Number(ovhCost) || 0)
    );
  }, [laborCost, packCost, utilCost, ovhCost]);

  const grandTotal = rawMaterialTotal + otherCostTotal;
  const safeQty = Math.max(1, Number(batchQty) || 1);
  const hppPerUnit = grandTotal / safeQty;
  const safeMargin = Math.min(99, Math.max(0, Number(targetMargin) || 0));
  const sellingPrice = safeMargin < 100 ? hppPerUnit / (1 - safeMargin / 100) : hppPerUnit * 1.5;

  const handleAddRow = () => {
    if (ingredients.length === 0) {
      alert('Silakan daftarkan bahan baku di Master Bahan Baku terlebih dahulu.');
      return;
    }
    const firstIng = ingredients[0];
    setRows([
      ...rows,
      {
        id: Date.now(),
        ingredientId: firstIng.id,
        qty: 1,
        price: 0
      }
    ]);
  };

  const handleRemoveRow = (id: number) => {
    setRows(rows.filter((r) => r.id !== id));
  };

  const handleUpdateRow = (id: number, field: keyof HPPIngredientRow, value: number) => {
    setRows(
      rows.map((r) => {
        if (r.id === id) {
          return { ...r, [field]: value };
        }
        return r;
      })
    );
  };

  const handleReset = () => {
    setBatchQty(100);
    setTargetMargin(30);
    setLaborCost(0);
    setPackCost(0);
    setUtilCost(0);
    setOvhCost(0);
    setRows([]);
  };

  const handleSave = () => {
    if (!selectedProduct) return;
    onSaveHPP({
      date: hppDate,
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      qty: safeQty,
      total: grandTotal,
      unit: Math.round(hppPerUnit),
      margin: safeMargin,
      selling: Math.round(sellingPrice)
    });
  };

  const handleDownloadPDF = () => {
    if (!selectedProduct) return;
    generateHPPPDF({
      product: selectedProduct,
      hppDate,
      batchQty: safeQty,
      targetMargin: safeMargin,
      rows,
      ingredients,
      laborCost,
      packCost,
      utilCost,
      ovhCost,
      rawMaterialTotal,
      otherCostTotal,
      grandTotal,
      hppPerUnit,
      sellingPrice,
      companyProfile
    });
    setDownloadSuccess(true);
    setTimeout(() => setDownloadSuccess(false), 4000);
  };

  const handleDownloadSavedItemPDF = (item: HPPHistoryItem) => {
    const prod = products.find((p) => p.id === item.productId) || {
      id: item.productId,
      name: item.productName,
      code: 'ABH',
      category: 'Olahan Sehat',
      categoryCode: 'OSH',
      subCategory: 'Menu',
      unit: 'porsi',
      formula: 'FR-01',
      pack: 'Lunch Box Sekat 4',
      shelf: 1
    };

    const estOther = Math.round(item.total * 0.35);
    const estRaw = item.total - estOther;

    generateHPPPDF({
      product: prod,
      hppDate: item.date,
      batchQty: item.qty,
      targetMargin: item.margin,
      rows: rows.length > 0 ? rows : [{ id: 1, ingredientId: ingredients[0]?.id || 1, qty: 1, price: estRaw }],
      ingredients,
      laborCost: Math.round(estOther * 0.4),
      packCost: Math.round(estOther * 0.3),
      utilCost: Math.round(estOther * 0.18),
      ovhCost: Math.round(estOther * 0.12),
      rawMaterialTotal: estRaw,
      otherCostTotal: estOther,
      grandTotal: item.total,
      hppPerUnit: item.unit,
      sellingPrice: item.selling,
      companyProfile
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>🧮</span> Kalkulator HPP
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Hitung HPP produk dari bahan baku, tenaga kerja, kemasan, dan biaya overhead operasional.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleReset}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button
            onClick={handleDownloadPDF}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
            title="Download Dokumen Hasil Perhitungan HPP format PDF"
          >
            <Download className="w-3.5 h-3.5" /> Download PDF HPP
          </button>
          <button
            onClick={handleSave}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#f47b20] hover:bg-[#e06d17] text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Simpan HPP
          </button>
        </div>
      </div>

      {/* PDF Download Success Banner */}
      {downloadSuccess && (
        <div className="p-4 rounded-2xl bg-[#e9f8f0] border border-[#a3e3be] text-[#087443] flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[#087443] shrink-0" />
            <span className="text-xs sm:text-sm font-bold">
              Alhamdulillah! Formulir Lembar Kerja HPP &ldquo;{selectedProduct?.name}&rdquo; berhasil digenerate dan diunduh ke format PDF resmi.
            </span>
          </div>
          <button
            onClick={() => setDownloadSuccess(false)}
            className="min-h-[44px] px-2 text-xs font-bold text-[#087443] hover:underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Grid Two Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Input parameters */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-5 text-xs">
          {/* 1. Informasi Produk */}
          <div>
            <h2 className="text-sm font-extrabold text-slate-800 mb-2.5 flex items-center gap-1.5">
              <span>1.</span> Informasi Produk &amp; Batch
            </h2>
            <div className="space-y-3">
              <div>
                <ProductSearchSelect
                  label="Produk Target"
                  required
                  products={products}
                  selectedProductId={selectedProductId}
                  onSelectProduct={(p) => setSelectedProductId(p.id)}
                  placeholder="Ketik nama atau kode produk target..."
                  helperText="💡 Ketik nama/kode produk untuk pencarian cepat, atau pilih dari daftar."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal HPP</label>
                  <input
                    type="date"
                    value={hppDate}
                    onChange={(e) => setHppDate(e.target.value)}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Jumlah Batch (porsi)</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={batchQty}
                    onChange={(e) => setBatchQty(Number(e.target.value))}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Margin (%)</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    max="99"
                    value={targetMargin}
                    onChange={(e) => setTargetMargin(Number(e.target.value))}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-bold text-[#f47b20]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 2. Bahan Baku */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
                <span>2.</span> Rincian Bahan Baku
              </h2>
              <span className="font-bold text-[#087443] text-xs tabular-nums">
                Subtotal: {rupiah(rawMaterialTotal)}
              </span>
            </div>

            <div className="space-y-2.5">
              {rows.length > 0 ? (
                rows.map((row) => {
                  const currentIng = ingredients.find((i) => i.id === row.ingredientId);
                  const lineTotal = (row.qty || 0) * (row.price || 0);

                  return (
                    <div
                      key={row.id}
                      className="p-3 rounded-xl bg-[#fbfdfc] border border-slate-200/80 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end sm:items-center"
                    >
                      <div className="sm:col-span-5">
                        <label className="block text-[10px] text-slate-500 font-bold mb-1">Bahan</label>
                        <select
                          value={row.ingredientId}
                          onChange={(e) =>
                            handleUpdateRow(row.id, 'ingredientId', Number(e.target.value))
                          }
                          className="w-full min-h-[44px] bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-base sm:text-xs outline-none focus:border-[#087443]"
                        >
                          {ingredients.map((ing) => (
                            <option key={ing.id} value={ing.id}>
                              {ing.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 sm:contents gap-2.5">
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] text-slate-500 font-bold mb-1">
                            Qty ({currentIng?.unit || 'kg'})
                          </label>
                          <input
                            type="number"
                            inputMode="numeric"
                            step="0.1"
                            value={row.qty}
                            onChange={(e) => handleUpdateRow(row.id, 'qty', Number(e.target.value))}
                            className="w-full min-h-[44px] bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-base sm:text-xs font-bold outline-none focus:border-[#087443]"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label className="block text-[10px] text-slate-500 font-bold mb-1">
                            Harga Satuan
                          </label>
                          <input
                            type="number"
                            inputMode="numeric"
                            value={row.price}
                            onChange={(e) => handleUpdateRow(row.id, 'price', Number(e.target.value))}
                            className="w-full min-h-[44px] bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-base sm:text-xs outline-none focus:border-[#087443]"
                          />
                        </div>
                      </div>

                      <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2 pt-1 sm:pt-4 border-t sm:border-t-0 border-slate-100">
                        <span className="text-xs sm:text-[10px] font-bold text-slate-700 tabular-nums">
                          {rupiah(lineTotal)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(row.id)}
                          className="min-h-[44px] min-w-[44px] p-2 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer flex items-center justify-center"
                          title="Hapus baris"
                          aria-label="Hapus baris"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-5 text-center text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200 text-xs">
                  Belum ada bahan baku ditambahkan. Klik tombol &ldquo;＋ Tambah Bahan&rdquo; di bawah untuk menyusun resep HPP.
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleAddRow}
              className="mt-2.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] font-bold text-xs flex items-center gap-1.5 cursor-pointer border border-[#cbeedc]"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Bahan
            </button>
          </div>

          {/* 3. Biaya Produksi Lainnya */}
          <div>
            <h2 className="text-sm font-extrabold text-slate-800 mb-2.5 flex items-center gap-1.5">
              <span>3.</span> Biaya Produksi &amp; Overhead Lainnya
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Tenaga Kerja</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={laborCost}
                  onChange={(e) => setLaborCost(Number(e.target.value))}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Kemasan Box</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={packCost}
                  onChange={(e) => setPackCost(Number(e.target.value))}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Listrik / Gas</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={utilCost}
                  onChange={(e) => setUtilCost(Number(e.target.value))}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Overhead Lain</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={ovhCost}
                  onChange={(e) => setOvhCost(Number(e.target.value))}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Summary cards */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-3 sticky top-24">
            <h2 className="text-base font-extrabold text-slate-800 mb-2">Hasil Perhitungan HPP</h2>

            {/* Total Bahan Baku */}
            <div className="bg-[#e9f8f0] border border-[#c9ead9] rounded-2xl p-4">
              <span className="text-xs text-slate-600 block">Total Bahan Baku</span>
              <h3 className="text-xl sm:text-2xl font-black text-[#087443] mt-1">
                {rupiah(rawMaterialTotal)}
              </h3>
            </div>

            {/* Total Biaya Produksi */}
            <div className="bg-[#fff8ef] border border-[#f7d9b9] rounded-2xl p-4">
              <span className="text-xs text-slate-600 block">Total Biaya Produksi (Batch {safeQty})</span>
              <h3 className="text-xl sm:text-2xl font-black text-[#f47b20] mt-1">
                {rupiah(grandTotal)}
              </h3>
            </div>

            {/* HPP per Unit */}
            <div className="bg-[#f7faf8] border border-slate-200/80 rounded-2xl p-4">
              <span className="text-xs text-slate-600 block">HPP per Unit / Porsi</span>
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
                {rupiah(hppPerUnit)}
              </h3>
            </div>

            {/* Harga Jual Rekomendasi */}
            <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-4">
              <span className="text-xs text-emerald-800 font-bold block flex items-center justify-between">
                <span>Harga Jual Rekomendasi</span>
                <span className="bg-emerald-600 text-white text-[10px] px-2 py-0.5 rounded-full font-extrabold">
                  Margin {safeMargin}%
                </span>
              </span>
              <h3 className="text-2xl sm:text-3xl font-black text-[#087443] mt-1">
                {rupiah(sellingPrice)}
              </h3>
            </div>

            {/* Note alert */}
            <div className="p-3 rounded-xl bg-[#f4fbf7] border-l-4 border-l-[#087443] flex items-start gap-2.5 text-xs text-slate-700">
              <Lightbulb className="w-4 h-4 text-[#087443] shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold text-slate-900">Analisis Margin</strong>
                <small className="text-[11px] text-slate-600 block mt-0.5">
                  Dengan HPP {rupiah(hppPerUnit)} dan target margin {safeMargin}%, laba kotor yang didapat per porsi adalah {rupiah(sellingPrice - hppPerUnit)}.
                </small>
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <button
                onClick={handleDownloadPDF}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" /> Download Formulir HPP (PDF)
              </button>
              <button
                onClick={handleSave}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white hover:bg-amber-50 text-[#f47b20] border border-[#f47b20] font-bold text-xs shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Save className="w-4 h-4" /> Simpan Hasil ke Riwayat
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* History Table */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-800">Riwayat Perhitungan HPP</h2>
            <p className="text-xs text-slate-400">Data HPP yang pernah disimpan dan siap dicetak ulang ke PDF.</p>
          </div>
          {hppHistory.length > 0 && (
            <button
              onClick={() => {
                if (window.confirm('Apakah Anda yakin ingin menghapus seluruh riwayat perhitungan HPP?')) {
                  onClearHPPHistory();
                }
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 font-bold text-xs transition-colors cursor-pointer"
            >
              Hapus Riwayat
            </button>
          )}
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden space-y-3">
          {hppHistory.length > 0 ? (
            hppHistory.map((h) => (
              <div
                key={h.id}
                className="p-4 rounded-2xl bg-[#fbfdfc] border border-slate-200/80 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-500 tabular-nums">{fmtDate(h.date)}</p>
                    <h3 className="font-bold text-sm text-slate-900 mt-0.5 leading-snug">{h.productName}</h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-50 text-[#f47b20] border border-amber-200 shrink-0 tabular-nums">
                    Margin {h.margin}%
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Batch Qty</span>
                    <span className="font-semibold text-slate-700 tabular-nums">{h.qty} porsi</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Total Biaya</span>
                    <span className="font-semibold text-slate-700 tabular-nums">{rupiah(h.total)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">HPP / Unit</span>
                    <span className="font-bold text-[#087443] tabular-nums">{rupiah(h.unit)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Harga Jual Rekomendasi</span>
                    <span className="font-extrabold text-slate-900 tabular-nums">{rupiah(h.selling)}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <button
                    onClick={() => handleDownloadSavedItemPDF(h)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors border border-[#cbeedc]"
                  >
                    <Download className="w-3.5 h-3.5" /> Unduh PDF Lembar Kerja HPP
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-slate-400 text-xs">
              Belum ada riwayat perhitungan HPP.
            </div>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f7faf8] text-[10px] font-extrabold text-[#61736b] uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-3">Tanggal</th>
                <th className="py-3 px-3">Produk</th>
                <th className="py-3 px-3">Batch Qty</th>
                <th className="py-3 px-3">Total Biaya</th>
                <th className="py-3 px-3">HPP / Unit</th>
                <th className="py-3 px-3">Margin</th>
                <th className="py-3 px-3">Harga Jual Rekomendasi</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hppHistory.length > 0 ? (
                hppHistory.map((h) => (
                  <tr key={h.id} className="hover:bg-[#fbfdfc] transition-colors">
                    <td className="py-3 px-3 text-slate-600">{fmtDate(h.date)}</td>
                    <td className="py-3 px-3 font-bold text-slate-900">{h.productName}</td>
                    <td className="py-3 px-3 font-medium text-slate-700">{h.qty} porsi</td>
                    <td className="py-3 px-3 text-slate-700">{rupiah(h.total)}</td>
                    <td className="py-3 px-3 font-bold text-[#087443]">{rupiah(h.unit)}</td>
                    <td className="py-3 px-3 text-[#f47b20] font-bold">{h.margin}%</td>
                    <td className="py-3 px-3 font-extrabold text-slate-900">{rupiah(h.selling)}</td>
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => handleDownloadSavedItemPDF(h)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors border border-[#cbeedc]"
                        title="Download PDF Lembar Kerja HPP ini"
                      >
                        <Download className="w-3 h-3" /> Unduh PDF
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Belum ada riwayat perhitungan HPP.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
