import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { Ingredient, HalalStatus, NavPage } from '../types';
import { downloadCSV, downloadExcel } from '../utils/formatters';
import {
  Download,
  CheckCircle2,
  AlertCircle,
  Upload,
  Wheat,
  Trash2,
  ArrowRight,
  Sparkles,
  Info,
  ShieldCheck
} from 'lucide-react';

interface IngredientImportViewProps {
  ingredients: Ingredient[];
  onImportIngredients: (newIngredients: Ingredient[], mode?: 'replace' | 'append') => void;
  onNavigate: (page: NavPage) => void;
}

const SAMPLE_INGREDIENTS_DATA: Partial<Ingredient>[] = [
  {
    name: 'Bawang Merah Kupas Segar',
    brand: 'Brebes Super Premium',
    producer: 'Koperasi Tani Brebes Berkah',
    stock: 25,
    unit: 'kg',
    cert: 'ID33110000123450924',
    valid: '2026-12-31',
    status: 'Aman'
  },
  {
    name: 'Cabai Merah Keriting',
    brand: 'Lokal Garut Organik',
    producer: 'Kelompok Tani Gunung Wayang',
    stock: 18,
    unit: 'kg',
    cert: 'ID32110000654321123',
    valid: '2026-10-31',
    status: 'Aman'
  },
  {
    name: 'Daging Ayam Fillet Dada Halal',
    brand: 'Broiler Segar Berkah',
    producer: 'RPHU Berkah Unggas Utama',
    stock: 50,
    unit: 'kg',
    cert: 'ID31210000987650424',
    valid: '2026-08-15',
    status: 'Aman'
  },
  {
    name: 'Kecap Manis Tradisional',
    brand: 'Sari Sedap Halal',
    producer: 'PT. Sedap Rasa Sejahtera',
    stock: 12,
    unit: 'botol',
    cert: 'ID00110000432110523',
    valid: '2026-05-20',
    status: 'Aman'
  },
  {
    name: 'Minyak Goreng Kelapa Sawit',
    brand: 'Sawit Murni Emas',
    producer: 'PT. Agro Sawit Gemilang',
    stock: 30,
    unit: 'liter',
    cert: 'ID00410000321450624',
    valid: '2026-11-30',
    status: 'Aman'
  }
];

