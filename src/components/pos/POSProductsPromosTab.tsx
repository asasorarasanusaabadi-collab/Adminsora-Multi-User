import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  ChevronDown,
  Download,
  Edit3,
  History,
  ImagePlus,
  Layers,
  Lock,
  Package,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import {
  POSBundle,
  POSBundleItem,
  POSProduct,
  POSProductUnitOption,
  POSPromo
} from '../../types/pos';
import { HPPHistoryItem, Ingredient, Product, ProductionBatch } from '../../types';
import { rupiah } from '../../utils/formatters';
import { compressImageForPOS } from '../../utils/imageCompress';
import { usePOS } from '../../context/POSContext';
import { POSBarcodePrintModal } from './POSBarcodePrintModal';

interface POSProductsPromosTabProps {
  products: POSProduct[];
  bundles: POSBundle[];
  promos: POSPromo[];
  erpProducts?: Product[];
  erpHppHistory?: HPPHistoryItem[];
  erpIngredients?: Ingredient[];
  erpProductions?: ProductionBatch[];
  customCategories?: string[];
  onAddCustomCategory?: (category: string) => Promise<void>;
  onSaveProduct: (product: POSProduct) => Promise<void>;
  onSaveManyProducts: (products: POSProduct[]) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onSaveBundle: (bundle: POSBundle) => Promise<void>;
  onDeleteBundle: (id: string) => Promise<void>;
  onSavePromo: (promo: POSPromo) => Promise<void>;
  onDeletePromo: (id: string) => Promise<void>;
}

const DEFAULT_POS_CATEGORIES = [
  'Makanan',
  'Minuman',
  'Camilan',
  'Roti & Kue',
  'Sembako',
  'Produk Segar',
  'Jasa',
  'Lainnya'
];

function generateEan13Barcode(seedInput: string | number): string {
  const rawStr = String(seedInput || Date.now());
  let hash = 0;
  for (let i = 0; i < rawStr.length; i++) {
    hash = (hash * 31 + rawStr.charCodeAt(i)) % 1000000000;
  }
  const numPart = String(Math.abs(hash)).padStart(9, '0').slice(-9);
  const body12 = `899${numPart}`;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = Number(body12[i]) || 0;
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return `${body12}${checkDigit}`;
}

