import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { Product, NavPage } from '../types';
import { downloadCSV, downloadExcel } from '../utils/formatters';
import {
  Download,
  CheckCircle2,
  AlertCircle,
  Upload,
  FileSpreadsheet,
  Trash2,
  ArrowRight,
  Sparkles,
  Info
} from 'lucide-react';

interface ProductImportViewProps {
  products: Product[];
  onImportProducts: (newProducts: Product[]) => void;
  onNavigate: (page: NavPage) => void;
}

const SAMPLE_PRODUCTS_DATA: Partial<Product>[] = [
  {
    no: 1,
    name: 'Ayam Panggang Bumbu Rempah',
    code: 'ABH-007',
    category: 'Fresh',
    categoryCode: 'FSH',
    subCategory: 'Lauk Utama',
    unit: 'porsi',
    formula: 'FR-07',
    pack: 'Lunch Box Sekat 4',
    shelf: 1
  },
  {
    no: 2,
    name: 'Nugget Ikan Dori Organik',
    code: 'ABH-008',
    category: 'Frozen/Snack',
    categoryCode: 'FZN',
    subCategory: 'Snack Beku',
    unit: 'pack',
    formula: 'FR-08',
    pack: 'Standing Pouch Seal',
    shelf: 60
  },
  {
    no: 3,
    name: 'Sup Ayam Ginseng Herbal',
    code: 'ABH-009',
    category: 'Fresh',
    categoryCode: 'FSH',
    subCategory: 'Sup & Kuah',
    unit: 'bowl',
    formula: 'FR-09',
    pack: 'Paper Bowl 650ml',
    shelf: 1
  },
  {
    no: 4,
    name: 'Bakso Sapi Urat Sehat',
    code: 'ABH-010',
    category: 'Frozen/Snack',
    categoryCode: 'FZN',
    subCategory: 'Olahan Daging Beku',
    unit: 'pack',
    formula: 'FR-10',
    pack: 'Vacuum Pack 500g',
    shelf: 90
  }
];

