import React, { useState } from 'react';
import { Ingredient, HalalStatus, CompanyProfile } from '../types';
import { fmtDate, downloadCSV } from '../utils/formatters';
import { exportIngredientsPDF, exportIngredientsExcel } from '../utils/exportTemplates';
import { Plus, Download, RefreshCw, Upload, Search, Edit2, Trash2, ShieldCheck, AlertTriangle, CheckCircle2, X, FileText, FileSpreadsheet, ChevronDown, Wheat } from 'lucide-react';
import { NavPage } from './Sidebar';

interface IngredientsViewProps {
  ingredients: Ingredient[];
  companyProfile?: CompanyProfile;
  onAddIngredient: (ingredient: Omit<Ingredient, 'id'>) => void;
  onUpdateIngredient: (ingredient: Ingredient) => void;
  onDeleteIngredient: (id: number) => void;
  onResetIngredients: () => void;
  onNavigate: (page: NavPage) => void;
}

export const IngredientsView: React.FC<IngredientsViewProps> = ({
  ingredients,
  companyProfile,
  onAddIngredient,
  onUpdateIngredient,
  onDeleteIngredient,
  onResetIngredients,
  onNavigate
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIng, setEditingIng] = useState<Ingredient | null>(null);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);

  // Reset confirmation & toast notification state
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formBrand, setFormBrand] = useState('');
  const [formProducer, setFormProducer] = useState('');
  const [formStock, setFormStock] = useState(10);
  const [formUnit, setFormUnit] = useState('kg');
  const [formCert, setFormCert] = useState('ID00');
  const [formValid, setFormValid] = useState('2026-12-31');
  const [formStatus, setFormStatus] = useState<HalalStatus>('Aman');

  const filtered = ingredients.filter((ing) => {
    const text = `${ing.name} ${ing.brand} ${ing.producer} ${ing.cert}`.toLowerCase();
    const matchesSearch = !searchTerm || text.includes(searchTerm.toLowerCase());
    const matchesStatus = !selectedStatus || ing.status === selectedStatus;
    return matchesSearch && matchesStatus;
  });

  const handleOpenAdd = () => {
    setEditingIng(null);
    setFormName('');
    setFormBrand('');
    setFormProducer('');
    setFormStock(10);
    setFormUnit('kg');
    setFormCert('ID00990000' + Math.floor(1000 + Math.random() * 9000));
    setFormValid('2026-12-31');
    setFormStatus('Aman');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (ing: Ingredient) => {
    setEditingIng(ing);
    setFormName(ing.name);
    setFormBrand(ing.brand);
    setFormProducer(ing.producer);
    setFormStock(ing.stock);
    setFormUnit(ing.unit);
    setFormCert(ing.cert);
    setFormValid(ing.valid);
    setFormStatus(ing.status);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    if (editingIng) {
      onUpdateIngredient({
        ...editingIng,
        name: formName.trim(),
        brand: formBrand.trim(),
        producer: formProducer.trim(),
        stock: Number(formStock) || 0,
        unit: formUnit.trim(),
        cert: formCert.trim(),
        valid: formValid,
        status: formStatus
      });
    } else {
      onAddIngredient({
        name: formName.trim(),
        brand: formBrand.trim(),
        producer: formProducer.trim(),
        stock: Number(formStock) || 0,
        unit: formUnit.trim(),
        cert: formCert.trim(),
        valid: formValid,
        status: formStatus
      });
    }
    setIsModalOpen(false);
  };

  const handleDownloadTemplate = () => {
    const headers = ['Nama Bahan', 'Merek', 'Produsen', 'Stok', 'Satuan', 'Sertifikat Halal', 'Valid s/d', 'Status'];
    const rows = ingredients.map((ing) => [
      ing.name,
      ing.brand,
      ing.producer,
      ing.stock,
      ing.unit,
      ing.cert,
      ing.valid,
      ing.status
    ]);
    const safeSlug = (companyProfile?.name || 'Usaha').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Usaha';
    downloadCSV(`Template_Master_Bahan_${safeSlug}`, headers, rows);
  };

  const handleConfirmReset = () => {
    setSearchTerm('');
    setSelectedStatus('');
    if (onResetIngredients) {
      onResetIngredients();
    }
    setShowResetConfirm(false);
    setResetMessage('Alhamdulillah! Seluruh data master bahan baku telah berhasil direset dan dikosongkan (0 bahan). Anda dapat mengunggah file baru.');
    setTimeout(() => {
      setResetMessage(null);
    }, 5000);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>🌾</span> Logistik &amp; Bahan Baku
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Daftar bahan baku, merek, produsen, stok, dan status sertifikasi halal SJPH.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onNavigate('ingredientImport')}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] font-bold text-xs border border-[#cbeedc] flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> Import Excel
          </button>

          {/* Modern Download Dropdown with PDF & Excel choices */}
          <div className="relative">
            <button
              onClick={() => setShowDownloadMenu((prev) => !prev)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#f47b20] hover:bg-[#e06d17] text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
              title="Download Daftar Bahan Baku (PDF / Excel)"
            >
              <Download className="w-3.5 h-3.5" /> Download Bahan <ChevronDown className="w-3 h-3 ml-0.5" />
            </button>

            {showDownloadMenu && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setShowDownloadMenu(false)}
                />
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-200/90 py-2 z-30 animate-in fade-in zoom-in-95">
                  <div className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-100 mb-1">
                    Format Unduhan Resmi
                  </div>
                  <button
                    onClick={() => {
                      exportIngredientsPDF(ingredients, companyProfile);
                      setShowDownloadMenu(false);
                    }}
                    className="w-full min-h-[44px] px-3 py-2 text-left hover:bg-emerald-50 text-slate-700 hover:text-[#087443] flex items-center gap-2.5 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold">Dokumen PDF Resmi (SJPH)</div>
                      <div className="text-[10px] text-slate-400">Template modern + Logo Usaha &amp; Tanda Tangan</div>
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      exportIngredientsExcel(ingredients, companyProfile);
                      setShowDownloadMenu(false);
                    }}
                    className="w-full min-h-[44px] px-3 py-2 text-left hover:bg-emerald-50 text-slate-700 hover:text-[#087443] flex items-center gap-2.5 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <div className="w-7 h-7 rounded-lg bg-emerald-100 text-[#087443] flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold">File Excel (.xlsx)</div>
                      <div className="text-[10px] text-slate-400">Spreadsheet daftar bahan halal &amp; nomor sertifikat</div>
                    </div>
                  </button>
                  <div className="border-t border-slate-100 my-1" />
                  <button
                    onClick={() => {
                      handleDownloadTemplate();
                      setShowDownloadMenu(false);
                    }}
                    className="w-full min-h-[44px] px-3 py-2 text-left hover:bg-slate-50 text-slate-600 flex items-center gap-2.5 text-xs cursor-pointer transition-colors"
                  >
                    <Download className="w-4 h-4 text-slate-400" />
                    <div>
                      <div className="font-medium text-slate-700">Template CSV Impor</div>
                      <div className="text-[10px] text-slate-400">Template baris bahan untuk upload massal</div>
                    </div>
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            onClick={() => setShowResetConfirm(true)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Reset Master Bahan Baku ke Pengaturan Awal"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reset
          </button>
          <button
            onClick={handleOpenAdd}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Tambah Bahan
          </button>
        </div>
      </div>

      {/* Reset Notification Banner */}
      {resetMessage && (
        <div className="p-4 rounded-2xl bg-[#e9f8f0] border border-[#a3e3be] text-[#087443] flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[#087443] shrink-0" />
            <span className="text-xs sm:text-sm font-bold">{resetMessage}</span>
          </div>
          <button
            onClick={() => setResetMessage(null)}
            className="min-h-[44px] min-w-[44px] p-1 text-[#087443] hover:bg-emerald-100 rounded-lg cursor-pointer flex items-center justify-center"
            aria-label="Tutup notifikasi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-sm space-y-4">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-sm">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama bahan, merek, sertifikat..."
              className="w-full min-h-[44px] bg-[#f5f8f6] border border-[#e3ece7] rounded-xl py-2.5 pl-10 pr-3 text-base sm:text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#087443] outline-none"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full sm:w-auto min-h-[44px] bg-[#f5f8f6] border border-[#e3ece7] rounded-xl py-2 px-3 text-base sm:text-xs text-slate-700 outline-none focus:border-[#087443]"
            >
              <option value="">Semua Status</option>
              <option value="Aman">Aman</option>
              <option value="Butuh Dokumen">Butuh Dokumen</option>
              <option value="Kritis">Stok Kritis</option>
            </select>
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden space-y-3">
          {filtered.length > 0 ? (
            filtered.map((ing) => (
              <div
                key={ing.id}
                className="p-4 rounded-2xl bg-[#fbfdfc] border border-slate-200/80 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm text-slate-900 leading-snug">{ing.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {ing.brand || '-'} • {ing.producer || '-'}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                      ing.status === 'Aman'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : ing.status === 'Kritis'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {ing.status === 'Aman' ? <ShieldCheck className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                    {ing.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Sisa Stok</span>
                    <span className={`font-bold tabular-nums ${ing.stock <= 3 ? 'text-rose-600' : 'text-slate-800'}`}>
                      {ing.stock} {ing.unit}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Valid s/d</span>
                    <span className="font-semibold text-slate-700 tabular-nums">{fmtDate(ing.valid)}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[10px] text-slate-400 block">No. Sertifikat Halal</span>
                    <span className="font-mono text-xs text-slate-700 break-all">{ing.cert || '-'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => handleOpenEdit(ing)}
                    className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-[#e9f8f0] hover:bg-[#d5f3e2] text-[#087443] font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Edit Bahan
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`Apakah Anda yakin ingin menghapus bahan baku "${ing.name}"?`)) {
                        onDeleteIngredient(ing.id);
                      }
                    }}
                    title={`Hapus ${ing.name}`}
                    aria-label={`Hapus ${ing.name}`}
                    className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          ) : ingredients.length === 0 ? (
            <div className="py-10 text-center">
              <div className="flex flex-col items-center justify-center max-w-sm mx-auto space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#087443] flex items-center justify-center border border-emerald-100">
                  <Wheat className="w-6 h-6" />
                </div>
                <div>
                  <p className="font-bold text-slate-800 text-sm">Daftar Bahan Baku Masih Kosong</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Data bahan telah direset (0 bahan). Silakan upload file Excel/CSV master bahan Anda atau tambah bahan secara manual.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center items-center gap-2 pt-2">
                  <button
                    onClick={() => onNavigate('ingredientImport')}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" /> Upload Excel / CSV
                  </button>
                  <button
                    onClick={handleOpenAdd}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" /> + Tambah Manual
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center text-slate-400 text-xs">
              Tidak ada bahan baku yang cocok dengan pencarian atau filter.
            </div>
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f7faf8] text-[10px] font-extrabold text-[#61736b] uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-3">Bahan Baku</th>
                <th className="py-3 px-3">Merek</th>
                <th className="py-3 px-3">Produsen / Supplier</th>
                <th className="py-3 px-3">Sisa Stok</th>
                <th className="py-3 px-3">No. Sertifikat Halal</th>
                <th className="py-3 px-3">Valid s/d</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length > 0 ? (
                filtered.map((ing) => (
                  <tr key={ing.id} className="hover:bg-[#fbfdfc] transition-colors">
                    <td className="py-3 px-3 font-bold text-slate-900">{ing.name}</td>
                    <td className="py-3 px-3 text-slate-700">{ing.brand}</td>
                    <td className="py-3 px-3 text-slate-500">{ing.producer}</td>
                    <td className="py-3 px-3 font-bold text-slate-800">
                      <span className={ing.stock <= 3 ? 'text-rose-600' : ''}>
                        {ing.stock} {ing.unit}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-600">{ing.cert}</td>
                    <td className="py-3 px-3 text-slate-600">{fmtDate(ing.valid)}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          ing.status === 'Aman'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : ing.status === 'Kritis'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {ing.status === 'Aman' && <ShieldCheck className="w-3 h-3" />}
                        {ing.status !== 'Aman' && <AlertTriangle className="w-3 h-3" />}
                        {ing.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(ing)}
                          className="px-2.5 py-1 rounded-lg bg-[#e9f8f0] hover:bg-[#d5f3e2] text-[#087443] font-bold text-[11px] transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3" /> Edit
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Apakah Anda yakin ingin menghapus bahan baku "${ing.name}"?`)) {
                              onDeleteIngredient(ing.id);
                            }
                          }}
                          title={`Hapus ${ing.name}`}
                          aria-label={`Hapus ${ing.name}`}
                          className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-[11px] transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : ingredients.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <div className="flex flex-col items-center justify-center max-w-sm mx-auto space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#087443] flex items-center justify-center border border-emerald-100">
                        <Wheat className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="font-bold text-slate-800 text-sm">Daftar Bahan Baku Masih Kosong</p>
                        <p className="text-xs text-slate-500 mt-1">
                          Data bahan telah direset (0 bahan). Silakan upload file Excel/CSV master bahan Anda atau tambah bahan secara manual.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 pt-2">
                        <button
                          onClick={() => onNavigate('ingredientImport')}
                          className="px-3.5 py-2 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                        >
                          <Upload className="w-3.5 h-3.5" /> Upload Excel / CSV
                        </button>
                        <button
                          onClick={handleOpenAdd}
                          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" /> + Tambah Manual
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400 text-xs">
                    Tidak ada bahan baku yang cocok dengan pencarian atau filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Add/Edit */}
      {isModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
          className="fixed inset-0 bg-[#062c1d]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
        >
          <div className="w-full max-w-lg bg-white rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
              <h2 className="text-lg font-black text-slate-900">
                {editingIng ? 'Edit Bahan Baku' : 'Tambah Bahan Baku Baru'}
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
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nama Bahan Baku *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Daging Ayam Fillet"
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Merek</label>
                  <input
                    type="text"
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    placeholder="e.g. Charoen Pokphand"
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Produsen / Supplier</label>
                  <input
                    type="text"
                    value={formProducer}
                    onChange={(e) => setFormProducer(e.target.value)}
                    placeholder="e.g. PT CP Indonesia"
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Stok Saat Ini</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={formStock}
                    onChange={(e) => setFormStock(Number(e.target.value))}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Satuan</label>
                  <input
                    type="text"
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    placeholder="e.g. kg, liter, pcs, pack"
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Status Kepatuhan Halal</label>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as HalalStatus)}
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                >
                  <option value="Aman">Aman (Sertifikat Halal Valid)</option>
                  <option value="Butuh Dokumen">Butuh Dokumen (Perlu Unggah/Verifikasi)</option>
                  <option value="Kritis">Kritis (Stok Kritis / Expired)</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">No. Sertifikat Halal</label>
                  <input
                    type="text"
                    value={formCert}
                    onChange={(e) => setFormCert(e.target.value)}
                    placeholder="e.g. ID0011000012345"
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Valid Sampai Tanggal</label>
                  <input
                    type="date"
                    value={formValid}
                    onChange={(e) => setFormValid(e.target.value)}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold cursor-pointer shadow-sm"
                >
                  Simpan Bahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Reset &amp; Kosongkan Master Bahan?
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pengosongan seluruh data bahan baku untuk upload baru.
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
              Tindakan ini akan <strong>mengosongkan seluruh daftar bahan baku (0 bahan)</strong> dari sistem dan Cloud Database. Setelah direset, Anda dapat mengunggah file Excel/CSV master bahan Anda sehingga total bahan yang tersimpan persis sesuai dengan data yang Anda upload.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Ya, Reset &amp; Kosongkan Bahan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
