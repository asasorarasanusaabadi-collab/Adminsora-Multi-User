import React, { useEffect, useMemo, useState } from 'react';
import JsBarcode from 'jsbarcode';
import jsPDF from 'jspdf';
import {
  Bluetooth,
  Check,
  Download,
  Eye,
  Minus,
  Plus,
  Printer,
  QrCode,
  Ruler,
  Search,
  Sliders,
  X
} from 'lucide-react';
import { POSProduct } from '../../types/pos';
import { rupiah } from '../../utils/formatters';
import { BarcodeRenderer } from '../BarcodeRenderer';
import { printHtmlInIframe, savePdfSafely } from '../../utils/pdfHelper';
import {
  isWebBluetoothSupported,
  printBarcodeLabelsViaBluetooth
} from '../../utils/escPosPrinter';

export interface BarcodeLabelPreset {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  badge: string;
  description: string;
  isRoll?: boolean;
}

export const BARCODE_LABEL_PRESETS: BarcodeLabelPreset[] = [
  {
    id: '30x20',
    name: '30 × 20 mm',
    widthMm: 30,
    heightMm: 20,
    badge: 'Mini Retail',
    description: 'Stiker harga & barcode mini kemasan kecil (3 × 2 cm)'
  },
  {
    id: '40x30',
    name: '40 × 30 mm',
    widthMm: 40,
    heightMm: 30,
    badge: 'Populer',
    description: 'Standar stiker barcode thermal toko & rak (4 × 3 cm)'
  },
  {
    id: '50x25',
    name: '50 × 25 mm',
    widthMm: 50,
    heightMm: 25,
    badge: 'Segel Box',
    description: 'Standar stiker thermal kotak makanan / segel (5 × 2.5 cm)'
  },
  {
    id: '60x40',
    name: '60 × 40 mm',
    widthMm: 60,
    heightMm: 40,
    badge: 'Besar',
    description: 'Stiker toples, pouch besar & dus karton (6 × 4 cm)'
  },
  {
    id: '58mm',
    name: 'Roll Kasir 58 mm',
    widthMm: 58,
    heightMm: 35,
    badge: 'Struk 58mm',
    description: 'Cetak langsung pada kertas roll thermal kasir 58mm',
    isRoll: true
  },
  {
    id: '80mm',
    name: 'Roll Kasir 80 mm',
    widthMm: 80,
    heightMm: 40,
    badge: 'Struk 80mm',
    description: 'Cetak langsung pada kertas roll thermal kasir 80mm',
    isRoll: true
  }
];

interface POSBarcodePrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: POSProduct[];
  initialProduct?: POSProduct | null;
  storeName?: string;
}

function isValidEan13(code: string): boolean {
  if (!/^\d{13}$/.test(code)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = Number(code[i]);
    sum += i % 2 === 0 ? d : d * 3;
  }
  return (10 - (sum % 10)) % 10 === Number(code[12]);
}

function generateBarcodePngDataUrl(code: string, widthPx = 4): string | null {
  const clean = (code || '').trim();
  if (!clean) return null;
  const format = isValidEan13(clean) ? 'EAN13' : 'CODE128';
  const renderWith = (fmt: string) => {
    const canvas = document.createElement('canvas');
    JsBarcode(canvas, clean, {
      format: fmt,
      width: widthPx,
      height: 80,
      displayValue: false,
      margin: 4,
      lineColor: '#000000',
      background: '#ffffff'
    });
    return canvas.toDataURL('image/png');
  };
  try {
    return renderWith(format);
  } catch {
    try {
      return renderWith('CODE128');
    } catch {
      return null;
    }
  }
}