export const ProductImportView: React.FC<ProductImportViewProps> = ({
  products,
  onImportProducts,
  onNavigate
}) => {
  const [previewData, setPreviewData] = useState<Partial<Product>[]>([]);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'warn' | 'error'; text: string } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [importSuccessCount, setImportSuccessCount] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDownloadExcelTemplate = () => {
    const headers = [
      'No.',
      'Nama Produk Yang Dibuat',
      'KODE PRODUK',
      'KATEGORI',
      'KODE KATEGORI',
      'SUB KATEGORI',
      'SATUAN',
      'KODE FORMULA',
      'KEMASAN',
      'SHELF LIFE (HARI)'
    ];
    const sampleRows = [
      [1, 'Ayam Panggang Bumbu Rempah', 'ABH-007', 'Fresh', 'FSH', 'Lauk Utama', 'porsi', 'FR-07', 'Lunch Box Sekat 4', 1],
      [2, 'Nugget Ikan Dori Organik', 'ABH-008', 'Frozen/Snack', 'FZN', 'Snack Beku', 'pack', 'FR-08', 'Standing Pouch Seal', 60],
      [3, 'Sup Ayam Herbal', 'PRD-009', 'Fresh', 'FSH', 'Sup & Kuah', 'bowl', 'FR-09', 'Paper Bowl 650ml', 1]
    ];
    downloadExcel('Template_Import_Produk_MinSora', headers, sampleRows, 'Master_Produk');
  };

  const handleDownloadCSVTemplate = () => {
    const headers = [
      'No.',
      'Nama Produk Yang Dibuat',
      'KODE PRODUK',
      'KATEGORI',
      'KODE KATEGORI',
      'SUB KATEGORI',
      'SATUAN',
      'KODE FORMULA',
      'KEMASAN',
      'SHELF LIFE (HARI)'
    ];
    const sampleRows = [
      [1, 'Ayam Panggang Bumbu Rempah', 'PRD-007', 'Fresh', 'FSH', 'Lauk Utama', 'porsi', 'FR-07', 'Lunch Box Sekat 4', 1],
      [2, 'Nugget Ikan Dori Organik', 'PRD-008', 'Frozen/Snack', 'FZN', 'Snack Beku', 'pack', 'FR-08', 'Standing Pouch Seal', 60]
    ];
    downloadCSV('Template_Import_Produk_MinSora', headers, sampleRows);
  };

  const loadSampleData = () => {
    setPreviewData(SAMPLE_PRODUCTS_DATA);
    setFileName('contoh_data_produk_minsora.xlsx');
    setFileSize('14.2 KB');
    setImportSuccessCount(null);
    setStatusMessage({
      type: 'ok',
      text: `Contoh data berhasil dimuat (${SAMPLE_PRODUCTS_DATA.length} produk siap diimport). Klik "Import ke Master Produk" untuk memproses.`
    });
  };

  const processFile = async (file: File) => {
    setFileName(file.name);
    setFileSize(`${(file.size / 1024).toFixed(1)} KB`);
    setImportSuccessCount(null);
    setStatusMessage(null);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        setStatusMessage({ type: 'error', text: 'File spreadsheet tidak memiliki sheet yang dapat dibaca.' });
        return;
      }

      const worksheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as (string | number | undefined)[][];

      if (!rawRows || rawRows.length < 2) {
        setStatusMessage({ type: 'error', text: 'File kosong atau hanya memiliki 1 baris header.' });
        return;
      }

      // Find header row (the first non-empty row)
      let headerRowIndex = 0;
      for (let i = 0; i < Math.min(rawRows.length, 5); i++) {
        const row = rawRows[i];
        if (row && row.some((cell) => cell !== undefined && cell !== null && String(cell).trim().length > 0)) {
          headerRowIndex = i;
          break;
        }
      }

      const headerRow = rawRows[headerRowIndex].map((c) => String(c || '').trim().toLowerCase());

      // Helper to find column index by keyword
      const findColIdx = (keywords: string[]) => {
        return headerRow.findIndex((h) => keywords.some((k) => h.includes(k)));
      };

      const nameIdx = findColIdx(['nama produk', 'nama', 'product', 'item']);
      const codeIdx = findColIdx(['kode produk', 'kode', 'code', 'sku']);
      const catIdx = findColIdx(['kategori', 'category']);
      const catCodeIdx = findColIdx(['kode kategori', 'kat kode', 'cat code']);
      const subCatIdx = findColIdx(['sub kategori', 'subkategori', 'sub']);
      const unitIdx = findColIdx(['satuan', 'unit', 'uom']);
      const formulaIdx = findColIdx(['formula', 'resep', 'kode formula']);
      const packIdx = findColIdx(['kemasan', 'packaging', 'pack']);
      const shelfIdx = findColIdx(['shelf', 'simpan', 'hari', 'masa', 'ed']);
      const noIdx = findColIdx(['no', 'nomor', '#']);

      const parsed: Partial<Product>[] = [];

      for (let r = headerRowIndex + 1; r < rawRows.length; r++) {
        const row = rawRows[r];
        if (!row || row.length === 0) continue;

        // Extract values
        const getVal = (idx: number, fallback = '') => {
          if (idx >= 0 && row[idx] !== undefined && row[idx] !== null) {
            return String(row[idx]).trim();
          }
          return fallback;
        };

        const getNum = (idx: number, fallback = 1) => {
          if (idx >= 0 && row[idx] !== undefined && row[idx] !== null) {
            const num = Number(row[idx]);
            return isNaN(num) ? fallback : num;
          }
          return fallback;
        };

        // If name column is found, use it; otherwise fallback to col 1 or col 0
        let name = nameIdx >= 0 ? getVal(nameIdx) : getVal(1) || getVal(0);
        if (!name) continue;

        let code = codeIdx >= 0 ? getVal(codeIdx) : getVal(2);
        if (!code) {
          code = `ABH-${String(r).padStart(3, '0')}`;
        }

        let category = catIdx >= 0 ? getVal(catIdx, 'Fresh') : getVal(3, 'Fresh');
        let categoryCode = catCodeIdx >= 0 ? getVal(catCodeIdx) : getVal(4);
        if (!categoryCode) {
          categoryCode = category.toLowerCase().includes('froz') ? 'FZN' : 'FSH';
        }

        let subCategory = subCatIdx >= 0 ? getVal(subCatIdx, 'Lauk Utama') : getVal(5, 'Lauk Utama');
        let unit = unitIdx >= 0 ? getVal(unitIdx, 'porsi') : getVal(6, 'porsi');
        let formula = formulaIdx >= 0 ? getVal(formulaIdx, 'FR-01') : getVal(7, 'FR-01');
        let pack = packIdx >= 0 ? getVal(packIdx, 'Lunch Box Sekat 4') : getVal(8, 'Lunch Box Sekat 4');
        let shelf = shelfIdx >= 0 ? getNum(shelfIdx, 1) : getNum(9, 1);
        let no = noIdx >= 0 ? getNum(noIdx, parsed.length + 1) : parsed.length + 1;

        parsed.push({
          no,
          name,
          code,
          category,
          categoryCode,
          subCategory,
          unit,
          formula,
          pack,
          shelf
        });
      }

      if (parsed.length === 0) {
        setStatusMessage({
          type: 'warn',
          text: 'Tidak ada baris data produk valid yang ditemukan dalam file. Pastikan baris data memiliki Nama Produk.'
        });
      } else {
        setPreviewData(parsed);
        setStatusMessage({
          type: 'ok',
          text: `File "${file.name}" berhasil dibaca! Ditemukan ${parsed.length} data produk siap diimport.`
        });
      }
    } catch (err) {
      console.error('File parsing error:', err);
      setStatusMessage({
        type: 'error',
        text: 'Gagal memproses file. Pastikan file berformat Excel (.xlsx, .xls) atau CSV (.csv) yang valid.'
      });
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleRemoveRow = (index: number) => {
    setPreviewData((prev) => prev.filter((_, i) => i !== index));
  };

  const handleExecuteImport = () => {
    if (previewData.length === 0) return;

    const merged = [...products];
    let addedCount = 0;
    let updatedCount = 0;

    previewData.forEach((item, idx) => {
      const existingIdx = merged.findIndex((p) => p.code.toLowerCase() === item.code?.toLowerCase());
      const fullProd: Product = {
        id: existingIdx >= 0 ? merged[existingIdx].id : Date.now() + idx,
        no: Number(item.no) || merged.length + 1,
        name: item.name || 'Produk Baru',
        code: item.code || `ABH-${Date.now()}`,
        category: item.category || 'Fresh',
        categoryCode: item.categoryCode || 'FSH',
        subCategory: item.subCategory || 'Lauk Utama',
        unit: item.unit || 'porsi',
        formula: item.formula || 'FR-01',
        pack: item.pack || 'Lunch Box Sekat 4',
        group: item.category || 'Fresh',
        shelf: Number(item.shelf) || 1
      };

      if (existingIdx >= 0) {
        merged[existingIdx] = fullProd;
        updatedCount++;
      } else {
        merged.push(fullProd);
        addedCount++;
      }
    });

    onImportProducts(merged);
    setImportSuccessCount(previewData.length);
    setStatusMessage({
      type: 'ok',
      text: `Alhamdulillah! Berhasil mengimpor ${previewData.length} produk (${addedCount} baru, ${updatedCount} diperbarui). Data telah tersimpan di Master Produk.`
    });
    setPreviewData([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-2 rounded-xl bg-emerald-50 text-[#087443]">
              <FileSpreadsheet className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Import Master Produk
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            Unggah berkas spreadsheet Excel (.xlsx, .xls) atau CSV untuk menambahkan atau memperbarui katalog produk olahan usaha secara massal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl overflow-hidden shadow-xs border border-[#cbeedc]">
            <button
              onClick={handleDownloadExcelTemplate}
              title="Download Template Excel"
              className="min-h-[44px] px-3 py-2 bg-[#087443] hover:bg-[#065b34] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Template Excel (.xlsx)
            </button>
            <button
              onClick={handleDownloadCSVTemplate}
              title="Download Template CSV"
              className="min-h-[44px] px-3 py-2 bg-[#0a8c52] hover:bg-[#087443] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border-l border-emerald-600"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          </div>

          <button
            onClick={loadSampleData}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold border border-amber-200/80 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600" /> Contoh Data
          </button>

          <button
            onClick={() => onNavigate('products')}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
          >
            Ke Daftar Produk
          </button>
        </div>
      </div>

      {/* Success Banner when import done */}
      {importSuccessCount !== null && (
        <div className="p-4 rounded-2xl bg-[#e9f8f0] border border-[#cbeedc] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#087443] text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#087443]">Import Selesai!</h3>
              <p className="text-xs text-[#065b34]">
                Total {importSuccessCount} produk telah berhasil disinkronkan ke Master Produk Si SJPH.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('products')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#087443] hover:bg-[#065b34] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-xs"
          >
            Buka Daftar Produk <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Upload Zone & Instructions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Upload Dropzone */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-800 mb-2">Unggah File Spreadsheet</h2>
            <p className="text-xs text-slate-500 mb-4">
              Tarik dan lepaskan file Excel atau CSV Anda ke area di bawah ini, atau klik tombol pilih file.
            </p>

            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center ${
                isDragging
                  ? 'border-[#087443] bg-emerald-50/70 scale-[1.01]'
                  : 'border-slate-300 hover:border-[#087443] bg-slate-50/70 hover:bg-emerald-50/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileInputChange}
                className="hidden"
              />

              <div className="w-14 h-14 rounded-2xl bg-white shadow-xs border border-slate-200 flex items-center justify-center text-[#087443] mb-3">
                <Upload className="w-7 h-7 animate-bounce" />
              </div>

              <h3 className="text-sm font-bold text-slate-800 mb-1">
                {fileName ? fileName : 'Pilih file Excel atau CSV'}
              </h3>
              <p className="text-xs text-slate-400 max-w-sm mb-3">
                {fileName
                  ? `Ukuran: ${fileSize} — Klik untuk mengganti file`
                  : 'Mendukung format .xlsx, .xls, dan .csv dengan pemisah koma atau titik-koma.'}
              </p>

              <span className="px-4 py-2 rounded-xl bg-[#087443] text-white text-xs font-bold shadow-xs hover:bg-[#065b34] transition-colors">
                Browse Komputer
              </span>
            </div>
          </div>

          {/* Quick info note */}
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-start gap-2.5 text-[11px] text-slate-500">
            <Info className="w-4 h-4 text-[#087443] shrink-0 mt-0.5" />
            <span>
              <strong>Pembaruan Otomatis:</strong> Jika <em>KODE PRODUK</em> yang diunggah sudah ada di master data, spesifikasi produk akan diperbarui secara otomatis. Jika belum ada, produk baru akan ditambahkan.
            </span>
          </div>
        </div>

        {/* Guidance Column */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
          <h2 className="text-base font-extrabold text-slate-800">Panduan Kolom Template</h2>
          <div className="space-y-2.5 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start gap-2">
              <span className="font-black text-[#087443] w-5">1.</span>
              <div>
                <strong className="text-slate-800">Nama Produk Yang Dibuat</strong>
                <p className="text-[11px] text-slate-500">Nama resmi olahan (cth: Ayam Suwir Balado)</p>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start gap-2">
              <span className="font-black text-[#087443] w-5">2.</span>
              <div>
                <strong className="text-slate-800">KODE PRODUK</strong>
                <p className="text-[11px] text-slate-500">Format standar unik: ABH-001 s/d ABH-999</p>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start gap-2">
              <span className="font-black text-[#087443] w-5">3.</span>
              <div>
                <strong className="text-slate-800">KATEGORI &amp; KODE</strong>
                <p className="text-[11px] text-slate-500">Fresh (FSH) atau Frozen/Snack (FZN)</p>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start gap-2">
              <span className="font-black text-[#087443] w-5">4.</span>
              <div>
                <strong className="text-slate-800">KODE FORMULA &amp; KEMASAN</strong>
                <p className="text-[11px] text-slate-500">Cth: FR-01 dan Lunch Box Sekat 4</p>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start gap-2">
              <span className="font-black text-[#087443] w-5">5.</span>
              <div>
                <strong className="text-slate-800">SHELF LIFE (HARI)</strong>
                <p className="text-[11px] text-slate-500">Cth: 1 hari untuk Fresh, 60-90 hari untuk Frozen</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Status banner */}
      {statusMessage && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center gap-3 shadow-xs ${
            statusMessage.type === 'ok'
              ? 'bg-[#e9f8f0] text-[#087443] border border-[#cbeedc]'
              : statusMessage.type === 'warn'
              ? 'bg-amber-50 text-amber-800 border border-amber-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {statusMessage.type === 'ok' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-[#087443]" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 text-amber-600" />
          )}
          <span className="leading-relaxed">{statusMessage.text}</span>
        </div>
      )}

      {/* Live Preview Table */}
      {previewData.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/50">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-slate-900">
                  Pratinjau Data Produk ({previewData.length} baris)
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                  Siap Diimport
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Periksa kesesuaian kolom sebelum data ditambahkan ke Master Produk.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setPreviewData([])}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition-colors cursor-pointer"
              >
                Batalkan
              </button>
              <button
                onClick={handleExecuteImport}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065b34] text-white text-xs font-extrabold shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" /> Import ke Master Produk Sekarang
              </button>
            </div>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden divide-y divide-slate-100">
            {previewData.map((item, idx) => (
              <div key={idx} className="p-4 space-y-2.5 bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold text-slate-400">#{item.no || idx + 1}</span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 font-mono font-bold text-slate-700 text-[11px]">
                        {item.code}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.category?.toLowerCase().includes('fresh')
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-cyan-100 text-cyan-800'
                        }`}
                      >
                        {item.category} ({item.categoryCode || 'FSH'})
                      </span>
                    </div>
                    <h4 className="font-extrabold text-sm text-slate-900 mt-1">{item.name}</h4>
                  </div>
                  <button
                    onClick={() => handleRemoveRow(idx)}
                    title="Hapus baris ini dari pratinjau"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50/80 p-3 rounded-xl border border-slate-100">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Sub Kategori</span>
                    <span className="font-semibold text-slate-700">{item.subCategory}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Satuan / Formula</span>
                    <span className="font-semibold text-slate-700">{item.unit} • <span className="font-mono">{item.formula}</span></span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Kemasan</span>
                    <span className="font-semibold text-slate-700">{item.pack}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Shelf Life</span>
                    <span className="font-bold text-slate-900">{item.shelf} hari</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4 w-12 text-center">No</th>
                  <th className="py-3 px-4">Nama Produk</th>
                  <th className="py-3 px-4">Kode Produk</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Sub Kategori</th>
                  <th className="py-3 px-4">Satuan</th>
                  <th className="py-3 px-4">Formula</th>
                  <th className="py-3 px-4">Kemasan</th>
                  <th className="py-3 px-4 text-center">Shelf Life</th>
                  <th className="py-3 px-4 text-center w-12">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewData.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 text-center text-slate-400 font-medium">
                      {item.no || idx + 1}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {item.name}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 font-mono font-bold text-slate-700 text-[11px]">
                        {item.code}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.category?.toLowerCase().includes('fresh')
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-cyan-100 text-cyan-800'
                        }`}
                      >
                        {item.category} ({item.categoryCode || 'FSH'})
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {item.subCategory}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {item.unit}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {item.formula}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {item.pack}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="font-bold text-slate-800">
                        {item.shelf} hari
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => handleRemoveRow(idx)}
                        title="Hapus baris ini dari pratinjau"
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3">
            <button
              onClick={handleExecuteImport}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065b34] text-white text-xs font-extrabold shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" /> Import {previewData.length} Produk ke Master Data
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