export const POSProductsPromosTab: React.FC<POSProductsPromosTabProps> = ({
  products,
  bundles,
  promos,
  erpProducts = [],
  erpHppHistory = [],
  erpIngredients = [],
  erpProductions = [],
  customCategories = [],
  onAddCustomCategory,
  onSaveProduct,
  onSaveManyProducts,
  onDeleteProduct,
  onSaveBundle,
  onDeleteBundle,
  onSavePromo,
  onDeletePromo
}) => {
  const {
    tenantId,
    activeBranch,
    activeStaff,
    settings,
    can,
    isPluginEnabled,
    stockMovements,
    adjustProductStock
  } = usePOS();

  const canViewHPP = can('viewHPP');
  const canEditProduct = can('editProduct');
  const canEditStockManual = can('editStockManual');
  const multiUnitEnabled = isPluginEnabled('multi_unit');
  const imeiEnabled = isPluginEnabled('imei_serial');
  const rawMaterialsEnabled = isPluginEnabled('raw_materials');

  const [subTab, setSubTab] = useState<'products' | 'bundles' | 'promos' | 'stock_logs'>(
    'products'
  );
  const [search, setSearch] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [notice, setNotice] = useState<string>('');
  const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);
  const [barcodeTargetProduct, setBarcodeTargetProduct] = useState<POSProduct | null>(null);
  const excelInputRef = useRef<HTMLInputElement | null>(null);

  // Stock Adjustment Modal (RBAC: Owner/Manager/Gudang only)
  const [stockTarget, setStockTarget] = useState<POSProduct | null>(null);
  const [stockDelta, setStockDelta] = useState('0');
  const [stockReason, setStockReason] = useState('Stock Opname / Koreksi Stok');

  // Product Form Modal + Connected MinSora ERP Product Picker
  const [editingProduct, setEditingProduct] = useState<POSProduct | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [erpPickerSearch, setErpPickerSearch] = useState('');
  const [erpPickerCategory, setErpPickerCategory] = useState('');
  const [selectedErpProduct, setSelectedErpProduct] = useState<Product | null>(null);
  const [selectedErpDocId, setSelectedErpDocId] = useState<string | undefined>(undefined);
  const [erpAutoFillNote, setErpAutoFillNote] = useState<string>('');
  const [pName, setPName] = useState('');
  const [pSku, setPSku] = useState('');
  const [pBarcode, setPBarcode] = useState('');
  const [pCategory, setPCategory] = useState('Makanan');
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');
  const [localAddedCategories, setLocalAddedCategories] = useState<string[]>([]);
  const [pPrice, setPPrice] = useState('');
  const [pHpp, setPHpp] = useState('');
  const [pStock, setPStock] = useState('');
  const [pMinStock, setPMinStock] = useState('5');
  const [pUnit, setPUnit] = useState('Pcs');
  const [pImage, setPImage] = useState<string | undefined>(undefined);
  const [isCompressingImg, setIsCompressingImg] = useState(false);

  // Plugin-driven Product fields
  const [pMultiUnits, setPMultiUnits] = useState<POSProductUnitOption[]>([]);
  const [newMuName, setNewMuName] = useState('');
  const [newMuConv, setNewMuConv] = useState('12');
  const [newMuPrice, setNewMuPrice] = useState('');
  const [pRequiresImei, setPRequiresImei] = useState(false);
  const [pRawMaterialNote, setPRawMaterialNote] = useState('');

  // Bundle Form Modal
  const [bundleModalOpen, setBundleModalOpen] = useState(false);
  const [bName, setBName] = useState('');
  const [bSku, setBSku] = useState('');
  const [bBarcode, setBBarcode] = useState('');
  const [bPrice, setBPrice] = useState('');
  const [bItems, setBItems] = useState<POSBundleItem[]>([]);
  const [selectedCompId, setSelectedCompId] = useState('');
  const [selectedCompQty, setSelectedCompQty] = useState('1');

  // Promo Form Modal
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [prName, setPrName] = useState('');
  const [prType, setPrType] = useState<'auto_min_spend' | 'voucher'>('auto_min_spend');
  const [prCode, setPrCode] = useState('');
  const [prDiscountType, setPrDiscountType] = useState<'percent' | 'fixed'>('fixed');
  const [prDiscountValue, setPrDiscountValue] = useState('');
  const [prMinSpend, setPrMinSpend] = useState('50000');

  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'product' | 'bundle' | 'promo';
    id: string;
    label: string;
  } | null>(null);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= p.minStock).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (onlyLowStock && p.stock > p.minStock) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, onlyLowStock]);

  const availableCategories = useMemo(() => {
    const map = new Map<string, string>();
    const add = (raw?: string) => {
      const clean = (raw || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    };
    DEFAULT_POS_CATEGORIES.forEach(add);
    customCategories.forEach(add);
    localAddedCategories.forEach(add);
    products.forEach((p) => add(p.category));
    erpProducts.forEach((ep) => add(ep.category));
    if (pCategory) add(pCategory);
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'id'));
  }, [customCategories, localAddedCategories, products, erpProducts, pCategory]);

  const filteredCategories = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return availableCategories;
    return availableCategories.filter((c) => c.toLowerCase().includes(q));
  }, [availableCategories, categorySearch]);

  const trimmedCatSearch = categorySearch.trim();
  const canAddTypedCategory =
    trimmedCatSearch.length > 0 &&
    !availableCategories.some((c) => c.toLowerCase() === trimmedCatSearch.toLowerCase());

  const handleSelectOrAddCategory = async (catName: string, isNew = false) => {
    const clean = catName.trim();
    if (!clean) return;
    if (isNew) {
      setLocalAddedCategories((prev) =>
        prev.some((c) => c.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean]
      );
      if (onAddCustomCategory) {
        await onAddCustomCategory(clean);
      }
    }
    setPCategory(clean);
    setCategorySearch('');
    setCategoryDropdownOpen(false);
  };

  const erpCategories = useMemo(() => {
    const set = new Set<string>();
    erpProducts.forEach((ep) => {
      const cat = (ep.category || '').trim();
      if (cat) set.add(cat);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [erpProducts]);

  const filteredErpProducts = useMemo(() => {
    const q = erpPickerSearch.trim().toLowerCase();
    return erpProducts.filter((ep) => {
      if (erpPickerCategory && (ep.category || '').trim() !== erpPickerCategory) return false;
      if (!q) return true;
      const text = `${ep.name} ${ep.code} ${ep.category} ${ep.subCategory} ${ep.unit}`.toLowerCase();
      return text.includes(q);
    });
  }, [erpProducts, erpPickerSearch, erpPickerCategory]);

  const getLatestHppForErpProduct = (ep: Product): HPPHistoryItem | undefined => {
    const matches = erpHppHistory.filter(
      (h) =>
        h.productId === ep.id ||
        h.productName.trim().toLowerCase() === ep.name.trim().toLowerCase()
    );
    if (matches.length === 0) return undefined;
    return [...matches].sort((a, b) => {
      const dCmp = (b.date || '').localeCompare(a.date || '');
      if (dCmp !== 0) return dCmp;
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    })[0];
  };

  const resolveStockForErpProduct = (ep: Product): number => {
    if (typeof ep.stock === 'number' && !Number.isNaN(ep.stock)) {
      return Math.max(0, ep.stock);
    }
    const producedSum = erpProductions
      .filter(
        (pr) =>
          (ep.code && pr.productCode && pr.productCode.toLowerCase() === ep.code.toLowerCase()) ||
          pr.productName.trim().toLowerCase() === ep.name.trim().toLowerCase()
      )
      .reduce((sum, pr) => sum + (Number(pr.qty) || 0), 0);
    return Math.max(0, producedSum);
  };

  const handleSelectErpProductForForm = async (ep: Product) => {
    setSelectedErpProduct(ep);
    setSelectedErpDocId(ep._docId);

    const resolvedName = ep.name.trim();
    const resolvedSku = (ep.code || `MS-${ep.id}`).trim();
    const resolvedBarcode = generateEan13Barcode(`${resolvedSku}-${ep.id}`);
    const resolvedCategory = (ep.category || ep.subCategory || 'Umum').trim();
    const resolvedUnit = (ep.unit || 'Pcs').trim();
    const latestHpp = getLatestHppForErpProduct(ep);

    const resolvedHpp =
      typeof ep.hpp === 'number' && ep.hpp > 0
        ? Math.round(ep.hpp)
        : latestHpp
        ? Math.max(0, Math.round(Number(latestHpp.unit) || 0))
        : 0;

    const resolvedPrice =
      typeof ep.sellingPrice === 'number' && ep.sellingPrice > 0
        ? Math.round(ep.sellingPrice)
        : latestHpp
        ? Math.max(
            0,
            Math.round(
              Number(latestHpp.selling) ||
                (resolvedHpp > 0 ? resolvedHpp / (1 - (Number(latestHpp.margin) || 30) / 100) : 0)
            )
          )
        : resolvedHpp > 0
        ? Math.round(resolvedHpp / 0.7)
        : 0;

    const resolvedStock = resolveStockForErpProduct(ep);
    const resolvedMinStock =
      typeof ep.minStock === 'number' && !Number.isNaN(ep.minStock)
        ? Math.max(0, Math.round(ep.minStock))
        : resolvedStock >= 50
        ? 10
        : 5;

    setPName(resolvedName);
    setPSku(resolvedSku);
    setPBarcode(resolvedBarcode);
    setPUnit(resolvedUnit);
    setPHpp(String(resolvedHpp));
    setPPrice(String(resolvedPrice));
    setPStock(String(resolvedStock));
    setPMinStock(String(resolvedMinStock));
    if (ep.formula && !pRawMaterialNote) {
      setPRawMaterialNote(ep.formula);
    }

    const existsInCats = availableCategories.some(
      (c) => c.toLowerCase() === resolvedCategory.toLowerCase()
    );
    await handleSelectOrAddCategory(resolvedCategory, !existsInCats);

    setErpAutoFillNote(
      `Semua kolom (Nama, SKU, Barcode EAN-13, Kategori, Satuan, Harga Jual ${rupiah(resolvedPrice)}, HPP ${rupiah(resolvedHpp)}, Stok ${resolvedStock}, Batas Tipis ${resolvedMinStock}) terisi otomatis dari Daftar Produk MinSora.`
    );
  };

  const openNewProduct = () => {
    if (!canEditProduct) return;
    setEditingProduct(null);
    setSelectedErpProduct(null);
    setSelectedErpDocId(undefined);
    setErpPickerSearch('');
    setErpPickerCategory('');
    setErpAutoFillNote('');
    setPName('');
    setPSku(`MS-${String(products.length + 1).padStart(3, '0')}`);
    setPBarcode(generateEan13Barcode(`NEW-${Date.now()}`));
    setPCategory('Makanan');
    setCategorySearch('');
    setCategoryDropdownOpen(false);
    setPPrice('');
    setPHpp('');
    setPStock('0');
    setPMinStock('5');
    setPUnit('Pcs');
    setPImage(undefined);
    setPMultiUnits([]);
    setPRequiresImei(false);
    setPRawMaterialNote('');
    setProductModalOpen(true);
  };

  const openEditProduct = (p: POSProduct) => {
    if (!canEditProduct) return;
    setEditingProduct(p);
    setSelectedErpProduct(
      p.erpProductId ? erpProducts.find((ep) => ep.id === p.erpProductId) || null : null
    );
    setSelectedErpDocId(p.erpDocId);
    setErpPickerSearch('');
    setErpPickerCategory('');
    setErpAutoFillNote('');
    setPName(p.name);
    setPSku(p.sku);
    setPBarcode(p.barcode || generateEan13Barcode(p.sku || p.id));
    setPCategory(p.category || 'Umum');
    setCategorySearch('');
    setCategoryDropdownOpen(false);
    setPPrice(String(p.price));
    setPHpp(String(p.hpp));
    setPStock(String(p.stock));
    setPMinStock(String(p.minStock));
    setPUnit(p.unit);
    setPImage(p.imageDataUrl);
    setPMultiUnits(p.multiUnits || []);
    setPRequiresImei(Boolean(p.requiresImei));
    setPRawMaterialNote(p.rawMaterialNote || '');
    setProductModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressingImg(true);
    try {
      const compressed = await compressImageForPOS(file, 400, 0.8);
      setPImage(compressed);
    } catch {
      setNotice('Gagal memproses gambar produk.');
    } finally {
      setIsCompressingImg(false);
    }
  };

  const handleSaveProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || !canEditProduct) return;
    const finalSku = pSku.trim() || `SKU-${Date.now().toString().slice(-4)}`;
    const finalBarcode = pBarcode.trim() || generateEan13Barcode(finalSku);
    const item: POSProduct = {
      id: editingProduct?.id || `pos-p-${Date.now()}`,
      tenant_id: tenantId,
      branch_id: editingProduct?.branch_id || activeBranch.id,
      name: pName.trim(),
      sku: finalSku,
      barcode: finalBarcode,
      category: pCategory.trim() || 'Umum',
      price: Math.max(0, Number(pPrice) || 0),
      hpp: canViewHPP ? Math.max(0, Number(pHpp) || 0) : editingProduct?.hpp || 0,
      stock: canEditStockManual ? Math.max(0, Number(pStock) || 0) : editingProduct?.stock || 0,
      minStock: Math.max(0, Number(pMinStock) || 0),
      unit: pUnit.trim() || 'Pcs',
      erpProductId: selectedErpProduct?.id ?? editingProduct?.erpProductId,
      erpDocId: selectedErpDocId ?? editingProduct?.erpDocId,
      multiUnits: pMultiUnits,
      requiresImei: pRequiresImei,
      rawMaterialNote: pRawMaterialNote.trim() || undefined,
      imageDataUrl: pImage,
      updatedAt: new Date().toISOString()
    };
    await onSaveProduct(item);
    setProductModalOpen(false);
    setNotice(`Produk "${item.name}" berhasil disimpan ke database cabang ${activeBranch.code}.`);
  };

  const handleSyncFromERP = async () => {
    if (!canEditProduct) return;
    if (erpProducts.length === 0) {
      setNotice('Belum ada data produk di modul Master Produk MinSora ERP.');
      return;
    }
    const existingSkus = new Set(products.map((p) => p.sku.toLowerCase()));
    const toImport: POSProduct[] = [];
    const now = new Date().toISOString();

    for (const ep of erpProducts) {
      const code = (ep.code || `ERP-${ep.id}`).trim();
      if (existingSkus.has(code.toLowerCase())) continue;
      const latestHpp = getLatestHppForErpProduct(ep);
      const resolvedHpp =
        typeof ep.hpp === 'number' && ep.hpp > 0
          ? Math.round(ep.hpp)
          : latestHpp
          ? Math.round(Number(latestHpp.unit) || 0)
          : 0;
      const resolvedPrice =
        typeof ep.sellingPrice === 'number' && ep.sellingPrice > 0
          ? Math.round(ep.sellingPrice)
          : latestHpp
          ? Math.round(Number(latestHpp.selling) || 0)
          : 0;
      const resolvedStock = resolveStockForErpProduct(ep);
      toImport.push({
        id: `pos-erp-${ep.id}-${Date.now()}`,
        tenant_id: tenantId,
        branch_id: activeBranch.id,
        sku: code,
        barcode: generateEan13Barcode(`${code}-${ep.id}`),
        name: ep.name,
        category: ep.category || 'Umum',
        price: resolvedPrice,
        hpp: resolvedHpp,
        stock: resolvedStock,
        minStock: typeof ep.minStock === 'number' ? Math.max(0, ep.minStock) : resolvedStock >= 50 ? 10 : 5,
        unit: ep.unit || 'Pcs',
        erpProductId: ep.id,
        erpDocId: ep._docId,
        updatedAt: now
      });
    }

    if (toImport.length === 0) {
      setNotice('Semua produk MinSora ERP sudah ada di cabang ini.');
      return;
    }

    await onSaveManyProducts(toImport);
    setNotice(`Berhasil mengimpor ${toImport.length} produk dari MinSora ERP!`);
  };

  const handleExportExcel = () => {
    const rows = products.map((p) => {
      const base: Record<string, any> = {
        SKU: p.sku,
        Barcode: p.barcode,
        'Nama Produk': p.name,
        Kategori: p.category,
        Harga: p.price
      };
      if (canViewHPP) {
        base.HPP = p.hpp;
      }
      base.Stok = p.stock;
      base['Min Stok'] = p.minStock;
      base.Satuan = p.unit;
      return base;
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Produk_POS');
    XLSX.writeFile(
      wb,
      `Produk_${activeBranch.code}_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
    setNotice('File Excel (.xlsx) produk POS berhasil diekspor.');
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canEditProduct) return;
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheetName = wb.SheetNames[0];
      const rows = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[sheetName]);
      const now = new Date().toISOString();
      const imported: POSProduct[] = [];

      rows.forEach((r, idx) => {
        const name = String(r['Nama Produk'] || r['name'] || r['Nama'] || '').trim();
        if (!name) return;
        imported.push({
          id: `pos-imp-${Date.now()}-${idx}`,
          tenant_id: tenantId,
          branch_id: activeBranch.id,
          sku: String(r['SKU'] || r['sku'] || `IMP-${idx + 1}`).trim(),
          barcode: String(r['Barcode'] || r['barcode'] || '').trim(),
          name,
          category: String(r['Kategori'] || r['category'] || 'Umum').trim(),
          price: Math.max(0, Number(r['Harga'] ?? r['price'] ?? 0) || 0),
          hpp: canViewHPP ? Math.max(0, Number(r['HPP'] ?? r['hpp'] ?? 0) || 0) : 0,
          stock: canEditStockManual ? Math.max(0, Number(r['Stok'] ?? r['stock'] ?? 0) || 0) : 0,
          minStock: Math.max(0, Number(r['Min Stok'] ?? r['minStock'] ?? 5) || 5),
          unit: String(r['Satuan'] || r['unit'] || 'Pcs').trim(),
          updatedAt: now
        });
      });

      if (imported.length === 0) {
        setNotice('Tidak ditemukan baris produk valid pada file Excel.');
      } else {
        await onSaveManyProducts(imported);
        setNotice(`Berhasil mengimpor ${imported.length} produk dari file Excel.`);
      }
    } catch {
      setNotice('Gagal membaca file Excel. Pastikan format .xlsx/.xls valid.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddBundleComponent = () => {
    if (!selectedCompId) return;
    const prod = products.find((p) => p.id === selectedCompId);
    if (!prod) return;
    const qty = Math.max(1, Number(selectedCompQty) || 1);
    setBItems((prev) => {
      const exists = prev.find((i) => i.productId === prod.id);
      if (exists) {
        return prev.map((i) => (i.productId === prod.id ? { ...i, qty: i.qty + qty } : i));
      }
      return [...prev, { productId: prod.id, productName: prod.name, qty }];
    });
    setSelectedCompId('');
    setSelectedCompQty('1');
  };

  const handleSaveBundleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bName.trim() || bItems.length === 0 || !canEditProduct) return;
    const bundle: POSBundle = {
      id: `pos-b-${Date.now()}`,
      tenant_id: tenantId,
      branch_id: activeBranch.id,
      name: bName.trim(),
      sku: bSku.trim() || `BND-${Date.now().toString().slice(-3)}`,
      barcode: bBarcode.trim(),
      price: Math.max(0, Number(bPrice) || 0),
      items: bItems,
      isActive: true,
      updatedAt: new Date().toISOString()
    };
    await onSaveBundle(bundle);
    setBundleModalOpen(false);
    setBName('');
    setBSku('');
    setBBarcode('');
    setBPrice('');
    setBItems([]);
    setNotice(`Paket bundling "${bundle.name}" ditambahkan!`);
  };

  const handleSavePromoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prName.trim() || !canEditProduct) return;
    const promo: POSPromo = {
      id: `pos-pr-${Date.now()}`,
      tenant_id: tenantId,
      branch_id: activeBranch.id,
      name: prName.trim(),
      type: prType,
      code: prType === 'voucher' ? prCode.trim().toUpperCase() : undefined,
      discountType: prDiscountType,
      discountValue: Math.max(0, Number(prDiscountValue) || 0),
      minSpend: Math.max(0, Number(prMinSpend) || 0),
      isActive: true,
      updatedAt: new Date().toISOString()
    };
    await onSavePromo(promo);
    setPromoModalOpen(false);
    setPrName('');
    setPrCode('');
    setPrDiscountValue('');
    setNotice(`Promo "${promo.name}" berhasil disimpan!`);
  };

  return (
    <div className="space-y-4 pb-20 lg:pb-6">
      {!canEditProduct && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            Mode Proteksi Kasir ({activeStaff.name}): Harga modal (HPP), perubahan stok manual, dan pengeditan master produk dikunci.
          </span>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-2xl border border-slate-200 dark:border-slate-700">
        <button
          type="button"
          onClick={() => setSubTab('products')}
          className={`min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            subTab === 'products'
              ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Package className="w-4 h-4 shrink-0" />
          <span>Produk ({products.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('bundles')}
          className={`min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            subTab === 'bundles'
              ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>Bundling ({bundles.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('promos')}
          className={`min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            subTab === 'promos'
              ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Tag className="w-4 h-4 shrink-0" />
          <span>Promo ({promos.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('stock_logs')}
          className={`min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            subTab === 'stock_logs'
              ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <History className="w-4 h-4 shrink-0" />
          <span>Mutasi Stok ({stockMovements.length})</span>
        </button>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="cursor-pointer p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SUBTAB 1: PRODUK & STOK */}
      {subTab === 'products' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari SKU, barcode, atau nama produk..."
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 text-base sm:text-xs outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setOnlyLowStock((prev) => !prev)}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
                  onlyLowStock
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
                <span>Stok Tipis ({lowStockCount})</span>
              </button>

              {products.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setBarcodeTargetProduct(null);
                    setBarcodeModalOpen(true);
                  }}
                  className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-xs font-extrabold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak Barcode</span>
                </button>
              )}

              {canEditProduct && (
                <>
                  <button
                    type="button"
                    onClick={handleSyncFromERP}
                    className="min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Layers className="w-4 h-4 text-emerald-600" />
                    <span>Impor ERP</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Ekspor Excel</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => excelInputRef.current?.click()}
                    className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Impor Excel</span>
                  </button>
                  <input
                    ref={excelInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleImportExcel}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={openNewProduct}
                    className="min-h-[44px] px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Produk POS</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredProducts.map((p) => {
              const isLow = p.stock <= p.minStock;
              const margin = p.price - p.hpp;
              return (
                <div
                  key={p.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex gap-3 shadow-2xs"
                >
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center overflow-hidden p-1 shrink-0">
                    {p.imageDataUrl ? (
                      <img
                        src={p.imageDataUrl}
                        alt={p.name}
                        className="max-w-full max-h-full w-auto h-auto object-contain block"
                      />
                    ) : (
                      <Package className="w-6 h-6 text-slate-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {p.name}
                      </h4>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          isLow
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}
                      >
                        Stok: {p.stock} {p.unit}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-slate-400 truncate">
                      {p.sku} {p.barcode ? `• ${p.barcode}` : ''} • {p.category}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs tabular-nums">
                      <span className="font-black text-emerald-600 dark:text-emerald-400">
                        Jual: {rupiah(p.price)}
                      </span>
                      {canViewHPP && (
                        <>
                          <span className="text-slate-500">HPP: {rupiah(p.hpp)}</span>
                          <span className="text-[11px] text-slate-400">Laba: {rupiah(margin)}</span>
                        </>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setBarcodeTargetProduct(p);
                          setBarcodeModalOpen(true);
                        }}
                        className="min-h-[38px] px-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" /> Barcode
                      </button>
                      {canEditStockManual && (
                        <button
                          type="button"
                          onClick={() => {
                            setStockTarget(p);
                            setStockDelta('0');
                            setStockReason('Stock Opname / Koreksi Stok');
                          }}
                          className="min-h-[38px] px-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <ArrowUpDown className="w-3.5 h-3.5" /> Stok
                        </button>
                      )}
                      {canEditProduct && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditProduct(p)}
                            className="min-h-[38px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({ kind: 'product', id: p.id, label: p.name })
                            }
                            className="min-h-[38px] px-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Hapus
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 2: BUNDLING (COMBO) */}
      {subTab === 'bundles' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Penjualan paket combo otomatis memotong stok komponen produk di dalamnya.
            </p>
            {canEditProduct && (
              <button
                type="button"
                onClick={() => setBundleModalOpen(true)}
                className="min-h-[44px] px-4 rounded-xl bg-[#059669] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" /> Buat Paket Combo
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {bundles.map((b) => (
              <div
                key={b.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">{b.name}</h4>
                    <p className="text-[11px] font-mono text-slate-400">
                      {b.sku} {b.barcode ? `• ${b.barcode}` : ''}
                    </p>
                  </div>
                  <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {rupiah(b.price)}
                  </span>
                </div>

                <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 p-2.5 rounded-xl">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Komponen Paket:</p>
                  {b.items.map((item) => (
                    <div key={item.productId} className="flex justify-between">
                      <span>{item.productName}</span>
                      <span className="font-bold">× {item.qty}</span>
                    </div>
                  ))}
                </div>

                {canEditProduct && (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onSaveBundle({ ...b, isActive: !b.isActive })}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                        b.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}
                    >
                      {b.isActive ? 'Aktif di Kasir' : 'Nonaktif'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete({ kind: 'bundle', id: b.id, label: b.name })}
                      className="min-h-[40px] px-3 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Hapus
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 3: PROMO & VOUCHER */}
      {subTab === 'promos' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Atur promo otomatis berdasarkan minimal belanja atau kode voucher kasir.
            </p>
            {canEditProduct && (
              <button
                type="button"
                onClick={() => setPromoModalOpen(true)}
                className="min-h-[44px] px-4 rounded-xl bg-[#059669] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" /> Tambah Promo
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {promos.map((pr) => (
              <div
                key={pr.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mb-1 ${
                        pr.type === 'voucher'
                          ? 'bg-violet-100 text-violet-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {pr.type === 'voucher' ? `Voucher: ${pr.code}` : 'Otomatis Min. Belanja'}
                    </span>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">{pr.name}</h4>
                  </div>
                  <span className="text-sm font-black text-emerald-600 tabular-nums">
                    {pr.discountType === 'percent'
                      ? `${pr.discountValue}%`
                      : rupiah(pr.discountValue)}
                  </span>
                </div>
                <p className="text-xs text-slate-500">Min. Belanja: {rupiah(pr.minSpend)}</p>
                {canEditProduct && (
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => onSavePromo({ ...pr, isActive: !pr.isActive })}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                        pr.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}
                    >
                      {pr.isActive ? 'Promo Aktif' : 'Nonaktif'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete({ kind: 'promo', id: pr.id, label: pr.name })}
                      className="min-h-[40px] px-3 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Hapus
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 4: MUTASI STOK CABANG */}
      {subTab === 'stock_logs' && (
        <div className="space-y-3">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                Log Mutasi Stok — {activeBranch.name}
              </h4>
              <span className="text-[11px] font-mono text-slate-400">{activeBranch.code}</span>
            </div>
            {stockMovements.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">
                Belum ada riwayat mutasi stok pada cabang ini.
              </p>
            ) : (
              <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                {stockMovements.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white truncate">
                        {m.productName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {m.reason} • Oleh {m.staffName} •{' '}
                        {new Date(m.createdAt).toLocaleString('id-ID')}
                      </p>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <span
                        className={`text-xs font-black ${
                          m.delta >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {m.delta >= 0 ? `+${m.delta}` : m.delta}
                      </span>
                      <p className="text-[10px] text-slate-400">
                        {m.previousStock} → {m.nextStock}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Stock Opname / Koreksi Stok Manual */}
      {stockTarget && canEditStockManual && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Penyesuaian Stok: {stockTarget.name}
            </h4>
            <p className="text-xs text-slate-500">
              Stok saat ini: <b>{stockTarget.stock} {stockTarget.unit}</b>
            </p>
            <div>
              <label className="block text-xs font-bold mb-1">
                Perubahan (+/-) — Contoh: +10 atau -2
              </label>
              <input
                type="number"
                value={stockDelta}
                onChange={(e) => setStockDelta(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Alasan Mutasi Stok</label>
              <input
                type="text"
                value={stockReason}
                onChange={(e) => setStockReason(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStockTarget(null)}
                className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const delta = Number(stockDelta) || 0;
                  if (delta === 0) return;
                  await adjustProductStock(stockTarget.id, delta, stockReason);
                  setNotice(`Stok "${stockTarget.name}" diperbarui (${delta >= 0 ? '+' : ''}${delta}).`);
                  setStockTarget(null);
                }}
                className="min-h-[44px] rounded-xl bg-[#059669] text-white text-xs font-extrabold cursor-pointer"
              >
                Simpan Mutasi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Add/Edit Product */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg max-h-[92vh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {editingProduct ? 'Edit Produk POS' : 'Tambah Produk POS'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProductSubmit} className="p-4 overflow-y-auto space-y-3">
              {/* Connected Selector to Master Produk MinSora */}
              <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-black text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Pilih dari Daftar Produk MinSora</span>
                    </p>
                    <p className="text-[10px] text-emerald-700/90 dark:text-emerald-300/80">
                      Cari atau filter produk MinSora — seluruh data form terisi otomatis.
                    </p>
                  </div>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700 shrink-0">
                    {erpProducts.length} Produk
                  </span>
                </div>

                {erpProducts.length === 0 ? (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2">
                    Belum ada produk di modul Daftar Produk MinSora. Anda tetap dapat mengisi form secara manual.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <div className="sm:col-span-7 relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={erpPickerSearch}
                          onChange={(e) => setErpPickerSearch(e.target.value)}
                          placeholder="Cari nama, SKU, satuan produk MinSora..."
                          className="w-full min-h-[40px] rounded-xl border border-emerald-200 dark:border-emerald-700 bg-white dark:bg-slate-900 pl-8 pr-7 text-base sm:text-xs outline-none focus:border-emerald-500"
                        />
                        {erpPickerSearch && (
                          <button
                            type="button"
                            onClick={() => setErpPickerSearch('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                            aria-label="Hapus pencarian produk MinSora"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="sm:col-span-5">
                        <select
                          value={erpPickerCategory}
                          onChange={(e) => setErpPickerCategory(e.target.value)}
                          className="w-full min-h-[40px] rounded-xl border border-emerald-200 dark:border-emerald-700 bg-white dark:bg-slate-900 px-2.5 text-base sm:text-xs font-semibold outline-none focus:border-emerald-500"
                        >
                          <option value="">Semua Kategori ({erpProducts.length})</option>
                          {erpCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <select
                      value={selectedErpProduct ? String(selectedErpProduct.id) : ''}
                      onChange={(e) => {
                        const found = filteredErpProducts.find(
                          (ep) => String(ep.id) === e.target.value
                        );
                        if (found) handleSelectErpProductForForm(found);
                      }}
                      className="w-full min-h-[40px] rounded-xl border border-emerald-200 dark:border-emerald-700 bg-white dark:bg-slate-900 px-3 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
                    >
                      <option value="">
                        -- Seleksi Cepat dari Daftar Produk ({filteredErpProducts.length} tersedia) --
                      </option>
                      {filteredErpProducts.map((ep) => (
                        <option key={ep.id} value={String(ep.id)}>
                          {ep.name} ({ep.code || `MS-${ep.id}`}) • {ep.category || 'Umum'} • Stok:{' '}
                          {resolveStockForErpProduct(ep)} {ep.unit || 'Pcs'}
                        </option>
                      ))}
                    </select>

                    <div className="max-h-40 overflow-y-auto space-y-1.5 pr-0.5">
                      {filteredErpProducts.length === 0 ? (
                        <p className="text-[11px] text-slate-500 text-center py-2">
                          Produk MinSora tidak ditemukan.
                        </p>
                      ) : (
                        filteredErpProducts.map((ep) => {
                          const isSelected = selectedErpProduct?.id === ep.id;
                          const alreadyInPos = products.some(
                            (posP) =>
                              posP.erpProductId === ep.id ||
                              posP.sku.toLowerCase() === (ep.code || '').trim().toLowerCase()
                          );
                          const hppInfo = getLatestHppForErpProduct(ep);
                          const previewPrice =
                            typeof ep.sellingPrice === 'number' && ep.sellingPrice > 0
                              ? ep.sellingPrice
                              : hppInfo?.selling || 0;
                          const erpStock = resolveStockForErpProduct(ep);
                          return (
                            <button
                              key={ep.id}
                              type="button"
                              onClick={() => handleSelectErpProductForForm(ep)}
                              className={`w-full p-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                                isSelected
                                  ? 'bg-[#059669] border-[#059669] text-white shadow-xs'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-extrabold truncate">{ep.name}</span>
                                  {alreadyInPos && !isSelected && (
                                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                                      Sudah di POS
                                    </span>
                                  )}
                                </div>
                                <p
                                  className={`text-[10px] truncate mt-0.5 ${
                                    isSelected ? 'text-emerald-100' : 'text-slate-500'
                                  }`}
                                >
                                  {ep.code} • {ep.category || 'Umum'} • {ep.unit || 'Pcs'} • Stok: {erpStock}
                                  {previewPrice > 0 ? ` • Jual: ${rupiah(previewPrice)}` : ''}
                                </p>
                              </div>
                              <span
                                className={`text-[10px] font-extrabold shrink-0 ${
                                  isSelected ? 'text-white' : 'text-emerald-600'
                                }`}
                              >
                                {isSelected ? 'Terpilih ✓' : 'Pilih'}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>

                    {erpAutoFillNote && (
                      <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 bg-white/90 dark:bg-slate-900/90 border border-emerald-200 dark:border-emerald-700 rounded-xl px-2.5 py-1.5 flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{erpAutoFillNote}</span>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="flex items-center gap-3">
                <div className="w-20 h-20 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden p-1.5 shrink-0">
                  {pImage ? (
                    <img
                      src={pImage}
                      alt="Preview"
                      className="max-w-full max-h-full w-auto h-auto object-contain block"
                    />
                  ) : (
                    <ImagePlus className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 space-y-1">
                  <label className="inline-flex min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isCompressingImg ? 'Mengompres...' : 'Unggah Foto (Auto-Kompres)'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <p className="text-[10px] text-slate-400">
                    Proporsional (maks 400px), tampil utuh tanpa terpotong di HP.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Nama Produk *</label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold mb-1">SKU</label>
                  <input
                    type="text"
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Barcode (Otomatis EAN-13)</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={pBarcode}
                      onChange={(e) => setPBarcode(e.target.value)}
                      placeholder="Otomatis terisi"
                      className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm font-mono outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPBarcode(generateEan13Barcode(`${pSku}-${pName}-${Date.now()}`))
                      }
                      title="Generate ulang barcode EAN-13"
                      aria-label="Generate ulang barcode"
                      className="min-h-[44px] min-w-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    {editingProduct && (
                      <button
                        type="button"
                        onClick={() => {
                          setBarcodeTargetProduct({
                            ...editingProduct,
                            name: pName.trim() || editingProduct.name,
                            sku: pSku.trim() || editingProduct.sku,
                            barcode: pBarcode.trim() || editingProduct.barcode,
                            price: Number(pPrice) || editingProduct.price
                          });
                          setBarcodeModalOpen(true);
                        }}
                        title="Cetak stiker barcode thermal"
                        aria-label="Cetak barcode produk"
                        className="min-h-[44px] min-w-[40px] rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700 flex items-center justify-center text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer shrink-0"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="relative">
                  <label className="block text-xs font-bold mb-1">Kategori</label>
                  <button
                    type="button"
                    onClick={() => setCategoryDropdownOpen((prev) => !prev)}
                    aria-expanded={categoryDropdownOpen}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-left text-base sm:text-sm text-slate-900 dark:text-white flex items-center justify-between gap-2 cursor-pointer focus:border-emerald-500"
                  >
                    <span className="truncate font-semibold">{pCategory || 'Pilih Kategori'}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                        categoryDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {categoryDropdownOpen && (
                    <div className="mt-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-2 space-y-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={categorySearch}
                          onChange={(e) => setCategorySearch(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && trimmedCatSearch) {
                              e.preventDefault();
                              handleSelectOrAddCategory(trimmedCatSearch, canAddTypedCategory);
                            }
                          }}
                          placeholder="Cari atau ketik kategori baru..."
                          className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-8 text-base sm:text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                        />
                        {categorySearch && (
                          <button
                            type="button"
                            onClick={() => setCategorySearch('')}
                            aria-label="Hapus pencarian kategori"
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {canAddTypedCategory && (
                        <button
                          type="button"
                          onClick={() => handleSelectOrAddCategory(trimmedCatSearch, true)}
                          className="w-full min-h-[44px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer text-left"
                        >
                          <Plus className="w-4 h-4 shrink-0" />
                          <span className="truncate">Tambah Kategori &quot;{trimmedCatSearch}&quot;</span>
                        </button>
                      )}

                      <div className="max-h-40 overflow-y-auto space-y-1">
                        {filteredCategories.length === 0 ? (
                          <p className="text-[11px] text-slate-400 text-center py-2">
                            Kategori tidak ditemukan. Ketik nama lalu klik Tambah Kategori.
                          </p>
                        ) : (
                          filteredCategories.map((cat) => {
                            const selected = cat.toLowerCase() === pCategory.toLowerCase();
                            return (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => handleSelectOrAddCategory(cat, false)}
                                className={`w-full min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                  selected
                                    ? 'bg-[#059669] text-white'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                <span className="truncate">{cat}</span>
                                {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Satuan Dasar</label>
                  <input
                    type="text"
                    value={pUnit}
                    onChange={(e) => setPUnit(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className={`grid ${canViewHPP ? 'grid-cols-2' : 'grid-cols-1'} gap-2.5`}>
                <div>
                  <label className="block text-xs font-bold mb-1">Harga Jual (Rp) *</label>
                  <input
                    type="number"
                    required
                    inputMode="numeric"
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none focus:border-emerald-500 tabular-nums"
                  />
                </div>
                {canViewHPP && (
                  <div>
                    <label className="block text-xs font-bold mb-1">Modal / HPP (Rp)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={pHpp}
                      onChange={(e) => setPHpp(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none focus:border-emerald-500 tabular-nums"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold mb-1">Stok Saat Ini</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    disabled={!canEditStockManual}
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none focus:border-emerald-500 tabular-nums disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Batas Stok Tipis</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={pMinStock}
                    onChange={(e) => setPMinStock(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none focus:border-emerald-500 tabular-nums"
                  />
                </div>
              </div>

              {/* Plugin: Multi-Satuan */}
              {multiUnitEnabled && (
                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
                  <span className="text-xs font-black text-emerald-800 dark:text-emerald-200 block">
                    Plugin Multi-Satuan (Box / Pack / Lusin)
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="text"
                      value={newMuName}
                      onChange={(e) => setNewMuName(e.target.value)}
                      placeholder="Box"
                      className="min-h-[38px] rounded-lg border border-slate-200 bg-white dark:bg-slate-900 px-2 text-xs"
                    />
                    <input
                      type="number"
                      value={newMuConv}
                      onChange={(e) => setNewMuConv(e.target.value)}
                      placeholder="Isi (12)"
                      className="min-h-[38px] rounded-lg border border-slate-200 bg-white dark:bg-slate-900 px-2 text-xs tabular-nums"
                    />
                    <input
                      type="number"
                      value={newMuPrice}
                      onChange={(e) => setNewMuPrice(e.target.value)}
                      placeholder="Harga Box"
                      className="min-h-[38px] rounded-lg border border-slate-200 bg-white dark:bg-slate-900 px-2 text-xs tabular-nums"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newMuName.trim()) return;
                      setPMultiUnits((prev) => [
                        ...prev,
                        {
                          name: newMuName.trim(),
                          conversion: Math.max(2, Number(newMuConv) || 12),
                          price: Math.max(0, Number(newMuPrice) || 0)
                        }
                      ]);
                      setNewMuName('');
                      setNewMuPrice('');
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                  >
                    + Tambah Satuan
                  </button>
                  {pMultiUnits.length > 0 && (
                    <div className="space-y-1">
                      {pMultiUnits.map((mu, idx) => (
                        <div
                          key={`${mu.name}-${idx}`}
                          className="flex items-center justify-between text-xs bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-lg"
                        >
                          <span>
                            1 {mu.name} = {mu.conversion} {pUnit} ({rupiah(mu.price)})
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setPMultiUnits((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-rose-500 font-bold cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Plugin: IMEI / SN */}
              {imeiEnabled && (
                <label className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-xs font-bold text-sky-900 dark:text-sky-200">
                    Wajib input IMEI / Serial Number saat transaksi kasir
                  </span>
                  <input
                    type="checkbox"
                    checked={pRequiresImei}
                    onChange={(e) => setPRequiresImei(e.target.checked)}
                    className="w-5 h-5 accent-emerald-600 cursor-pointer"
                  />
                </label>
              )}

              {/* Plugin: Bahan Baku */}
              {rawMaterialsEnabled && (
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Resep / Bahan Baku Terkait (ERP)
                  </label>
                  <input
                    type="text"
                    value={pRawMaterialNote}
                    onChange={(e) => setPRawMaterialNote(e.target.value)}
                    list="erp-ingredients-list"
                    placeholder="Contoh: Kopi Arabika 20gr + Susu 150ml"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs outline-none"
                  />
                  {erpIngredients.length > 0 && (
                    <datalist id="erp-ingredients-list">
                      {erpIngredients.map((ing) => (
                        <option key={ing.id} value={`${ing.name} (${ing.stock} ${ing.unit})`} />
                      ))}
                    </datalist>
                  )}
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-black text-sm cursor-pointer"
              >
                Simpan Produk
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add Bundle */}
      {bundleModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg max-h-[92vh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Buat Paket Bundling / Combo
              </h3>
              <button
                type="button"
                onClick={() => setBundleModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveBundleSubmit} className="p-4 overflow-y-auto space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Nama Paket Combo *</label>
                <input
                  type="text"
                  required
                  value={bName}
                  onChange={(e) => setBName(e.target.value)}
                  placeholder="Mis. Paket Hemat Berdua"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold mb-1">SKU Paket</label>
                  <input
                    type="text"
                    value={bSku}
                    onChange={(e) => setBSku(e.target.value)}
                    placeholder="BND-002"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Harga Paket (Rp) *</label>
                  <input
                    type="number"
                    required
                    inputMode="numeric"
                    value={bPrice}
                    onChange={(e) => setBPrice(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none tabular-nums"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-2">
                <label className="block text-xs font-bold">Tambah Komponen Produk</label>
                <div className="flex gap-2">
                  <select
                    value={selectedCompId}
                    onChange={(e) => setSelectedCompId(e.target.value)}
                    className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-base sm:text-xs"
                  >
                    <option value="">-- Pilih Produk --</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({rupiah(p.price)})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={selectedCompQty}
                    onChange={(e) => setSelectedCompQty(e.target.value)}
                    className="w-16 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-center text-base sm:text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddBundleComponent}
                    className="min-h-[44px] px-3 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                  >
                    Tambah
                  </button>
                </div>

                {bItems.length > 0 && (
                  <div className="space-y-1 pt-1">
                    {bItems.map((bi) => (
                      <div
                        key={bi.productId}
                        className="flex items-center justify-between text-xs bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-lg"
                      >
                        <span>
                          {bi.productName} × {bi.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setBItems((prev) => prev.filter((x) => x.productId !== bi.productId))
                          }
                          className="text-rose-500 font-bold cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={bItems.length === 0}
                className="w-full min-h-[46px] rounded-xl bg-[#059669] text-white font-black text-sm cursor-pointer disabled:opacity-50"
              >
                Simpan Paket Bundling
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add Promo */}
      {promoModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Buat Promo / Voucher Kasir
              </h3>
              <button
                type="button"
                onClick={() => setPromoModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSavePromoSubmit} className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Nama Promo *</label>
                <input
                  type="text"
                  required
                  value={prName}
                  onChange={(e) => setPrName(e.target.value)}
                  placeholder="Mis. Diskon Akhir Pekan"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold mb-1">Jenis Promo</label>
                  <select
                    value={prType}
                    onChange={(e) => setPrType(e.target.value as 'auto_min_spend' | 'voucher')}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs"
                  >
                    <option value="auto_min_spend">Otomatis Min. Belanja</option>
                    <option value="voucher">Kode Voucher</option>
                  </select>
                </div>
                {prType === 'voucher' && (
                  <div>
                    <label className="block text-xs font-bold mb-1">Kode Voucher *</label>
                    <input
                      type="text"
                      required
                      value={prCode}
                      onChange={(e) => setPrCode(e.target.value)}
                      placeholder="HEMAT20"
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm uppercase outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold mb-1">Tipe Potongan</label>
                  <select
                    value={prDiscountType}
                    onChange={(e) => setPrDiscountType(e.target.value as 'percent' | 'fixed')}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-xs"
                  >
                    <option value="fixed">Nominal (Rp)</option>
                    <option value="percent">Persentase (%)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Nilai Diskon *</label>
                  <input
                    type="number"
                    required
                    inputMode="numeric"
                    value={prDiscountValue}
                    onChange={(e) => setPrDiscountValue(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Minimal Belanja (Rp)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={prMinSpend}
                  onChange={(e) => setPrMinSpend(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm outline-none tabular-nums"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-[#059669] text-white font-black text-sm cursor-pointer"
              >
                Simpan Promo
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Delete Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <h4 className="text-base font-black text-slate-900 dark:text-white">
              Konfirmasi Hapus
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Yakin ingin menghapus <b>{confirmDelete.label}</b> dari database lokal POS?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = confirmDelete;
                  setConfirmDelete(null);
                  if (target.kind === 'product') await onDeleteProduct(target.id);
                  if (target.kind === 'bundle') await onDeleteBundle(target.id);
                  if (target.kind === 'promo') await onDeletePromo(target.id);
                }}
                className="min-h-[44px] rounded-xl bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Cetak Barcode Produk Thermal & Label */}
      <POSBarcodePrintModal
        isOpen={barcodeModalOpen}
        onClose={() => setBarcodeModalOpen(false)}
        products={products}
        initialProduct={barcodeTargetProduct}
        storeName={settings.storeName}
      />
    </div>
  );
};