export const IngredientImportView: React.FC<IngredientImportViewProps> = ({
  ingredients,
  onImportIngredients,
  onNavigate
}) => {
  const [previewData, setPreviewData] = useState<Partial<Ingredient>[]>([]);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'warn' | 'error'; text: string } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [importSuccessCount, setImportSuccessCount] = useState<number | null>(null);
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDownloadExcelTemplate = () => {
    const headers = [
      'No',
      'Nama Bahan',
      'Merek',
      'Produsen',
      'Stok',
      'Satuan',
      'Sertifikat Halal',
      'Valid s/d (YYYY-MM-DD)',
      'Status (Aman / Butuh Dokumen / Kritis)'
    ];
    const sampleRows = [
      [1, 'Bawang Merah Kupas Segar', 'Brebes Super', 'Koperasi Tani Brebes', 25, 'kg', 'ID33110000123450924', '2026-12-31', 'Aman'],
      [2, 'Cabai Merah Keriting', 'Lokal Garut', 'Kelompok Tani Garut', 18, 'kg', 'ID32110000654321123', '2026-10-31', 'Aman'],
      [3, 'Daging Ayam Fillet', 'Berkah Unggas', 'RPHU Berkah Unggas', 50, 'kg', 'ID31210000987650424', '2026-08-15', 'Aman']
    ];
    downloadExcel('Template_Import_Bahan_Halal_MinSora', headers, sampleRows, 'Master_Bahan');
  };

  const handleDownloadCSVTemplate = () => {
    const headers = [
      'Nama Bahan',
      'Merek',
      'Produsen',
      'Stok',
      'Satuan',
      'Sertifikat Halal',
      'Valid s/d',
      'Status'
    ];
    const sampleRows = [
      ['Bawang Merah Kupas Segar', 'Brebes Super', 'Koperasi Tani Brebes', 25, 'kg', 'ID33110000123450924', '2026-12-31', 'Aman'],
      ['Cabai Merah Keriting', 'Lokal Garut', 'Kelompok Tani Garut', 18, 'kg', 'ID32110000654321123', '2026-10-31', 'Aman']
    ];
    downloadCSV('Template_Import_Bahan_Halal_MinSora', headers, sampleRows);
  };

  const loadSampleData = () => {
    setPreviewData(SAMPLE_INGREDIENTS_DATA);
    setFileName('contoh_data_bahan_halal.xlsx');
    setFileSize('12.8 KB');
    setImportSuccessCount(null);
    setStatusMessage({
      type: 'ok',
      text: `Contoh data bahan halal berhasil dimuat (${SAMPLE_INGREDIENTS_DATA.length} item). Klik "Import ke Master Bahan" untuk menyimpan.`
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

      // Detect header row
      let headerRowIndex = 0;
      for (let i = 0; i < Math.min(rawRows.length, 5); i++) {
        const row = rawRows[i];
        if (row && row.some((cell) => cell !== undefined && cell !== null && String(cell).trim().length > 0)) {
          headerRowIndex = i;
          break;
        }
      }

      const headerRow = rawRows[headerRowIndex].map((c) => String(c || '').trim().toLowerCase());

      const findColIdx = (keywords: string[]) => {
        return headerRow.findIndex((h) => keywords.some((k) => h.includes(k)));
      };

      const nameIdx = findColIdx(['nama bahan', 'nama', 'bahan', 'item', 'material']);
      const brandIdx = findColIdx(['merek', 'brand', 'merk']);
      const producerIdx = findColIdx(['produsen', 'pabrik', 'supplier', 'vendor', 'penyedia']);
      const stockIdx = findColIdx(['stok', 'stock', 'jumlah', 'qty']);
      const unitIdx = findColIdx(['satuan', 'unit', 'uom']);
      const certIdx = findColIdx(['sertifikat', 'halal', 'cert', 'nomor halal', 'sh']);
      const validIdx = findColIdx(['valid', 'berlaku', 'expired', 'kadaluarsa', 'exp']);
      const statusIdx = findColIdx(['status', 'kepatuhan']);

      const parsed: Partial<Ingredient>[] = [];

      for (let r = headerRowIndex + 1; r < rawRows.length; r++) {
        const row = rawRows[r];
        if (!row || row.length === 0) continue;

        const getVal = (idx: number, fallback = '') => {
          if (idx >= 0 && row[idx] !== undefined && row[idx] !== null) {
            return String(row[idx]).trim();
          }
          return fallback;
        };

        const getNum = (idx: number, fallback = 0) => {
          if (idx >= 0 && row[idx] !== undefined && row[idx] !== null) {
            const num = Number(row[idx]);
            return isNaN(num) ? fallback : num;
          }
          return fallback;
        };

        // Determine name
        let name = nameIdx >= 0 ? getVal(nameIdx) : getVal(1) || getVal(0);
        if (!name) continue;

        let brand = brandIdx >= 0 ? getVal(brandIdx, 'Lokal') : getVal(1, 'Lokal');
        let producer = producerIdx >= 0 ? getVal(producerIdx, 'Supplier Terpercaya') : getVal(2, 'Supplier Terpercaya');
        let stock = stockIdx >= 0 ? getNum(stockIdx, 10) : getNum(3, 10);
        let unit = unitIdx >= 0 ? getVal(unitIdx, 'kg') : getVal(4, 'kg');
        let cert = certIdx >= 0 ? getVal(certIdx, 'ID0099000000') : getVal(5, 'ID0099000000');
        let valid = validIdx >= 0 ? getVal(validIdx, '2026-12-31') : getVal(6, '2026-12-31');

        // Clean date if excel timestamp or number
        if (typeof valid === 'number' || !isNaN(Number(valid)) && Number(valid) > 40000) {
          try {
            const excelDate = new Date(Math.round((Number(valid) - 25569) * 86400 * 1000));
            valid = excelDate.toISOString().slice(0, 10);
          } catch {
            valid = '2026-12-31';
          }
        }

        // Clean status
        let rawStatus = statusIdx >= 0 ? getVal(statusIdx, 'Aman') : getVal(7, 'Aman');
        let status: HalalStatus = 'Aman';
        if (rawStatus.toLowerCase().includes('kritis') || rawStatus.toLowerCase().includes('tidak') || rawStatus.toLowerCase().includes('habis')) {
          status = 'Kritis';
        } else if (rawStatus.toLowerCase().includes('dokumen') || rawStatus.toLowerCase().includes('butuh') || rawStatus.toLowerCase().includes('pending')) {
          status = 'Butuh Dokumen';
        }

        parsed.push({
          name,
          brand,
          producer,
          stock,
          unit,
          cert,
          valid,
          status
        });
      }

      if (parsed.length === 0) {
        setStatusMessage({
          type: 'warn',
          text: 'Tidak ada baris data bahan yang valid dalam file. Pastikan kolom Nama Bahan terisi.'
        });
      } else {
        setPreviewData(parsed);
        setStatusMessage({
          type: 'ok',
          text: `File "${file.name}" berhasil dibaca! Ditemukan ${parsed.length} data bahan baku halal siap diimport.`
        });
      }
    } catch (err) {
      console.error('File parsing error in IngredientImport:', err);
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

    if (importMode === 'replace') {
      const finalItems: Ingredient[] = previewData.map((item, idx) => ({
        id: Date.now() + idx + 1,
        name: item.name?.trim() || `Bahan Baku #${idx + 1}`,
        brand: item.brand?.trim() || 'Lokal',
        producer: item.producer?.trim() || 'Supplier Terpercaya',
        stock: Number(item.stock) || 0,
        unit: item.unit?.trim() || 'kg',
        cert: item.cert?.trim() || 'ID0099000000',
        valid: item.valid || '2026-12-31',
        status: item.status || 'Aman'
      }));

      onImportIngredients(finalItems, 'replace');
      setImportSuccessCount(finalItems.length);
      setStatusMessage({
        type: 'ok',
        text: `Alhamdulillah! Berhasil menyimpan ${finalItems.length} bahan baku halal (Mode Ganti Total). Jumlah bahan di sistem kini persis ${finalItems.length} bahan sesuai file yang diunggah.`
      });
    } else {
      const merged = [...ingredients];
      let addedCount = 0;
      let updatedCount = 0;

      previewData.forEach((item, idx) => {
        const existingIdx = merged.findIndex(
          (ing) =>
            ing.name.trim().toLowerCase() === item.name?.trim().toLowerCase() &&
            ing.brand.trim().toLowerCase() === item.brand?.trim().toLowerCase()
        );

        const fullIng: Ingredient = {
          id: existingIdx >= 0 ? merged[existingIdx].id : Date.now() + idx + 1,
          name: item.name?.trim() || 'Bahan Baku Baru',
          brand: item.brand?.trim() || 'Lokal',
          producer: item.producer?.trim() || 'Supplier Terpercaya',
          stock: Number(item.stock) || 0,
          unit: item.unit?.trim() || 'kg',
          cert: item.cert?.trim() || 'ID0099000000',
          valid: item.valid || '2026-12-31',
          status: item.status || 'Aman'
        };

        if (existingIdx >= 0) {
          merged[existingIdx] = fullIng;
          updatedCount++;
        } else {
          merged.push(fullIng);
          addedCount++;
        }
      });

      onImportIngredients(merged, 'append');
      setImportSuccessCount(previewData.length);
      setStatusMessage({
        type: 'ok',
        text: `Alhamdulillah! Berhasil mengimpor ${previewData.length} bahan baku halal (${addedCount} baru, ${updatedCount} diperbarui). Total bahan saat ini: ${merged.length}.`
      });
    }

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
              <Wheat className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Import Bahan Baku &amp; Halal
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            Unggah berkas spreadsheet Excel (.xlsx, .xls) atau CSV untuk memperbarui daftar bahan baku, stok, dan nomor sertifikat halal BPJPH/MUI.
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
            onClick={() => onNavigate('ingredients')}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
          >
            Ke Daftar Bahan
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
              <h3 className="text-sm font-bold text-[#087443]">Import Berhasil!</h3>
              <p className="text-xs text-[#065b34]">
                Total {importSuccessCount} bahan baku halal telah ditambahkan / disinkronkan ke Master Bahan Si SJPH.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('ingredients')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#087443] hover:bg-[#065b34] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-xs"
          >
            Buka Daftar Bahan <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Upload Zone & Instructions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Upload Dropzone */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-800 mb-2">Unggah File Bahan Spreadsheet</h2>
            <p className="text-xs text-slate-500 mb-4">
              Pilih atau seret berkas spreadsheet berisi master bahan baku halal usaha Anda.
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
                {fileName ? fileName : 'Pilih file Excel atau CSV Bahan'}
              </h3>
              <p className="text-xs text-slate-400 max-w-sm mb-3">
                {fileName
                  ? `Ukuran: ${fileSize} — Klik untuk mengganti file`
                  : 'Mendukung format .xlsx, .xls, dan .csv dengan header bahan baku.'}
              </p>

              <span className="px-4 py-2 rounded-xl bg-[#087443] text-white text-xs font-bold shadow-xs hover:bg-[#065b34] transition-colors">
                Browse Komputer
              </span>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex items-start gap-2.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-4 h-4 text-[#087443] shrink-0 mt-0.5" />
            <span>
              <strong>Validasi Kepatuhan Halal:</strong> Sistem akan memeriksa masa berlaku sertifikat halal bahan baku untuk mendeteksi tanggal kadaluarsa otomatis.
            </span>
          </div>
        </div>

        {/* Guidance Column */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
          <h2 className="text-base font-extrabold text-slate-800">Panduan Kolom Bahan Baku</h2>
          <div className="space-y-2.5 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start gap-2">
              <span className="font-black text-[#087443] w-5">1.</span>
              <div>
                <strong className="text-slate-800">Nama Bahan Baku</strong>
                <p className="text-[11px] text-slate-500">Nama material (cth: Daging Ayam Fillet, Bawang Merah)</p>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start gap-2">
              <span className="font-black text-[#087443] w-5">2.</span>
              <div>
                <strong className="text-slate-800">Merek &amp; Produsen</strong>
                <p className="text-[11px] text-slate-500">Merek dagang dan nama badan usaha / supplier</p>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start gap-2">
              <span className="font-black text-[#087443] w-5">3.</span>
              <div>
                <strong className="text-slate-800">Stok &amp; Satuan</strong>
                <p className="text-[11px] text-slate-500">Jumlah persediaan saat ini dan satuan (kg, liter, gram)</p>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start gap-2">
              <span className="font-black text-[#087443] w-5">4.</span>
              <div>
                <strong className="text-slate-800">Nomor Sertifikat Halal</strong>
                <p className="text-[11px] text-slate-500">Nomor sertifikat BPJPH/MUI (e.g. ID32110000...)</p>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start gap-2">
              <span className="font-black text-[#087443] w-5">5.</span>
              <div>
                <strong className="text-slate-800">Masa Berlaku &amp; Status</strong>
                <p className="text-[11px] text-slate-500">Format tanggal YYYY-MM-DD dan status: Aman, Butuh Dokumen, Kritis</p>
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
                  Pratinjau Bahan Baku ({previewData.length} item)
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                  Siap Diimport
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Pastikan nama bahan dan nomor sertifikat halal sudah sesuai sebelum disimpan ke master bahan.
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
                <CheckCircle2 className="w-4 h-4" /> Import ke Master Bahan Sekarang
              </button>
            </div>
          </div>

          {/* Mode Selector */}
          <div className="px-5 py-3.5 bg-emerald-50/60 border-b border-emerald-100/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#087443]" /> Metode Penyimpanan Hasil Upload:
              </span>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {importMode === 'replace'
                  ? `Mode Ganti Total: Jumlah master bahan akan menjadi persis ${previewData.length} bahan sesuai file (data lama tidak bertambah atau menumpuk).`
                  : `Mode Gabung: Menambahkan ${previewData.length} data baru ke ${ingredients.length} bahan yang sudah ada.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setImportMode('replace')}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  importMode === 'replace'
                    ? 'bg-[#087443] text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                Ganti Total ({previewData.length} Bahan)
              </button>
              <button
                type="button"
                onClick={() => setImportMode('append')}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  importMode === 'append'
                    ? 'bg-[#087443] text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                Gabung ({ingredients.length} + Baru)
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
                      <span className="text-[11px] font-bold text-slate-400">#{idx + 1}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          item.status === 'Aman'
                            ? 'bg-emerald-100 text-emerald-800'
                            : item.status === 'Butuh Dokumen'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {item.status || 'Aman'}
                      </span>
                    </div>
                    <h4 className="font-extrabold text-sm text-slate-900 mt-1">{item.name}</h4>
                    <p className="text-xs text-slate-500">
                      {item.brand} · {item.producer}
                    </p>
                  </div>
                  <button
                    onClick={() => handleRemoveRow(idx)}
                    title="Hapus baris dari pratinjau"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50/80 p-3 rounded-xl border border-slate-100">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Stok</span>
                    <span className="font-bold text-slate-900">{item.stock} {item.unit}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Berlaku s/d</span>
                    <span className="font-mono text-slate-700">{item.valid}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[10px] text-slate-400 block">No. Sertifikat Halal</span>
                    <span className="font-mono text-[11px] text-slate-800 break-all">{item.cert}</span>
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
                  <th className="py-3 px-4">Nama Bahan Baku</th>
                  <th className="py-3 px-4">Merek</th>
                  <th className="py-3 px-4">Produsen / Supplier</th>
                  <th className="py-3 px-4 text-center">Stok</th>
                  <th className="py-3 px-4">No. Sertifikat Halal</th>
                  <th className="py-3 px-4">Berlaku s/d</th>
                  <th className="py-3 px-4 text-center">Status Halal</th>
                  <th className="py-3 px-4 text-center w-12">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewData.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 text-center text-slate-400 font-medium">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {item.name}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {item.brand}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {item.producer}
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-slate-800">
                      {item.stock} {item.unit}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-700">
                      {item.cert}
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-mono text-[11px]">
                      {item.valid}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          item.status === 'Aman'
                            ? 'bg-emerald-100 text-emerald-800'
                            : item.status === 'Butuh Dokumen'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {item.status || 'Aman'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => handleRemoveRow(idx)}
                        title="Hapus baris dari pratinjau"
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
              <CheckCircle2 className="w-4 h-4" /> Import {previewData.length} Bahan ke Master Data
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