function generateBarcodeSvgHtml(code: string): string {
  const clean = (code || '').trim();
  if (!clean) return '';
  const format = isValidEan13(clean) ? 'EAN13' : 'CODE128';
  const build = (fmt: string) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    JsBarcode(svg, clean, {
      format: fmt,
      width: 2,
      height: 52,
      displayValue: false,
      margin: 0,
      lineColor: '#000000',
      background: 'transparent'
    });
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.style.width = '100%';
    svg.style.height = '100%';
    return svg.outerHTML;
  };
  try {
    return build(format);
  } catch {
    try {
      return build('CODE128');
    } catch {
      return '';
    }
  }
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const POSBarcodePrintModal: React.FC<POSBarcodePrintModalProps> = ({
  isOpen,
  onClose,
  products,
  initialProduct = null,
  storeName = 'Kasir Minsora'
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>('40x30');
  const [customWidthMm, setCustomWidthMm] = useState<number>(40);
  const [customHeightMm, setCustomHeightMm] = useState<number>(30);
  const [showStoreName, setShowStoreName] = useState<boolean>(false);
  const [showPrice, setShowPrice] = useState<boolean>(true);
  const [showSku, setShowSku] = useState<boolean>(true);
  const [pickerSearch, setPickerSearch] = useState<string>('');
  const [selectedQtyById, setSelectedQtyById] = useState<Record<string, number>>({});
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [isBtPrinting, setIsBtPrinting] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setStatusMessage('');
    setPickerSearch('');
    if (initialProduct) {
      setSelectedQtyById({ [initialProduct.id]: 1 });
    } else if (products.length > 0) {
      setSelectedQtyById({ [products[0].id]: 1 });
    } else {
      setSelectedQtyById({});
    }
  }, [isOpen, initialProduct, products]);

  const activeSize = useMemo(() => {
    if (selectedPresetId === 'custom') {
      return {
        id: 'custom',
        name: `${customWidthMm} × ${customHeightMm} mm`,
        widthMm: Math.max(20, Math.min(120, Number(customWidthMm) || 40)),
        heightMm: Math.max(12, Math.min(180, Number(customHeightMm) || 30)),
        badge: 'Kustom',
        description: 'Ukuran label thermal sesuai pengaturan manual (mm)',
        isRoll: false
      };
    }
    return BARCODE_LABEL_PRESETS.find((p) => p.id === selectedPresetId) || BARCODE_LABEL_PRESETS[1];
  }, [selectedPresetId, customWidthMm, customHeightMm]);

  const filteredProducts = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [products, pickerSearch]);

  const printQueue = useMemo(() => {
    return products
      .filter((p) => (selectedQtyById[p.id] || 0) > 0)
      .map((p) => ({
        product: p,
        qty: Math.max(1, Math.min(200, Math.round(selectedQtyById[p.id] || 1))),
        code: (p.barcode || p.sku || p.id).trim()
      }));
  }, [products, selectedQtyById]);

  const totalLabelsCount = useMemo(
    () => printQueue.reduce((sum, item) => sum + item.qty, 0),
    [printQueue]
  );

  const previewTarget = printQueue[0]?.product || initialProduct || products[0] || null;

  if (!isOpen) return null;

  const toggleProductSelection = (prod: POSProduct) => {
    setSelectedQtyById((prev) => {
      const next = { ...prev };
      if ((next[prod.id] || 0) > 0) {
        delete next[prod.id];
      } else {
        next[prod.id] = 1;
      }
      return next;
    });
  };

  const setProductQty = (prodId: string, qty: number) => {
    const clamped = Math.max(0, Math.min(200, Math.round(qty || 0)));
    setSelectedQtyById((prev) => {
      const next = { ...prev };
      if (clamped <= 0) {
        delete next[prodId];
      } else {
        next[prodId] = clamped;
      }
      return next;
    });
  };

  const applyQuickQtyAll = (qty: number) => {
    if (printQueue.length === 0) return;
    setSelectedQtyById((prev) => {
      const next = { ...prev };
      for (const item of printQueue) {
        next[item.product.id] = Math.max(1, Math.min(200, qty));
      }
      return next;
    });
  };

  const handlePrintThermalBrowser = () => {
    if (printQueue.length === 0) return;
    const { widthMm, heightMm } = activeSize;
    const isTiny = heightMm <= 24 || widthMm <= 34;
    const isMedium = !isTiny && heightMm <= 32;

    const nameSize = isTiny ? '6.5pt' : isMedium ? '8pt' : '9.5pt';
    const priceSize = isTiny ? '7.5pt' : isMedium ? '9.5pt' : '11pt';
    const metaSize = isTiny ? '5.2pt' : isMedium ? '6pt' : '7pt';
    const storeSize = isTiny ? '5pt' : '6.2pt';
    const codeTextSize = isTiny ? '6pt' : isMedium ? '7pt' : '8pt';
    const padMm = isTiny ? 1.2 : 2;

    const pagesHtml: string[] = [];
    for (const item of printQueue) {
      const svgMarkup = generateBarcodeSvgHtml(item.code);
      for (let i = 0; i < item.qty; i++) {
        pagesHtml.push(`
          <div class="label-page">
            ${
              showStoreName && storeName
                ? `<div class="store">${escapeHtml(storeName)}</div>`
                : ''
            }
            <div class="prod-name">${escapeHtml(item.product.name)}</div>
            ${
              showPrice
                ? `<div class="price">${escapeHtml(rupiah(item.product.price))}</div>`
                : ''
            }
            <div class="barcode-box">${svgMarkup}</div>
            <div class="code-line">
              <span>${escapeHtml(item.code)}</span>
              ${
                showSku && item.product.sku && item.product.sku !== item.code
                  ? `<span> • ${escapeHtml(item.product.sku)}</span>`
                  : ''
              }
            </div>
          </div>
        `);
      }
    }

    const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Cetak Label Barcode Thermal (${widthMm}x${heightMm}mm)</title>
  <style>
    @page {
      size: ${widthMm}mm ${heightMm}mm;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: ${widthMm}mm;
      background: #ffffff;
      color: #000000;
      font-family: Arial, Helvetica, sans-serif;
    }
    .label-page {
      width: ${widthMm}mm;
      height: ${heightMm}mm;
      padding: ${padMm}mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      text-align: center;
      overflow: hidden;
      page-break-after: always;
      break-after: page;
    }
    .label-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .store {
      font-size: ${storeSize};
      font-weight: 700;
      letter-spacing: 0.2px;
      text-transform: uppercase;
      line-height: 1.05;
      max-width: 100%;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .prod-name {
      font-size: ${nameSize};
      font-weight: 800;
      line-height: 1.1;
      max-width: 100%;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .price {
      font-size: ${priceSize};
      font-weight: 900;
      line-height: 1.05;
    }
    .barcode-box {
      width: 94%;
      flex: 1;
      min-height: 5mm;
      max-height: ${Math.max(7, heightMm * 0.44)}mm;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .barcode-box svg {
      width: 100%;
      height: 100%;
    }
    .code-line {
      font-family: 'Courier New', Courier, monospace;
      font-size: ${codeTextSize};
      font-weight: 700;
      line-height: 1.05;
      letter-spacing: 0.4px;
      max-width: 100%;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .meta {
      font-size: ${metaSize};
    }
  </style>
</head>
<body>
  ${pagesHtml.join('\n')}
</body>
</html>`;

    printHtmlInIframe(html, () => {
      setStatusMessage(
        'Dialog cetak browser diblokir. Gunakan tombol "Download PDF Label" di samping.'
      );
    });
    setStatusMessage(
      `Menyiapkan cetak ${totalLabelsCount} label barcode ukuran ${activeSize.name}.`
    );
  };

  const handleDownloadPdf = () => {
    if (printQueue.length === 0) return;
    const { widthMm, heightMm } = activeSize;
    const orientation = widthMm >= heightMm ? 'landscape' : 'portrait';
    const doc = new jsPDF({
      orientation,
      unit: 'mm',
      format: [widthMm, heightMm]
    });

    const isTiny = heightMm <= 24 || widthMm <= 34;
    const padX = isTiny ? 1.5 : 2.2;
    const padY = isTiny ? 1.3 : 2;
    let pageIdx = 0;

    for (const item of printQueue) {
      const pngDataUrl = generateBarcodePngDataUrl(item.code, 4);
      for (let i = 0; i < item.qty; i++) {
        if (pageIdx > 0) {
          doc.addPage([widthMm, heightMm], orientation);
        }
        pageIdx++;

        let y = padY + 2;
        const centerX = widthMm / 2;
        const usableW = widthMm - padX * 2;

        if (showStoreName && storeName) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(isTiny ? 4.8 : 6);
          doc.text(storeName.slice(0, 28), centerX, y, { align: 'center', maxWidth: usableW });
          y += isTiny ? 2.2 : 2.8;
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isTiny ? 6 : 8);
        const nameLines = doc.splitTextToSize(item.product.name, usableW).slice(0, 2);
        doc.text(nameLines, centerX, y, { align: 'center' });
        y += nameLines.length * (isTiny ? 2.5 : 3.2);

        if (showPrice) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(isTiny ? 7 : 9.5);
          doc.text(rupiah(item.product.price), centerX, y, { align: 'center' });
          y += isTiny ? 2.8 : 3.6;
        }

        const bottomReserve = isTiny ? 3.2 : 4.2;
        const bcH = Math.max(4.5, heightMm - y - bottomReserve - padY);
        const bcW = usableW * 0.94;
        if (pngDataUrl) {
          doc.addImage(pngDataUrl, 'PNG', (widthMm - bcW) / 2, y, bcW, bcH);
        }

        doc.setFont('courier', 'bold');
        doc.setFontSize(isTiny ? 5.5 : 7);
        const footerCode =
          showSku && item.product.sku && item.product.sku !== item.code
            ? `${item.code} • ${item.product.sku}`
            : item.code;
        doc.text(footerCode, centerX, heightMm - padY, { align: 'center', maxWidth: usableW });
      }
    }

    const filename = `Barcode_POS_${widthMm}x${heightMm}mm_${totalLabelsCount}pcs.pdf`;
    savePdfSafely(doc, filename);
    setStatusMessage(`File PDF (${totalLabelsCount} stiker ukuran ${activeSize.name}) berhasil diunduh.`);
  };

  const handlePrintBluetooth = async () => {
    if (printQueue.length === 0) return;
    setIsBtPrinting(true);
    setStatusMessage('');
    try {
      const btPaperWidth: '58mm' | '80mm' = activeSize.widthMm >= 72 ? '80mm' : '58mm';
      const printerName = await printBarcodeLabelsViaBluetooth(
        printQueue.map((item) => ({
          name: item.product.name,
          barcode: item.code,
          sku: item.product.sku,
          price: item.product.price,
          qty: item.qty
        })),
        {
          showStoreName,
          storeName,
          showPrice,
          showSku,
          paperWidth: btPaperWidth
        }
      );
      setStatusMessage(
        `Berhasil mencetak ${totalLabelsCount} label barcode ke ${printerName} (${btPaperWidth}).`
      );
    } catch (err: any) {
      setStatusMessage(err?.message || 'Gagal mencetak barcode via Bluetooth ESC/POS.');
    } finally {
      setIsBtPrinting(false);
    }
  };

  // Scale factor for clean preview on screen (1 mm ≈ 4.5 px, bounded so huge labels fit nicely)
  const previewScalePxPerMm = activeSize.widthMm >= 70 ? 3.4 : 4.6;
  const previewW = Math.round(activeSize.widthMm * previewScalePxPerMm);
  const previewH = Math.round(activeSize.heightMm * previewScalePxPerMm);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-4xl max-h-[94vh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5 text-emerald-600" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                Cetak Barcode Produk (Printer Thermal &amp; Label)
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                Pilih ukuran kertas label thermal, atur jumlah cetak, dan cetak langsung ke printer.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup cetak barcode"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Product Selection & Quantities */}
          <div className="lg:col-span-6 space-y-4">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Ruler className="w-4 h-4 text-emerald-600" />
                  1. Pilih Ukuran Kertas Label
                </span>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  {activeSize.name}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {BARCODE_LABEL_PRESETS.map((preset) => {
                  const active = selectedPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedPresetId(preset.id)}
                      className={`min-h-[54px] p-2 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-[#059669] border-[#059669] text-white shadow-xs'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-emerald-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-black leading-tight">{preset.name}</span>
                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </div>
                      <span
                        className={`text-[9px] block mt-0.5 truncate ${
                          active ? 'text-emerald-100' : 'text-slate-500'
                        }`}
                      >
                        {preset.badge}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedPresetId('custom')}
                  className={`w-full min-h-[38px] px-3 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer ${
                    selectedPresetId === 'custom'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-800 dark:text-emerald-200'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span>Ukuran Kustom (mm)</span>
                  <span className="text-[11px] font-mono">
                    {customWidthMm} × {customHeightMm} mm
                  </span>
                </button>

                {selectedPresetId === 'custom' && (
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">
                        Lebar Label (mm)
                      </label>
                      <input
                        type="number"
                        min={20}
                        max={120}
                        value={customWidthMm}
                        onChange={(e) => setCustomWidthMm(Number(e.target.value))}
                        className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">
                        Tinggi Label (mm)
                      </label>
                      <input
                        type="number"
                        min={12}
                        max={180}
                        value={customHeightMm}
                        onChange={(e) => setCustomHeightMm(Number(e.target.value))}
                        className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-bold tabular-nums"
                      />
                    </div>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-slate-500">{activeSize.description}</p>
            </div>

            {/* Product Multi-Selector + Qty */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                  2. Produk &amp; Jumlah Label ({totalLabelsCount} stiker)
                </span>
                {printQueue.length > 0 && (
                  <div className="flex items-center gap-1">
                    {[1, 5, 10, 20].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => applyQuickQtyAll(n)}
                        className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-extrabold text-slate-700 dark:text-slate-200 hover:border-emerald-500 cursor-pointer"
                      >
                        ×{n}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Cari produk, SKU, atau kode barcode..."
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-3 text-base sm:text-xs outline-none focus:border-emerald-500"
                />
              </div>

              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
                {filteredProducts.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">
                    Belum ada produk POS yang sesuai.
                  </p>
                ) : (
                  filteredProducts.map((p) => {
                    const qty = selectedQtyById[p.id] || 0;
                    const isChecked = qty > 0;
                    const code = (p.barcode || p.sku || p.id).trim();
                    return (
                      <div
                        key={p.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                          isChecked
                            ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-500'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleProductSelection(p)}
                          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                              isChecked
                                ? 'bg-[#059669] border-[#059669] text-white'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {isChecked && <Check className="w-3.5 h-3.5" />}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                              {p.name}
                            </p>
                            <p className="text-[10px] font-mono text-slate-500 truncate">
                              {code} • {rupiah(p.price)}
                            </p>
                          </div>
                        </button>

                        {isChecked && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setProductQty(p.id, qty - 1)}
                              className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                              aria-label="Kurangi jumlah label"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={200}
                              value={qty}
                              onChange={(e) => setProductQty(p.id, Number(e.target.value))}
                              className="w-12 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-center text-xs font-black tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => setProductQty(p.id, qty + 1)}
                              className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                              aria-label="Tambah jumlah label"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Right: Live Label Preview, Toggles & Print Buttons */}
          <div className="lg:col-span-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-emerald-600" />
                  Live Preview Stiker Barcode
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  {activeSize.widthMm} × {activeSize.heightMm} mm
                </span>
              </div>

              {/* Preview Box */}
              <div className="p-5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center min-h-[210px] overflow-x-auto">
                {previewTarget ? (
                  <div
                    style={{
                      width: `${previewW}px`,
                      height: `${previewH}px`
                    }}
                    className="bg-white text-slate-950 rounded-lg border border-slate-300 shadow-md p-2 flex flex-col items-center justify-between text-center overflow-hidden shrink-0"
                  >
                    {showStoreName && storeName && (
                      <div className="text-[8px] font-extrabold uppercase tracking-wider text-slate-600 truncate max-w-full">
                        {storeName}
                      </div>
                    )}
                    <div className="text-[11px] font-black leading-tight text-slate-900 line-clamp-2 max-w-full">
                      {previewTarget.name}
                    </div>
                    {showPrice && (
                      <div className="text-xs font-black text-slate-950 tabular-nums leading-none">
                        {rupiah(previewTarget.price)}
                      </div>
                    )}
                    <div className="w-[92%] flex-1 min-h-[22px] flex items-center justify-center overflow-hidden">
                      <BarcodeRenderer
                        value={(previewTarget.barcode || previewTarget.sku || previewTarget.id).trim()}
                        format="AUTO"
                        height={Math.max(22, Math.round(previewH * 0.36))}
                        width={activeSize.widthMm <= 34 ? 1.15 : 1.5}
                        displayValue={false}
                        className="max-w-full max-h-full"
                      />
                    </div>
                    <div className="text-[9px] font-mono font-bold text-slate-900 truncate max-w-full leading-none">
                      {(previewTarget.barcode || previewTarget.sku || previewTarget.id).trim()}
                      {showSku &&
                      previewTarget.sku &&
                      previewTarget.sku !== previewTarget.barcode
                        ? ` • ${previewTarget.sku}`
                        : ''}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">
                    Pilih minimal satu produk untuk melihat pratinjau barcode.
                  </p>
                )}
              </div>

              {/* Info Toggles */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2">
                <p className="text-[11px] font-black text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-emerald-600" />
                  Isi Stiker Barcode:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-semibold">
                  <label className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showPrice}
                      onChange={(e) => setShowPrice(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    <span>Harga Jual</span>
                  </label>
                  <label className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showSku}
                      onChange={(e) => setShowSku(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    <span>Kode SKU</span>
                  </label>
                  <label className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showStoreName}
                      onChange={(e) => setShowStoreName(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    <span>Nama Toko</span>
                  </label>
                </div>
              </div>
            </div>

            {statusMessage && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                {statusMessage}
              </div>
            )}

            {/* Print Actions */}
            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={printQueue.length === 0}
                  onClick={handlePrintThermalBrowser}
                  className="min-h-[46px] px-4 rounded-xl bg-[#059669] hover:bg-[#047857] disabled:opacity-45 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Printer className="w-4 h-4 shrink-0" />
                  <span>Cetak Thermal ({totalLabelsCount} Stiker)</span>
                </button>
                <button
                  type="button"
                  disabled={printQueue.length === 0}
                  onClick={handleDownloadPdf}
                  className="min-h-[46px] px-4 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 disabled:opacity-45 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Download PDF ({activeSize.widthMm}×{activeSize.heightMm}mm)</span>
                </button>
              </div>

              {isWebBluetoothSupported() && (
                <button
                  type="button"
                  disabled={printQueue.length === 0 || isBtPrinting}
                  onClick={handlePrintBluetooth}
                  className="w-full min-h-[42px] px-4 rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/50 dark:hover:bg-sky-900/50 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
                >
                  <Bluetooth className="w-4 h-4 shrink-0" />
                  <span>
                    {isBtPrinting
                      ? 'Mengirim ke Printer Bluetooth...'
                      : 'Cetak Langsung via Bluetooth Thermal (ESC/POS)'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
