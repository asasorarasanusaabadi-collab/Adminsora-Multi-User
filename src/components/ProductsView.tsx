import React, { useState } from 'react';
import { Product, CompanyProfile } from '../types';
import { downloadCSV } from '../utils/formatters';
import { exportProductsPDF, exportProductsExcel } from '../utils/exportTemplates';
import { Plus, Download, RefreshCw, Upload, Search, Edit2, Trash2, Box, AlertTriangle, CheckCircle2, X, FileText, FileSpreadsheet, ChevronDown } from 'lucide-react';
import { NavPage } from './Sidebar';

interface ProductsViewProps {
  products: Product[];
  companyProfile?: CompanyProfile;
  onAddProduct: (product: Omit<Product, 'id'>) => void;
  onUpdateProduct: (product: Product) => void;
  onDeleteProduct: (id: number) => void;
  onResetProducts: () => void;
  onNavigate: (page: NavPage) => void;
}

export const ProductsView: React.FC<ProductsViewProps> = ({
  products,
  companyProfile,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onResetProducts,
  onNavigate
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);

  // Reset confirmation & toast notification state
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  // Modal form state
  const [formNo, setFormNo] = useState<number>(products.length + 1);
  const [formName, setFormName] = useState('');
  const [formCode, setFormCode] = useState('ABH-');
  const [formCategory, setFormCategory] = useState('Fresh');
  const [formCategoryCode, setFormCategoryCode] = useState('FSH');
  const [formSubCategory, setFormSubCategory] = useState('Lauk Utama');
  const [formUnit, setFormUnit] = useState('porsi');
  const [formFormula, setFormFormula] = useState('FR-01');
  const [formPack, setFormPack] = useState('Lunch Box Sekat 4');
  const [formShelf, setFormShelf] = useState(1);
  const [formStock, setFormStock] = useState<number>(0);
  const [formSellingPrice, setFormSellingPrice] = useState<number>(0);
  const [formHpp, setFormHpp] = useState<number>(0);
  const [formMinStock, setFormMinStock] = useState<number>(5);

  const filteredProducts = products.filter((p) => {
    const text = `${p.name} ${p.code} ${p.category} ${p.subCategory} ${p.formula} ${p.pack}`.toLowerCase();
    const matchesSearch = !searchTerm || text.includes(searchTerm.toLowerCase());
    const matchesGroup = !selectedGroup || p.category === selectedGroup || p.group === selectedGroup;
    return matchesSearch && matchesGroup;
  });

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setFormNo(products.length + 1);
    setFormName('');
    const nextNum = String(products.length + 1).padStart(3, '0');
    setFormCode(`ABH-${nextNum}`);
    setFormCategory('Fresh');
    setFormCategoryCode('FSH');
    setFormSubCategory('Lauk Utama');
    setFormUnit('porsi');
    setFormFormula(`FR-${String(products.length + 1).padStart(2, '0')}`);
    setFormPack('Lunch Box Sekat 4');
    setFormShelf(1);
    setFormStock(0);
    setFormSellingPrice(0);
    setFormHpp(0);
    setFormMinStock(5);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (p: Product) => {
    setEditingProduct(p);
    setFormNo(p.no || 1);
    setFormName(p.name);
    setFormCode(p.code);
    setFormCategory(p.category || 'Fresh');
    setFormCategoryCode(p.categoryCode || 'FSH');
    setFormSubCategory(p.subCategory || 'Lauk Utama');
    setFormUnit(p.unit || 'porsi');
    setFormFormula(p.formula || 'FR-01');
    setFormPack(p.pack || 'Lunch Box Sekat 4');
    setFormShelf(p.shelf || 1);
    setFormStock(Number(p.stock) || 0);
    setFormSellingPrice(Number(p.sellingPrice) || 0);
    setFormHpp(Number(p.hpp) || 0);
    setFormMinStock(typeof p.minStock === 'number' ? p.minStock : 5);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formCode.trim()) return;

    if (editingProduct) {
      onUpdateProduct({
        ...editingProduct,
        no: Number(formNo),
        name: formName.trim(),
        code: formCode.trim(),
        category: formCategory,
        categoryCode: formCategoryCode,
        subCategory: formSubCategory,
        unit: formUnit,
        formula: formFormula,
        pack: formPack,
        group: formCategory,
        shelf: Number(formShelf) || 1,
        stock: Math.max(0, Number(formStock) || 0),
        sellingPrice: Math.max(0, Number(formSellingPrice) || 0),
        hpp: Math.max(0, Number(formHpp) || 0),
        minStock: Math.max(0, Number(formMinStock) || 0)
      });
    } else {
      onAddProduct({
        no: Number(formNo) || products.length + 1,
        name: formName.trim(),
        code: formCode.trim(),
        category: formCategory,
        categoryCode: formCategoryCode,
        subCategory: formSubCategory,
        unit: formUnit,
        formula: formFormula,
        pack: formPack,
        group: formCategory,
        shelf: Number(formShelf) || 1,
        stock: Math.max(0, Number(formStock) || 0),
        sellingPrice: Math.max(0, Number(formSellingPrice) || 0),
        hpp: Math.max(0, Number(formHpp) || 0),
        minStock: Math.max(0, Number(formMinStock) || 0)
      });
    }
    setIsModalOpen(false);
  };

  const handleDownloadTemplate = () => {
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
    const rows = products.map((p, idx) => [
      p.no || idx + 1,
      p.name,
      p.code,
      p.category,
      p.categoryCode,
      p.subCategory,
      p.unit,
      p.formula,
      p.pack,
      p.shelf
    ]);
    const safeSlug = (companyProfile?.name || 'Usaha').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Usaha';
    downloadCSV(`Template_Master_Produk_${safeSlug}`, headers, rows);
  };

  const handleConfirmReset = () => {
    setSearchTerm('');
    setSelectedGroup('');
    if (onResetProducts) {
      onResetProducts();
    }
    setShowResetConfirm(false);
    setResetMessage('Alhamdulillah! Data master produk berhasil diatur ulang.');
    setTimeout(() => {
      setResetMessage(null);
    }, 5000);
  };

  return (
    <div className="space-y-6">
      {/* Page Head */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>🍲</span> Manajemen Produk
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Master produk, kode formula, kategori, sub kategori, satuan, dan shelf life.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onNavigate('productImport')}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] font-bold text-xs border border-[#cbeedc] flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> Import Excel
          </button>

          {/* Modern Download Dropdown with PDF & Excel choices */}
          <div className="relative">
            <button
              onClick={() => setShowDownloadMenu((prev) => !prev)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#f47b20] hover:bg-[#e06d17] text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
              title="Download Katalog Produk (PDF / Excel)"
            >
              <Download className="w-3.5 h-3.5" /> Download Produk <ChevronDown className="w-3 h-3 ml-0.5" />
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
                      exportProductsPDF(products, companyProfile);
                      setShowDownloadMenu(false);
                    }}
                    className="w-full min-h-[44px] px-3 py-2 text-left hover:bg-emerald-50 text-slate-700 hover:text-[#087443] flex items-center gap-2.5 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold">Dokumen PDF Resmi</div>
                      <div className="text-[10px] text-slate-400">Template modern + Logo Usaha &amp; Tanda Tangan</div>
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      exportProductsExcel(products, companyProfile);
                      setShowDownloadMenu(false);
                    }}
                    className="w-full min-h-[44px] px-3 py-2 text-left hover:bg-emerald-50 text-slate-700 hover:text-[#087443] flex items-center gap-2.5 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <div className="w-7 h-7 rounded-lg bg-emerald-100 text-[#087443] flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold">File Excel (.xlsx)</div>
                      <div className="text-[10px] text-slate-400">Format spreadsheet rapi &amp; kolom terstruktur</div>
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
                      <div className="text-[10px] text-slate-400">Template baris untuk upload massal</div>
                    </div>
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            onClick={() => setShowResetConfirm(true)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Reset Master Produk ke Pengaturan Awal"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reset
          </button>
          <button
            onClick={handleOpenAdd}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Tambah Produk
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
              placeholder="Cari nama, kode, kategori, formula..."
              className="w-full min-h-[44px] bg-[#f5f8f6] border border-[#e3ece7] rounded-xl py-2.5 pl-10 pr-3 text-base sm:text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#087443] outline-none"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="w-full sm:w-auto min-h-[44px] bg-[#f5f8f6] border border-[#e3ece7] rounded-xl py-2 px-3 text-base sm:text-xs text-slate-700 outline-none focus:border-[#087443]"
            >
              <option value="">Semua Kelompok</option>
              <option value="Fresh">Fresh</option>
              <option value="Frozen/Snack">Frozen/Snack</option>
            </select>
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden space-y-3">
          {filteredProducts.length > 0 ? (
            filteredProducts.map((p, idx) => (
              <div
                key={p.id}
                className="p-4 rounded-2xl bg-[#fbfdfc] border border-slate-200/80 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[11px] font-mono font-bold text-slate-400">
                        #{p.no || idx + 1}
                      </span>
                      <span className="font-mono text-xs font-extrabold text-[#087443] bg-[#e9f8f0] px-2 py-0.5 rounded-md">
                        {p.code}
                      </span>
                    </div>
                    <h3 className="font-bold text-sm text-slate-900 leading-snug">{p.name}</h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 shrink-0">
                    {p.category} ({p.categoryCode})
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Sub Kategori</span>
                    <span className="font-semibold text-slate-700">{p.subCategory}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Satuan / Formula</span>
                    <span className="font-semibold text-slate-700">
                      {p.unit} • <span className="font-mono">{p.formula}</span>
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Kemasan</span>
                    <span className="font-medium text-slate-700 block truncate">{p.pack}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Shelf Life</span>
                    <span className="font-bold text-slate-800 tabular-nums">{p.shelf || 1} hari</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => handleOpenEdit(p)}
                    className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-[#e9f8f0] hover:bg-[#d5f3e2] text-[#087443] font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Edit Produk
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`Apakah Anda yakin ingin menghapus produk "${p.name}" (${p.code}) dari master data?`)) {
                        onDeleteProduct(p.id);
                      }
                    }}
                    title={`Hapus ${p.name}`}
                    aria-label={`Hapus ${p.name}`}
                    className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="py-10 text-center text-slate-400 text-xs">
              Tidak ada data produk yang cocok dengan pencarian.
            </div>
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f7faf8] text-[10px] font-extrabold text-[#61736b] uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-2 w-10 text-center">No.</th>
                <th className="py-3 px-2">Nama Produk Yang Dibuat</th>
                <th className="py-3 px-2">Kode Produk</th>
                <th className="py-3 px-2">Kategori</th>
                <th className="py-3 px-2">Kode Kat.</th>
                <th className="py-3 px-2">Sub Kategori</th>
                <th className="py-3 px-2">Satuan</th>
                <th className="py-3 px-2">Kode Formula</th>
                <th className="py-3 px-2">Kemasan</th>
                <th className="py-3 px-2 text-center">Shelf Life</th>
                <th className="py-3 px-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.length > 0 ? (
                filteredProducts.map((p, idx) => (
                  <tr key={p.id} className="hover:bg-[#fbfdfc] transition-colors">
                    <td className="py-3 px-2 text-center font-medium text-slate-500">
                      {p.no || idx + 1}
                    </td>
                    <td className="py-3 px-2 font-bold text-slate-900">{p.name}</td>
                    <td className="py-3 px-2 font-mono font-bold text-[#087443]">{p.code}</td>
                    <td className="py-3 px-2 text-slate-700">{p.category}</td>
                    <td className="py-3 px-2 text-slate-500 font-mono">{p.categoryCode}</td>
                    <td className="py-3 px-2 text-slate-700">{p.subCategory}</td>
                    <td className="py-3 px-2 text-slate-600">{p.unit}</td>
                    <td className="py-3 px-2 font-mono text-slate-600">{p.formula}</td>
                    <td className="py-3 px-2 text-slate-600 max-w-[130px] truncate" title={p.pack}>
                      {p.pack}
                    </td>
                    <td className="py-3 px-2 text-center text-slate-700 font-medium">
                      {p.shelf || 1} hari
                    </td>
                    <td className="py-3 px-2 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(p)}
                          className="px-2 py-1 rounded-lg bg-[#e9f8f0] hover:bg-[#d5f3e2] text-[#087443] font-bold text-[11px] transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3" /> Edit
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Apakah Anda yakin ingin menghapus produk "${p.name}" (${p.code}) dari master data?`)) {
                              onDeleteProduct(p.id);
                            }
                          }}
                          title={`Hapus ${p.name}`}
                          aria-label={`Hapus ${p.name}`}
                          className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-[11px] transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-slate-400 text-xs">
                    Tidak ada data produk yang cocok dengan pencarian.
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
          <div className="w-full max-w-xl bg-white rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <Box className="w-5 h-5 text-[#087443]" />
                {editingProduct ? 'Edit Master Produk' : 'Tambah Produk Baru'}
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">No. Urut</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={formNo}
                    onChange={(e) => setFormNo(Number(e.target.value))}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kode Produk *</label>
                  <input
                    type="text"
                    required
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="e.g. ABH-001"
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Nama Produk Yang Dibuat *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Ayam Suwir Balado"
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kategori</label>
                  <select
                    value={formCategory}
                    onChange={(e) => {
                      setFormCategory(e.target.value);
                      setFormCategoryCode(e.target.value === 'Fresh' ? 'FSH' : 'FZN');
                    }}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  >
                    <option value="Fresh">Fresh</option>
                    <option value="Frozen/Snack">Frozen/Snack</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kode Kategori</label>
                  <input
                    type="text"
                    value={formCategoryCode}
                    onChange={(e) => setFormCategoryCode(e.target.value)}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Sub Kategori</label>
                  <input
                    type="text"
                    value={formSubCategory}
                    onChange={(e) => setFormSubCategory(e.target.value)}
                    placeholder="e.g. Lauk Utama"
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Satuan</label>
                  <input
                    type="text"
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    placeholder="e.g. porsi, pack, box"
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kode Formula</label>
                  <input
                    type="text"
                    value={formFormula}
                    onChange={(e) => setFormFormula(e.target.value)}
                    placeholder="e.g. FR-01"
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Shelf Life (hari)</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={formShelf}
                    onChange={(e) => setFormShelf(Number(e.target.value))}
                    className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Kemasan Produk</label>
                <input
                  type="text"
                  value={formPack}
                  onChange={(e) => setFormPack(e.target.value)}
                  placeholder="e.g. Lunch Box Sekat 4 / Standing Pouch"
                  className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
                />
              </div>

              <div className="p-3 rounded-xl bg-[#f7faf8] border border-[#dcebe2] space-y-2.5">
                <p className="text-[11px] font-extrabold text-[#087443]">
                  Info Harga &amp; Stok (Terhubung Otomatis ke Kasir POS)
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Harga Jual (Rp)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={formSellingPrice}
                      onChange={(e) => setFormSellingPrice(Number(e.target.value))}
                      placeholder="0"
                      className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Modal / HPP (Rp)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={formHpp}
                      onChange={(e) => setFormHpp(Number(e.target.value))}
                      placeholder="0"
                      className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] tabular-nums"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Stok Tersedia</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={formStock}
                      onChange={(e) => setFormStock(Number(e.target.value))}
                      placeholder="0"
                      className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Batas Stok Tipis</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={formMinStock}
                      onChange={(e) => setFormMinStock(Number(e.target.value))}
                      placeholder="5"
                      className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] tabular-nums"
                    />
                  </div>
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
                  Simpan Produk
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
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Reset Master Produk?
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pengaturan ulang data master katalog ke standar bawaan sistem.
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
              Tindakan ini akan mengatur ulang daftar produk ke data awal sistem serta mereset filter pencarian dan kategori. Produk yang ditambahkan atau diubah pada sesi ini akan digantikan.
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
                <RefreshCw className="w-3.5 h-3.5" /> Ya, Reset Master Produk
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
