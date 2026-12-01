import React, { useState, useMemo } from 'react';
import { X, Printer, Check, Copy, Sliders, Eye, Sparkles, Download } from 'lucide-react';
import { BarcodeRenderer } from './BarcodeRenderer';
import { CompanyProfile } from '../types';
import JsBarcode from 'jsbarcode';
import jsPDF from 'jspdf';
import { printHtmlInIframe, savePdfSafely } from '../utils/pdfHelper';

export interface LabelSizeOption {
  id: string;
  name: string;
  widthCm: number;
  heightCm: number;
  widthMm: number;
  heightMm: number;
  description: string;
  isPopular?: boolean;
  isVertical?: boolean;
}

export const LABEL_SIZE_OPTIONS: LabelSizeOption[] = [
  {
    id: '2.5x5',
    name: '2.5 × 5.0 cm',
    widthCm: 5.0,
    heightCm: 2.5,
    widthMm: 50,
    heightMm: 25,
    description: 'Standar Stiker Makanan / Segel Box Thermal (50×25 mm)',
    isPopular: true
  },
  {
    id: '3x6',
    name: '3.0 × 6.0 cm',
    widthCm: 6.0,
    heightCm: 3.0,
    widthMm: 60,
    heightMm: 30,
    description: 'Ukuran Sedang untuk Toples / Box Mini (60×30 mm)'
  },
  {
    id: '4x7',
    name: '4.0 × 7.0 cm',
    widthCm: 7.0,
    heightCm: 4.0,
    widthMm: 70,
    heightMm: 40,
    description: 'Ukuran Kotak Makanan & Bento (70×40 mm)'
  },
  {
    id: '5x10',
    name: '5.0 × 10.0 cm',
    widthCm: 10.0,
    heightCm: 5.0,
    widthMm: 100,
    heightMm: 50,
    description: 'Ukuran Jumbo / Karton Pengiriman (100×50 mm)'
  },
  {
    id: '10x15',
    name: '10.0 × 15.0 cm (Vertikal)',
    widthCm: 10.0,
    heightCm: 15.0,
    widthMm: 100,
    heightMm: 150,
    description: 'Standar Vertikal A6 Ekspedisi / Master Karton Box Thermal (100×150 mm)',
    isVertical: true
  }
];

export type FontSizePreset = 'compact' | 'standard' | 'large' | 'extralarge';
export type LabelFontFamily = 'modern-sans' | 'geometric' | 'mono-clean' | 'compact-condensed';

export interface FontConfig {
  company: string;
  halal: string;
  productName: string;
  productCode: string;
  details: string;
  keys: string;
  barcodeText: string;
  barcodeHeight: number;
}

export const FONT_SIZE_PRESETS: Record<FontSizePreset, {
  label: string;
  badge: string;
  scalePercent: number;
  description: string;
  // Sizes for 2.5x5cm
  config_2_5x5: FontConfig;
  // Sizes for larger labels
  config_large: FontConfig;
  // Sizes for 10x15cm (100x150 mm)
  config_10x15: FontConfig;
}> = {
  compact: {
    label: 'Kecil (Compact)',
    badge: '85%',
    scalePercent: 85,
    description: 'Font lebih ringkas, cocok jika nama menu/produk sangat panjang',
    config_2_5x5: {
      company: '5.0pt',
      halal: '4.0pt',
      productName: '6.8pt',
      productCode: '5.0pt',
      details: '4.7pt',
      keys: '4.2pt',
      barcodeText: '4.1pt',
      barcodeHeight: 11
    },
    config_large: {
      company: '7pt',
      halal: '5.2pt',
      productName: '8.8pt',
      productCode: '6.8pt',
      details: '6.2pt',
      keys: '5.2pt',
      barcodeText: '5.2pt',
      barcodeHeight: 22
    },
    config_10x15: {
      company: '9.5pt',
      halal: '7pt',
      productName: '14pt',
      productCode: '9.5pt',
      details: '9pt',
      keys: '8pt',
      barcodeText: '8.5pt',
      barcodeHeight: 36
    }
  },
  standard: {
    label: 'Standar (Default)',
    badge: '100%',
    scalePercent: 100,
    description: 'Ukuran ideal seimbang, terbaca jelas di printer thermal 203 DPI',
    config_2_5x5: {
      company: '5.5pt',
      halal: '4.3pt',
      productName: '7.4pt',
      productCode: '5.4pt',
      details: '5.0pt',
      keys: '4.4pt',
      barcodeText: '4.3pt',
      barcodeHeight: 12
    },
    config_large: {
      company: '8pt',
      halal: '6pt',
      productName: '10pt',
      productCode: '7.5pt',
      details: '7pt',
      keys: '5.8pt',
      barcodeText: '6pt',
      barcodeHeight: 26
    },
    config_10x15: {
      company: '10.5pt',
      halal: '7.5pt',
      productName: '16.5pt',
      productCode: '10.5pt',
      details: '10pt',
      keys: '8.5pt',
      barcodeText: '9.5pt',
      barcodeHeight: 42
    }
  },
  large: {
    label: 'Besar (Tegas)',
    badge: '115%',
    scalePercent: 115,
    description: 'Teks lebih besar dan mencolok, sangat mudah dibaca operator dapur',
    config_2_5x5: {
      company: '6.0pt',
      halal: '4.6pt',
      productName: '8.0pt',
      productCode: '5.8pt',
      details: '5.3pt',
      keys: '4.6pt',
      barcodeText: '4.5pt',
      barcodeHeight: 12
    },
    config_large: {
      company: '9pt',
      halal: '6.8pt',
      productName: '11.5pt',
      productCode: '8.5pt',
      details: '8pt',
      keys: '6.6pt',
      barcodeText: '6.8pt',
      barcodeHeight: 26
    },
    config_10x15: {
      company: '11.5pt',
      halal: '8pt',
      productName: '18.5pt',
      productCode: '11.5pt',
      details: '11pt',
      keys: '9.5pt',
      barcodeText: '10.5pt',
      barcodeHeight: 46
    }
  },
  extralarge: {
    label: 'Ekstra Besar (Maksimal)',
    badge: '130%',
    scalePercent: 130,
    description: 'Ukuran maksimal untuk nama produk & tanggal ED super kontras',
    config_2_5x5: {
      company: '6.4pt',
      halal: '4.8pt',
      productName: '8.6pt',
      productCode: '6.2pt',
      details: '5.6pt',
      keys: '4.8pt',
      barcodeText: '4.7pt',
      barcodeHeight: 11
    },
    config_large: {
      company: '10pt',
      halal: '7.5pt',
      productName: '13pt',
      productCode: '9.5pt',
      details: '9pt',
      keys: '7.5pt',
      barcodeText: '7.5pt',
      barcodeHeight: 26
    },
    config_10x15: {
      company: '12.5pt',
      halal: '8.5pt',
      productName: '20.5pt',
      productCode: '12pt',
      details: '12pt',
      keys: '10pt',
      barcodeText: '11pt',
      barcodeHeight: 50
    }
  }
};

export const FONT_FAMILIES: { id: LabelFontFamily; name: string; css: string; description: string }[] = [
  {
    id: 'modern-sans',
    name: 'Inter / Modern Sans',
    css: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    description: 'Huruf bersih, profesional, dan tajam di thermal paper'
  },
  {
    id: 'geometric',
    name: 'Plus Jakarta / Geometric',
    css: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    description: 'Desain modern bulat kontemporer berkarakter kuat'
  },
  {
    id: 'compact-condensed',
    name: 'Condensed / Bold',
    css: 'Impact, "Arial Narrow", -apple-system, sans-serif',
    description: 'Lebih ramping dan tebal, hemat ruang label'
  },
  {
    id: 'mono-clean',
    name: 'Tech Monospace',
    css: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    description: 'Gaya industrial modern bernomor seri laboratorium'
  }
];

export interface PrintLabelData {
  productName: string;
  productCode: string;
  batch: string;
  pack?: string;
  prodDate: string;
  ed: string;
  qty?: number;
}

interface LabelPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: PrintLabelData;
  companyProfile?: CompanyProfile;
  businessName?: string;
  initialSizeId?: string;
  initialFontSizePreset?: FontSizePreset;
  initialFontFamily?: LabelFontFamily;
  initialOrientation?: 'portrait' | 'landscape';
}

export function generateBarcodeSvgString(
  value: string,
  options?: { width?: number; height?: number; displayValue?: boolean }
): string {
  if (!value) return '';
  try {
    const xmlSerializer = new XMLSerializer();
    const svgNode = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    JsBarcode(svgNode, value, {
      format: 'CODE128',
      width: options?.width ?? 1.25,
      height: options?.height ?? 22,
      displayValue: options?.displayValue ?? false,
      margin: 0,
      background: 'transparent',
      lineColor: '#000000'
    });
    svgNode.setAttribute('preserveAspectRatio', 'none');
    return xmlSerializer.serializeToString(svgNode);
  } catch (e) {
    console.warn('Barcode SVG generation error:', e);
    return '';
  }
}

function generateBarcodeDataUrlForPdf(value: string): string | null {
  if (!value) return null;
  try {
    const canvas = document.createElement('canvas');
    JsBarcode(canvas, value, {
      format: 'CODE128',
      width: 3,
      height: 56,
      displayValue: false,
      margin: 0,
      background: '#ffffff',
      lineColor: '#000000'
    });
    return canvas.toDataURL('image/png');
  } catch (e) {
    console.warn('Barcode canvas generation error:', e);
    return null;
  }
}

export function exportLabelPDF(
  data: PrintLabelData,
  size: LabelSizeOption,
  copies: number = 1,
  options: {
    showCompany?: boolean;
    showHalal?: boolean;
    showPack?: boolean;
    showBarcode?: boolean;
    companyName?: string;
    fontSizePreset?: FontSizePreset;
    orientation?: 'portrait' | 'landscape';
  } = {}
): boolean {
  const companyName = options.companyName || 'Usaha Saya';
  const showCompany = options.showCompany !== false;
  const showHalal = options.showHalal !== false;
  const showPack = options.showPack !== false;
  const showBarcode = options.showBarcode !== false;
  const fontPresetKey = options.fontSizePreset || 'standard';

  const isA6Label = size.id === '10x15';
  const effectiveOrientation: 'portrait' | 'landscape' =
    options.orientation || (isA6Label ? 'portrait' : size.heightMm > size.widthMm ? 'portrait' : 'landscape');
  const isVertical = effectiveOrientation === 'portrait';
  const pageW = isA6Label ? (isVertical ? 100 : 150) : size.widthMm;
  const pageH = isA6Label ? (isVertical ? 150 : 100) : size.heightMm;

  const scaleFactor = FONT_SIZE_PRESETS[fontPresetKey]?.scalePercent
    ? FONT_SIZE_PRESETS[fontPresetKey].scalePercent / 100
    : 1;

  const safeProdDate = (data.prodDate && String(data.prodDate).trim()) || '-';
  const safeEd = (data.ed && String(data.ed).trim()) || '-';
  const safeBatch = (data.batch && String(data.batch).trim()) || '-';
  const safePack = (data.pack && String(data.pack).trim()) || 'Lunch Box';
  const barcodePng = showBarcode ? generateBarcodeDataUrlForPdf(safeBatch) : null;

  const doc = new jsPDF({
    orientation: pageW >= pageH ? 'landscape' : 'portrait',
    unit: 'mm',
    format: [pageW, pageH]
  });

  const totalCopies = Math.max(1, copies);
  for (let i = 0; i < totalCopies; i++) {
    if (i > 0) {
      doc.addPage([pageW, pageH], pageW >= pageH ? 'landscape' : 'portrait');
    }

    if (isA6Label) {
      const m = isVertical ? 7 : 6.5;
      const innerW = pageW - m * 2;
      const a6Scale = Math.min(1.22, Math.max(0.85, scaleFactor));

      // Outer rounded thermal border (both portrait and landscape)
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.45);
      doc.roundedRect(3, 3, pageW - 6, pageH - 6, 2.5, 2.5, 'S');

      let y = isVertical ? 11 : 10;

      // 1. Header: Company Name + Halal Badge
      if (showCompany || showHalal) {
        const badgeText = 'HALAL CERTIFIED';
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5 * a6Scale);
        const badgeW = showHalal ? doc.getTextWidth(badgeText) + 5 : 0;
        const compMaxW = showHalal ? innerW - badgeW - 3 : innerW;

        doc.setTextColor(0, 0, 0);
        let headerBottomY = y;
        if (showCompany) {
          doc.setFontSize(10.5 * a6Scale);
          const compLines = doc.splitTextToSize(companyName, compMaxW).slice(0, 2);
          doc.text(compLines, m, y);
          headerBottomY = Math.max(headerBottomY, y + (compLines.length - 1) * (4.2 * a6Scale));
        }

        if (showHalal) {
          doc.setFontSize(7.5 * a6Scale);
          const bH = 5.2;
          const bX = pageW - m - badgeW;
          const bY = y - 3.8;
          doc.setLineWidth(0.32);
          doc.roundedRect(bX, bY, badgeW, bH, 2.2, 2.2, 'S');
          doc.text(badgeText, bX + badgeW / 2, y - 0.1, { align: 'center' });
        }

        y = headerBottomY + 2.8;
        doc.setLineWidth(0.35);
        doc.line(m, y, pageW - m, y);
        y += isVertical ? 6.5 : 5.5;
      }

      // 2. Product Name + Code
      doc.setFont('helvetica', 'bold');
      doc.setFontSize((isVertical ? 15.5 : 14) * a6Scale);
      doc.setTextColor(0, 0, 0);
      const titleText = `${data.productName} (${data.productCode})`;
      const titleLines = doc.splitTextToSize(titleText, innerW).slice(0, 3);
      doc.text(titleLines, m, y);
      y += titleLines.length * ((isVertical ? 6.2 : 5.4) * a6Scale) + (isVertical ? 3 : 2);

      // Footer anchored near bottom
      const footerY = pageH - 6.5;
      doc.setDrawColor(120, 120, 120);
      doc.setLineWidth(0.22);
      doc.line(m, footerY - 4.2, pageW - m, footerY - 4.2);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(40, 40, 40);
      doc.text(`${companyName.toUpperCase()} • KUALITAS MUTU TERJAMIN`, pageW / 2, footerY, {
        align: 'center',
        maxWidth: innerW
      });

      const contentBottomLimit = footerY - 7.5;

      if (isVertical) {
        // PORTRAIT 100x150mm: Stacked Info Card + Prominent ED Box + Full-Width Barcode
        const cardX = m;
        const cardW = innerW;
        const cardPad = 3.5;
        let cy = y + 5.5;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2 * a6Scale);
        doc.setTextColor(90, 90, 90);
        doc.text('KODE BATCH', cardX + cardPad, cy);
        cy += 4.3 * a6Scale;

        doc.setFont('courier', 'bold');
        doc.setFontSize(10.5 * a6Scale);
        doc.setTextColor(0, 0, 0);
        const batchLines = doc.splitTextToSize(safeBatch, cardW - cardPad * 2).slice(0, 2);
        doc.text(batchLines, cardX + cardPad, cy);
        cy += batchLines.length * (4.4 * a6Scale) + 2;

        // Divider inside card
        doc.setDrawColor(210, 210, 210);
        doc.setLineWidth(0.2);
        doc.line(cardX + cardPad, cy, cardX + cardW - cardPad, cy);
        cy += 4.5;

        // 2-col: Tgl Produksi | Jenis Kemasan
        const colW = (cardW - cardPad * 3) / 2;
        const col2X = cardX + cardPad * 2 + colW;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8 * a6Scale);
        doc.setTextColor(90, 90, 90);
        doc.text('TGL PRODUKSI', cardX + cardPad, cy);
        if (showPack) {
          doc.text('KEMASAN', col2X, cy);
        }
        cy += 4.2 * a6Scale;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5 * a6Scale);
        doc.setTextColor(0, 0, 0);
        const prodDateLines = doc.splitTextToSize(safeProdDate, colW).slice(0, 2);
        doc.text(prodDateLines, cardX + cardPad, cy);
        let row2MaxLines = prodDateLines.length;
        if (showPack) {
          const packLines = doc.splitTextToSize(safePack, colW).slice(0, 2);
          doc.text(packLines, col2X, cy);
          row2MaxLines = Math.max(row2MaxLines, packLines.length);
        }
        cy += row2MaxLines * (4.2 * a6Scale) + 2.5;

        // Prominent ED Box inside card
        const edBoxH = 8.5;
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.4);
        doc.roundedRect(cardX + cardPad, cy, cardW - cardPad * 2, edBoxH, 1.2, 1.2, 'S');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5 * a6Scale);
        doc.text('KEDALUWARSA (ED):', cardX + cardPad + 2.5, cy + 5.6);
        doc.setFontSize(10.5 * a6Scale);
        doc.text(safeEd, cardX + cardW - cardPad - 2.5, cy + 5.7, { align: 'right' });
        cy += edBoxH + 3.2;

        // Draw Info Card Outer Box
        doc.setDrawColor(160, 160, 160);
        doc.setLineWidth(0.28);
        doc.roundedRect(cardX, y, cardW, cy - y, 1.8, 1.8, 'S');

        y = cy + 5;

        // Barcode anchored cleanly in remaining lower section
        if (showBarcode && barcodePng) {
          const remainingH = Math.max(18, contentBottomLimit - y);
          const bcH = Math.min(22, Math.max(12, remainingH - 8));
          const bcW = innerW * 0.86;
          const bcY = y + Math.max(0, (remainingH - (bcH + 6)) / 2);
          doc.addImage(barcodePng, 'PNG', (pageW - bcW) / 2, bcY, bcW, bcH);
          doc.setFont('courier', 'bold');
          doc.setFontSize(9.5 * a6Scale);
          doc.setTextColor(0, 0, 0);
          doc.text(`*${safeBatch}*`, pageW / 2, bcY + bcH + 4.5, { align: 'center' });
        }
      } else {
        // LANDSCAPE 150x100mm: 2-Column Split (Left Info Card + Right Barcode Panel)
        const gap = 4.5;
        const leftW = showBarcode && barcodePng ? innerW * 0.58 : innerW;
        const rightX = m + leftW + gap;
        const rightW = innerW - leftW - gap;
        const cardPad = 3.2;
        const bodyTopY = y;
        let cy = bodyTopY + 5;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8 * a6Scale);
        doc.setTextColor(90, 90, 90);
        doc.text('KODE BATCH', m + cardPad, cy);
        cy += 4 * a6Scale;

        doc.setFont('courier', 'bold');
        doc.setFontSize(10 * a6Scale);
        doc.setTextColor(0, 0, 0);
        const batchLines = doc.splitTextToSize(safeBatch, leftW - cardPad * 2).slice(0, 2);
        doc.text(batchLines, m + cardPad, cy);
        cy += batchLines.length * (4 * a6Scale) + 2;

        doc.setDrawColor(210, 210, 210);
        doc.setLineWidth(0.2);
        doc.line(m + cardPad, cy, m + leftW - cardPad, cy);
        cy += 4;

        const colW = (leftW - cardPad * 3) / 2;
        const col2X = m + cardPad * 2 + colW;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.6 * a6Scale);
        doc.setTextColor(90, 90, 90);
        doc.text('TGL PRODUKSI', m + cardPad, cy);
        if (showPack) doc.text('KEMASAN', col2X, cy);
        cy += 3.8 * a6Scale;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9 * a6Scale);
        doc.setTextColor(0, 0, 0);
        const prodLines = doc.splitTextToSize(safeProdDate, colW).slice(0, 2);
        doc.text(prodLines, m + cardPad, cy);
        let maxRow = prodLines.length;
        if (showPack) {
          const pLines = doc.splitTextToSize(safePack, colW).slice(0, 2);
          doc.text(pLines, col2X, cy);
          maxRow = Math.max(maxRow, pLines.length);
        }
        cy += maxRow * (3.9 * a6Scale) + 2.2;

        const edBoxH = 7.8;
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.38);
        doc.roundedRect(m + cardPad, cy, leftW - cardPad * 2, edBoxH, 1.2, 1.2, 'S');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8 * a6Scale);
        doc.text('ED:', m + cardPad + 2.5, cy + 5.2);
        doc.setFontSize(10 * a6Scale);
        doc.text(safeEd, m + leftW - cardPad - 2.5, cy + 5.3, { align: 'right' });
        cy += edBoxH + 2.8;

        const cardH = Math.min(cy - bodyTopY, contentBottomLimit - bodyTopY);
        doc.setDrawColor(160, 160, 160);
        doc.setLineWidth(0.28);
        doc.roundedRect(m, bodyTopY, leftW, cardH, 1.8, 1.8, 'S');

        if (showBarcode && barcodePng) {
          doc.setDrawColor(160, 160, 160);
          doc.setLineWidth(0.28);
          doc.roundedRect(rightX, bodyTopY, rightW, cardH, 1.8, 1.8, 'S');

          const bcW = rightW - 6;
          const bcH = Math.min(18, Math.max(11, cardH - 12));
          const bcY = bodyTopY + Math.max(3, (cardH - (bcH + 5)) / 2);
          doc.addImage(barcodePng, 'PNG', rightX + 3, bcY, bcW, bcH);
          doc.setFont('courier', 'bold');
          doc.setFontSize(8.8 * a6Scale);
          doc.setTextColor(0, 0, 0);
          doc.text(`*${safeBatch}*`, rightX + rightW / 2, bcY + bcH + 4.2, {
            align: 'center',
            maxWidth: rightW - 4
          });
        }
      }
    } else {
      // Compact thermal labels: 2.5x5 (50x25mm), 3x6, 4x7, 5x10
      const isSmall = size.id === '2.5x5' || size.id === '3x5';
      const mxLeft = isSmall ? 2.0 : 2.5;
      const mxRight = isSmall ? 3.2 : 3.0;
      const my = isSmall ? 1.5 : 2.2;
      const innerW = pageW - mxLeft - mxRight;
      const sizeRatio = isSmall ? 1 : pageW / 50;
      const fsScale = Math.min(1.15, Math.max(0.85, scaleFactor)) * (isSmall ? 1 : Math.min(1.65, sizeRatio * 0.88));

      let y = my + (isSmall ? 2.1 : 3.0);

      // 1. Header
      if (showCompany || showHalal) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.2 * fsScale);
        doc.setTextColor(0, 0, 0);
        if (showCompany) {
          doc.text(companyName, mxLeft, y, { maxWidth: showHalal ? innerW - 14 * (isSmall ? 1 : 1.2) : innerW });
        }
        if (showHalal) {
          doc.setFontSize(4.1 * fsScale);
          doc.text('HALAL CERTIFIED', pageW - mxRight, y, { align: 'right' });
        }
        y += isSmall ? 1.0 : 1.5;
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.18);
        doc.line(mxLeft, y, pageW - mxRight, y);
        y += isSmall ? 2.7 : 3.8;
      }

      // 2. Product Name
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.1 * fsScale);
      doc.setTextColor(0, 0, 0);
      const prodTitle = `${data.productName} (${data.productCode})`;
      doc.text(prodTitle, mxLeft, y, { maxWidth: innerW });
      y += isSmall ? 2.8 : 4.2;

      // 3. Batch & Kemasan Row
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(4.9 * fsScale);
      doc.text(`Batch: ${safeBatch}`, mxLeft, y, { maxWidth: showPack ? innerW * 0.52 : innerW });
      if (showPack) {
        doc.text(`Kms: ${safePack}`, pageW - mxRight, y, { align: 'right', maxWidth: innerW * 0.45 });
      }
      y += isSmall ? 2.9 : 4.0;

      // 4. ED (LEFT SAFE ZONE - never near right margin) & Tgl beside it
      const edLabel = `ED: ${safeEd}`;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.2 * fsScale);
      const edTextW = doc.getTextWidth(edLabel);
      const boxPadX = isSmall ? 1.0 : 1.5;
      const boxH = isSmall ? 2.7 : 3.8;
      const boxW = edTextW + boxPadX * 2;
      const boxX = mxLeft;
      const boxY = y - (isSmall ? 2.0 : 2.8);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.25);
      doc.roundedRect(boxX, boxY, boxW, boxH, 0.5, 0.5, 'S');
      doc.text(edLabel, boxX + boxPadX, y);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(4.9 * fsScale);
      doc.text(`Tgl: ${safeProdDate}`, boxX + boxW + (isSmall ? 2.0 : 3.5), y);

      // 5. Barcode anchored cleanly above bottom margin
      if (showBarcode && barcodePng) {
        const bcH = isSmall ? 3.5 : Math.max(4.5, pageH * 0.19);
        const bcW = innerW * 0.84;
        const bcX = mxLeft + (innerW - bcW) / 2;
        const textH = isSmall ? 1.9 : 2.6;
        const bcY = pageH - my - textH - bcH;
        doc.addImage(barcodePng, 'PNG', bcX, Math.max(y + 1.2, bcY), bcW, bcH);
        doc.setFont('courier', 'bold');
        doc.setFontSize(4.3 * fsScale);
        doc.text(`*${safeBatch}*`, pageW / 2, pageH - my - 0.3, { align: 'center' });
      }
    }
  }

  const cleanBatch = safeBatch.replace(/[^a-zA-Z0-9_-]/g, '_');
  return savePdfSafely(doc, `Label_${size.widthMm}x${size.heightMm}mm_${cleanBatch}.pdf`);
}

export function printLabelWindow(
  data: PrintLabelData,
  size: LabelSizeOption,
  copies: number = 1,
  options: {
    showCompany?: boolean;
    showHalal?: boolean;
    showPack?: boolean;
    showBarcode?: boolean;
    companyName?: string;
    fontSizePreset?: FontSizePreset;
    fontFamily?: LabelFontFamily;
    orientation?: 'portrait' | 'landscape';
  } = {}
) {
  const companyName = options.companyName || 'Usaha Saya';
  const showCompany = options.showCompany !== false;
  const showHalal = options.showHalal !== false;
  const showPack = options.showPack !== false;
  const showBarcode = options.showBarcode !== false;
  const fontPresetKey = options.fontSizePreset || 'standard';
  const fontFamilyKey = options.fontFamily || 'modern-sans';

  const isA6Label = size.id === '10x15';
  const effectiveOrientation: 'portrait' | 'landscape' =
    options.orientation || (isA6Label ? 'portrait' : size.heightMm > size.widthMm ? 'portrait' : 'landscape');
  const isVertical = effectiveOrientation === 'portrait';
  const printWidthMm = isA6Label ? (isVertical ? 100 : 150) : size.widthMm;
  const printHeightMm = isA6Label ? (isVertical ? 150 : 100) : size.heightMm;
  // Slightly inset container height prevents subpixel Chromium page-overflow onto blank pages
  const safePageHeightMm = Number((printHeightMm - 0.5).toFixed(2));

  const presetObj = FONT_SIZE_PRESETS[fontPresetKey] || FONT_SIZE_PRESETS.standard;
  const isSmallLabel = size.id === '2.5x5' || size.id === '3x5';
  const allElementsSelected = showCompany && showHalal && showPack && showBarcode;
  const fontConfig = isSmallLabel
    ? presetObj.config_2_5x5
    : isA6Label
    ? presetObj.config_10x15
    : presetObj.config_large;
  const chosenFontFamily = FONT_FAMILIES.find((f) => f.id === fontFamilyKey)?.css || FONT_FAMILIES[0].css;
  const effectiveBarcodeHeight = allElementsSelected && isSmallLabel
    ? Math.min(11, fontConfig.barcodeHeight)
    : isSmallLabel
    ? Math.min(12, fontConfig.barcodeHeight)
    : fontConfig.barcodeHeight;

  const safeProdDate = (data.prodDate && String(data.prodDate).trim()) || '-';
  const safeEd = (data.ed && String(data.ed).trim()) || '-';
  const safeBatch = (data.batch && String(data.batch).trim()) || '-';
  const safePack = (data.pack && String(data.pack).trim()) || 'Lunch Box';

  const barcodeSvg = showBarcode
    ? generateBarcodeSvgString(safeBatch, {
        width: size.id === '2.5x5' ? 1.0 : isA6Label ? 1.8 : 1.3,
        height: effectiveBarcodeHeight
      })
    : '';

  // Generate HTML for N copies
  const labelsHtml = Array.from({ length: Math.max(1, copies) })
    .map(() => {
      if (isA6Label) {
        const infoCardHtml = `
          <div class="a6-info-card">
            <div class="a6-field-block">
              <span class="a6-field-label">Kode Batch</span>
              <div class="a6-field-val batch-code">${safeBatch}</div>
            </div>
            <div class="a6-meta-pair">
              <div class="a6-field-block">
                <span class="a6-field-label">Tgl Produksi</span>
                <div class="a6-field-val">${safeProdDate}</div>
              </div>
              ${
                showPack
                  ? `
              <div class="a6-field-block">
                <span class="a6-field-label">Jenis Kemasan</span>
                <div class="a6-field-val">${safePack}</div>
              </div>
              `
                  : ''
              }
            </div>
            <div class="a6-ed-banner">
              <span class="a6-ed-label">KEDALUWARSA (ED):</span>
              <span class="a6-ed-value">${safeEd}</span>
            </div>
          </div>
        `;

        const barcodeHtml =
          showBarcode && barcodeSvg
            ? `
          <div class="a6-barcode-box">
            <div class="barcode-svg">${barcodeSvg}</div>
            <div class="barcode-text">*${safeBatch}*</div>
          </div>
        `
            : '';

        return `
      <div class="label-page ${isVertical ? 'orientation-portrait' : 'orientation-landscape'}">
        <div class="label-container size-10x15 ${isVertical ? 'vertical-layout' : 'landscape-layout'}">
          <div class="a6-top-group">
            ${
              showCompany || showHalal
                ? `
              <div class="header-row a6-header-row">
                ${showCompany ? `<span class="company-name a6-company-name">${companyName}</span>` : '<span></span>'}
                ${showHalal ? `<span class="halal-badge">Halal Certified</span>` : ''}
              </div>
            `
                : ''
            }
            <div class="product-title-row a6-product-title">
              <span class="product-name">${data.productName}</span>
              <span class="product-code">(${data.productCode})</span>
            </div>
          </div>

          <div class="a6-middle-body ${isVertical ? 'a6-middle-portrait' : 'a6-middle-landscape'}">
            ${infoCardHtml}
            ${barcodeHtml}
          </div>

          <div class="vertical-footer">
            <span>${companyName.toUpperCase()} • KUALITAS MUTU TERJAMIN</span>
          </div>
        </div>
      </div>
    `;
      }

      return `
      <div class="label-page ${isVertical ? 'orientation-portrait' : 'orientation-landscape'}">
        <div class="label-container size-${size.id.replace('.', '_')} ${isVertical ? 'vertical-layout' : ''}">
          ${
            showCompany || showHalal
              ? `
            <div class="header-row">
              ${showCompany ? `<span class="company-name">${companyName}</span>` : ''}
              ${showHalal ? `<span class="halal-badge">Halal Certified</span>` : ''}
            </div>
          `
              : ''
          }

          <div class="product-title-row">
            <span class="product-name">${data.productName}</span>
            <span class="product-code">(${data.productCode})</span>
          </div>

          ${
            isSmallLabel
              ? `
          <div class="small-details-stack">
            <div class="small-meta-row">
              <div class="detail-item detail-item-batch">
                <span class="label-key">Batch:</span>
                <span class="label-val batch-code">${safeBatch}</span>
              </div>
              ${
                showPack
                  ? `
              <div class="detail-item detail-item-pack">
                <span class="label-key">Kms:</span>
                <span class="label-val">${safePack}</span>
              </div>
              `
                  : ''
              }
            </div>
            <div class="small-dates-row">
              <div class="ed-badge-box">
                <span class="ed-badge-key">ED:</span>
                <span class="ed-badge-val">${safeEd}</span>
              </div>
              <div class="detail-item detail-item-tgl">
                <span class="label-key">Tgl:</span>
                <span class="label-val">${safeProdDate}</span>
              </div>
            </div>
          </div>
          `
              : `
          <div class="details-grid">
            <div class="detail-item">
              <span class="label-key">Batch:</span>
              <span class="label-val batch-code">${safeBatch}</span>
            </div>
            ${
              showPack
                ? `
            <div class="detail-item">
              <span class="label-key">Kemasan:</span>
              <span class="label-val">${safePack}</span>
            </div>
            `
                : ''
            }
            <div class="detail-item detail-item-ed">
              <span class="label-key">ED:</span>
              <span class="label-val ed-highlight">${safeEd}</span>
            </div>
            <div class="detail-item">
              <span class="label-key">Tgl:</span>
              <span class="label-val">${safeProdDate}</span>
            </div>
          </div>
          `
          }

          ${
            showBarcode && barcodeSvg
              ? `
          <div class="barcode-wrapper">
            <div class="barcode-svg">${barcodeSvg}</div>
            <div class="barcode-text">*${safeBatch}*</div>
          </div>
          `
              : ''
          }
        </div>
      </div>
    `;
    })
    .join('');

  const htmlDocument = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Cetak Label ${size.name} - ${safeBatch}</title>
          <style>
            @page {
              size: ${printWidthMm}mm ${printHeightMm}mm;
              margin: 0;
            }
            @media print {
              @page {
                size: ${printWidthMm}mm ${printHeightMm}mm;
                margin: 0;
              }
              html, body {
                width: ${printWidthMm}mm !important;
                margin: 0 !important;
                padding: 0 !important;
              }
            }
            * {
              box-sizing: border-box;
              margin: 0;
              padding: 0;
            }
            body {
              font-family: ${chosenFontFamily};
              color: #000000;
              background: #ffffff;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .label-page {
              width: ${printWidthMm}mm;
              height: ${safePageHeightMm}mm;
              max-height: ${safePageHeightMm}mm;
              page-break-after: always;
              break-after: page;
              display: flex;
              align-items: stretch;
              justify-content: stretch;
              padding: ${isA6Label ? (isVertical ? '2.5mm' : '2.2mm') : isSmallLabel ? '1.0mm 3.2mm 1.0mm 2.0mm' : '1.0mm 2.8mm 1.0mm 1.8mm'};
              overflow: hidden;
              background: #ffffff;
            }
            .label-page:last-child {
              page-break-after: auto;
              break-after: auto;
            }
            .label-container {
              width: 100%;
              height: 100%;
              max-height: 100%;
              overflow: hidden;
              border: ${isA6Label ? '1.5px solid #000000' : 'none'};
              border-radius: ${isA6Label ? '2.5mm' : '0'};
              padding: ${isA6Label ? (isVertical ? '4.5mm 5.0mm' : '3.5mm 5.0mm') : isSmallLabel ? '0.15mm 0.3mm' : '0.8mm 1.2mm'};
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              background: #ffffff;
              box-sizing: border-box;
            }
            .vertical-footer {
              text-align: center;
              font-size: 7.2pt;
              font-weight: 800;
              color: #000000;
              letter-spacing: 0.4px;
              padding-top: 1.8mm;
              margin-top: 1.5mm;
              border-top: 0.8px dashed #000000;
              flex-shrink: 0;
            }
            .header-row {
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 1.5mm;
              border-bottom: ${isA6Label ? '1.2px solid #000000' : '0.4px solid #000000'};
              padding-bottom: ${isA6Label ? '1.6mm' : isSmallLabel ? '0.2mm' : '0.4mm'};
              margin-bottom: ${isA6Label ? '2.2mm' : isSmallLabel ? '0.15mm' : '0.4mm'};
              background: #ffffff;
              flex-shrink: 0;
              min-width: 0;
            }
            .company-name {
              font-size: ${fontConfig.company};
              font-weight: 800;
              color: #000000;
              letter-spacing: -0.1px;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
              min-width: 0;
            }
            .a6-company-name {
              white-space: normal;
              overflow: visible;
              text-overflow: clip;
              line-height: 1.15;
              word-break: break-word;
            }
            .halal-badge {
              font-size: ${fontConfig.halal};
              font-weight: 800;
              color: #000000;
              background: #ffffff;
              border: ${isA6Label ? '1.1px solid #000000' : '0.5px solid #000000'};
              padding: ${isA6Label ? '0.6mm 2.2mm' : '0.1mm 0.8mm'};
              border-radius: 999px;
              text-transform: uppercase;
              letter-spacing: 0.15px;
              white-space: nowrap;
              flex-shrink: 0;
            }
            .product-title-row {
              margin-bottom: ${isA6Label ? '2.2mm' : isSmallLabel ? '0.15mm' : '0.4mm'};
              line-height: ${isSmallLabel ? '1.08' : '1.15'};
              background: #ffffff;
              flex-shrink: 0;
              overflow: hidden;
              ${isSmallLabel ? 'white-space: nowrap; text-overflow: ellipsis;' : ''}
            }
            .a6-product-title {
              overflow: visible;
              white-space: normal;
              word-break: break-word;
            }
            .product-name {
              font-size: ${fontConfig.productName};
              font-weight: 900;
              color: #000000;
              letter-spacing: -0.2px;
            }
            .product-code {
              font-size: ${fontConfig.productCode};
              color: #222222;
              font-weight: 600;
              margin-left: 0.6mm;
            }
            /* 10x15cm Structured Layout */
            .a6-top-group {
              flex-shrink: 0;
            }
            .a6-middle-body {
              flex: 1 1 auto;
              min-height: 0;
              display: flex;
            }
            .a6-middle-portrait {
              flex-direction: column;
              justify-content: space-between;
              gap: 3.0mm;
            }
            .a6-middle-landscape {
              flex-direction: row;
              align-items: stretch;
              gap: 3.5mm;
            }
            .a6-info-card {
              flex: 1 1 auto;
              min-width: 0;
              border: 0.9px solid #555555;
              border-radius: 2mm;
              padding: ${isVertical ? '3.0mm 3.5mm' : '2.4mm 3.0mm'};
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              gap: ${isVertical ? '2.2mm' : '1.8mm'};
              background: #ffffff;
            }
            .a6-field-block {
              min-width: 0;
            }
            .a6-field-label {
              display: block;
              font-size: ${fontConfig.keys};
              font-weight: 700;
              color: #444444;
              text-transform: uppercase;
              letter-spacing: 0.3px;
              margin-bottom: 0.5mm;
            }
            .a6-field-val {
              font-size: ${fontConfig.details};
              font-weight: 800;
              color: #000000;
              line-height: 1.22;
              white-space: normal;
              word-break: break-word;
            }
            .a6-meta-pair {
              display: grid;
              grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
              gap: 2.5mm;
              padding-top: 1.5mm;
              border-top: 0.5px solid #cccccc;
            }
            .a6-ed-banner {
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 2mm;
              padding: ${isVertical ? '2.0mm 2.8mm' : '1.6mm 2.4mm'};
              border: 1.3px solid #000000;
              border-radius: 1.2mm;
              background: #ffffff;
            }
            .a6-ed-label {
              font-size: ${fontConfig.keys};
              font-weight: 900;
              color: #000000;
              letter-spacing: 0.2px;
            }
            .a6-ed-value {
              font-size: ${fontConfig.details};
              font-weight: 900;
              color: #000000;
            }
            .a6-barcode-box {
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              ${
                isVertical
                  ? 'padding: 2.0mm 1.5mm 0.5mm; flex-shrink: 0;'
                  : 'width: 48mm; flex-shrink: 0; border: 0.9px solid #555555; border-radius: 2mm; padding: 2.5mm 2.0mm;'
              }
              background: #ffffff;
            }
            .small-details-stack {
              display: flex;
              flex-direction: column;
              gap: 0.35mm;
              width: 100%;
              font-size: ${fontConfig.details};
              line-height: 1.12;
              flex-shrink: 0;
            }
            .small-meta-row {
              display: flex;
              align-items: baseline;
              justify-content: space-between;
              gap: 1.2mm;
              width: 100%;
            }
            .small-dates-row {
              display: flex;
              align-items: center;
              justify-content: flex-start;
              gap: 2.0mm;
              width: 100%;
            }
            .detail-item-batch {
              flex-shrink: 0;
              overflow: visible;
            }
            .detail-item-pack {
              min-width: 0;
              flex: 1 1 auto;
              justify-content: flex-end;
            }
            .detail-item-tgl {
              flex-shrink: 0;
              overflow: visible;
            }
            .ed-badge-box {
              display: inline-flex;
              align-items: center;
              gap: 0.5mm;
              flex-shrink: 0;
              white-space: nowrap;
              padding: 0.15mm 0.9mm;
              border: 0.45px solid #000000;
              border-radius: 0.5mm;
              background: #ffffff;
              color: #000000;
            }
            .ed-badge-key {
              font-size: ${fontConfig.keys};
              font-weight: 800;
              color: #000000;
            }
            .ed-badge-val {
              font-size: ${fontConfig.details};
              font-weight: 900;
              color: #000000;
            }
            .details-grid {
              display: grid;
              grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
              gap: 0.4mm 1.5mm;
              font-size: ${fontConfig.details};
              line-height: 1.2;
              flex-shrink: 0;
              width: 100%;
            }
            .detail-item {
              display: flex;
              align-items: baseline;
              gap: 0.5mm;
              white-space: nowrap;
              overflow: hidden;
              min-width: 0;
            }
            .detail-item-ed {
              overflow: visible;
              flex-shrink: 0;
            }
            .label-key {
              color: #222222;
              font-size: ${fontConfig.keys};
              font-weight: 600;
              flex-shrink: 0;
            }
            .label-val {
              color: #000000;
              font-weight: 800;
              overflow: hidden;
              text-overflow: ellipsis;
              min-width: 0;
            }
            .batch-code {
              font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
              color: #000000;
              font-weight: 800;
            }
            .ed-highlight {
              color: #000000;
              font-weight: 900;
              overflow: visible;
              text-overflow: clip;
            }
            .barcode-wrapper {
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              margin-top: ${isSmallLabel ? '0.2mm' : '0.3mm'};
              padding-top: ${isSmallLabel ? '0.2mm' : '0.4mm'};
              border-top: ${isSmallLabel ? '0.3px solid #cccccc' : 'none'};
              background: #ffffff;
              flex-shrink: 0;
            }
            .barcode-svg {
              width: 100%;
              display: flex;
              justify-content: center;
              background: #ffffff;
              line-height: 0;
            }
            .barcode-svg svg {
              display: block;
              width: ${isA6Label ? '92%' : '84%'};
              height: ${isSmallLabel ? '3.1mm' : `${effectiveBarcodeHeight}px`};
            }
            .barcode-text {
              font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
              font-size: ${fontConfig.barcodeText};
              letter-spacing: ${isA6Label ? '0.9px' : '0.4px'};
              color: #000000;
              text-align: center;
              line-height: 1.1;
              margin-top: ${isA6Label ? '1.2mm' : '0.15mm'};
              word-break: break-all;
            }
          </style>
        </head>
        <body>
          ${labelsHtml}
        </body>
      </html>
    `;

  printHtmlInIframe(htmlDocument, () => {
    window.print();
  });
}

export interface LabelStickerPreviewProps {
  data: PrintLabelData;
  activeSize: LabelSizeOption;
  companyName: string;
  fontSizePreset: FontSizePreset;
  fontFamily: LabelFontFamily;
  orientation: 'portrait' | 'landscape';
  zoomMode: 'actual' | 'zoom';
  showCompany?: boolean;
  showHalal?: boolean;
  showPack?: boolean;
  showBarcode?: boolean;
}

const PX_PER_MM = 96 / 25.4;

export const LabelStickerPreview: React.FC<LabelStickerPreviewProps> = ({
  data,
  activeSize,
  companyName,
  fontSizePreset,
  fontFamily,
  orientation,
  zoomMode,
  showCompany = true,
  showHalal = true,
  showPack = true,
  showBarcode = true
}) => {
  const isA6 = activeSize.id === '10x15';
  const isSmall = activeSize.id === '2.5x5' || activeSize.id === '3x5';
  const isPortrait = isA6 ? orientation === 'portrait' : activeSize.heightMm > activeSize.widthMm;

  const widthMm = isA6 ? (isPortrait ? 100 : 150) : activeSize.widthMm;
  const heightMm = isA6 ? (isPortrait ? 150 : 100) : activeSize.heightMm;

  const physW = widthMm * PX_PER_MM;
  const physH = heightMm * PX_PER_MM;

  // Responsive scaled display dimensions that keep 1:1 physical proportions inside the preview box
  const targetDisplayW = (() => {
    if (isA6) {
      if (isPortrait) return zoomMode === 'actual' ? 200 : 256;
      return zoomMode === 'actual' ? 260 : 336;
    }
    if (activeSize.id === '5x10') return zoomMode === 'actual' ? 260 : 336;
    if (activeSize.id === '4x7') return zoomMode === 'actual' ? Math.round(physW) : 330;
    if (activeSize.id === '3x6') return zoomMode === 'actual' ? Math.round(physW) : 330;
    return zoomMode === 'actual' ? Math.round(physW) : 330;
  })();

  const scale = targetDisplayW / physW;
  const displayH = Math.round(physH * scale);

  const presetObj = FONT_SIZE_PRESETS[fontSizePreset] || FONT_SIZE_PRESETS.standard;
  const fontConfig = isSmall
    ? presetObj.config_2_5x5
    : isA6
    ? presetObj.config_10x15
    : presetObj.config_large;

  const chosenFontFamily = FONT_FAMILIES.find((f) => f.id === fontFamily)?.css || FONT_FAMILIES[0].css;
  const safeBatch = (data.batch && String(data.batch).trim()) || '-';
  const safeProdDate = (data.prodDate && String(data.prodDate).trim()) || '-';
  const safeEd = (data.ed && String(data.ed).trim()) || '-';
  const safePack = (data.pack && String(data.pack).trim()) || 'Lunch Box';

  return (
    <div
      className="relative mx-auto overflow-hidden rounded-lg shadow-md bg-white"
      style={{
        width: `${targetDisplayW}px`,
        height: `${displayH}px`,
        maxWidth: '100%'
      }}
    >
      <div
        className={`bg-white flex flex-col justify-between overflow-hidden origin-top-left ${
          isA6 ? 'border-2 border-slate-900 rounded-[10px]' : 'border border-slate-300 rounded-md'
        }`}
        style={{
          width: `${physW}px`,
          height: `${physH}px`,
          transform: `scale(${scale})`,
          padding: isA6 ? (isPortrait ? '17px 19px' : '13px 19px') : isSmall ? '5px 9px' : '7px 10px',
          fontFamily: chosenFontFamily,
          boxSizing: 'border-box'
        }}
      >
        {isA6 ? (
          <>
            {/* Top Group: Header + Product Name */}
            <div className="shrink-0">
              {(showCompany || showHalal) && (
                <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b-[1.5px] border-slate-900">
                  {showCompany ? (
                    <b
                      className="font-black text-slate-900 leading-tight break-words"
                      style={{ fontSize: fontConfig.company }}
                    >
                      {companyName}
                    </b>
                  ) : (
                    <span />
                  )}
                  {showHalal && (
                    <span
                      className="font-black uppercase tracking-wider rounded-full bg-white text-slate-900 border-[1.2px] border-slate-900 shrink-0 whitespace-nowrap"
                      style={{
                        fontSize: fontConfig.halal,
                        padding: '2px 8px'
                      }}
                    >
                      Halal Certified
                    </span>
                  )}
                </div>
              )}

              <div className="mb-2 leading-tight">
                <span
                  className="font-black text-slate-900 break-words"
                  style={{ fontSize: fontConfig.productName }}
                >
                  {data.productName}
                </span>
                <span
                  className="font-semibold text-slate-600 ml-1.5 font-mono"
                  style={{ fontSize: fontConfig.productCode }}
                >
                  ({data.productCode})
                </span>
              </div>
            </div>

            {/* Middle Body: Portrait Stacked vs Landscape 2-Col */}
            <div
              className={`flex-1 min-h-0 flex ${
                isPortrait ? 'flex-col justify-between gap-3' : 'flex-row items-stretch gap-3.5'
              }`}
            >
              {/* Structured Info Card */}
              <div
                className={`flex-1 min-w-0 rounded-lg border border-slate-400 bg-slate-50/50 flex flex-col justify-between ${
                  isPortrait ? 'p-3 gap-2' : 'p-2.5 gap-1.5'
                }`}
              >
                <div>
                  <span
                    className="block font-bold text-slate-500 uppercase tracking-wider"
                    style={{ fontSize: fontConfig.keys }}
                  >
                    Kode Batch
                  </span>
                  <div
                    className="font-mono font-black text-slate-900 break-words leading-snug"
                    style={{ fontSize: fontConfig.details }}
                  >
                    {safeBatch}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1.5 border-t border-slate-200">
                  <div className="min-w-0">
                    <span
                      className="block font-bold text-slate-500 uppercase tracking-wider"
                      style={{ fontSize: fontConfig.keys }}
                    >
                      Tgl Produksi
                    </span>
                    <div
                      className="font-extrabold text-slate-900 break-words leading-snug"
                      style={{ fontSize: fontConfig.details }}
                    >
                      {safeProdDate}
                    </div>
                  </div>
                  {showPack && (
                    <div className="min-w-0">
                      <span
                        className="block font-bold text-slate-500 uppercase tracking-wider"
                        style={{ fontSize: fontConfig.keys }}
                      >
                        Jenis Kemasan
                      </span>
                      <div
                        className="font-extrabold text-slate-900 break-words leading-snug"
                        style={{ fontSize: fontConfig.details }}
                      >
                        {safePack}
                      </div>
                    </div>
                  )}
                </div>

                <div
                  className={`flex items-center justify-between gap-2 rounded-md border-[1.5px] border-slate-900 bg-rose-50/80 ${
                    isPortrait ? 'px-3 py-1.5' : 'px-2.5 py-1'
                  }`}
                >
                  <span
                    className="font-black text-rose-800 tracking-wide"
                    style={{ fontSize: fontConfig.keys }}
                  >
                    KEDALUWARSA (ED):
                  </span>
                  <b
                    className="font-black text-rose-700"
                    style={{ fontSize: fontConfig.details }}
                  >
                    {safeEd}
                  </b>
                </div>
              </div>

              {/* Barcode Box */}
              {showBarcode && (
                <div
                  className={`flex flex-col items-center justify-center bg-white ${
                    isPortrait
                      ? 'pt-1 shrink-0'
                      : 'w-[180px] shrink-0 rounded-lg border border-slate-400 p-2.5'
                  }`}
                >
                  <BarcodeRenderer
                    value={safeBatch}
                    height={fontConfig.barcodeHeight}
                    width={isPortrait ? 1.8 : 1.45}
                    displayValue={false}
                    className="w-full"
                  />
                  <div
                    className="font-mono font-bold text-slate-900 tracking-wider text-center mt-1 break-all"
                    style={{ fontSize: fontConfig.barcodeText, lineHeight: 1.1 }}
                  >
                    *{safeBatch}*
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="pt-1.5 mt-1.5 border-t border-dashed border-slate-400 text-[9.5px] font-extrabold text-slate-600 text-center tracking-wider uppercase shrink-0">
              {companyName} • KUALITAS MUTU TERJAMIN
            </div>
          </>
        ) : (
          <>
            {/* Compact / Medium Thermal Labels (2.5x5, 3x6, 4x7, 5x10) */}
            {(showCompany || showHalal) && (
              <div className="flex items-center justify-between gap-1 pb-0.5 border-b border-slate-300 shrink-0 min-w-0">
                {showCompany && (
                  <b
                    className="font-black text-slate-900 tracking-tight truncate"
                    style={{ fontSize: fontConfig.company }}
                  >
                    {companyName}
                  </b>
                )}
                {showHalal && (
                  <span
                    className="font-black uppercase tracking-wider rounded-full bg-white text-slate-800 border border-slate-400 shrink-0 whitespace-nowrap"
                    style={{
                      fontSize: fontConfig.halal,
                      padding: isSmall ? '0.5px 3px' : '1px 5px'
                    }}
                  >
                    Halal Certified
                  </span>
                )}
              </div>
            )}

            <div className="py-0.5 shrink-0">
              <div
                className={`font-black text-slate-900 leading-tight ${isSmall ? 'truncate' : ''}`}
                style={{ fontSize: fontConfig.productName }}
              >
                {data.productName}
                <span
                  className="font-semibold text-slate-500 ml-1 font-mono"
                  style={{ fontSize: fontConfig.productCode }}
                >
                  ({data.productCode})
                </span>
              </div>
            </div>

            {isSmall ? (
              <div className="flex flex-col gap-0.5 w-full shrink-0" style={{ fontSize: fontConfig.details }}>
                <div className="flex items-baseline justify-between gap-2 w-full">
                  <div className="flex items-baseline gap-0.5 shrink-0">
                    <span className="text-slate-500 font-medium" style={{ fontSize: fontConfig.keys }}>
                      Batch:
                    </span>
                    <b className="text-slate-900 font-mono font-black">{safeBatch}</b>
                  </div>
                  {showPack && (
                    <div className="flex items-baseline gap-0.5 min-w-0 justify-end">
                      <span className="text-slate-500 font-medium shrink-0" style={{ fontSize: fontConfig.keys }}>
                        Kms:
                      </span>
                      <span className="text-slate-800 font-semibold truncate">{safePack}</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-start gap-2 w-full">
                  <div className="inline-flex items-center gap-0.5 shrink-0 px-1 py-0.2 rounded-xs border border-slate-900 bg-rose-50/70">
                    <span className="text-rose-700 font-extrabold" style={{ fontSize: fontConfig.keys }}>
                      ED:
                    </span>
                    <b className="text-rose-700 font-black">{safeEd}</b>
                  </div>
                  <div className="flex items-baseline gap-0.5 shrink-0">
                    <span className="text-slate-500 font-medium" style={{ fontSize: fontConfig.keys }}>
                      Tgl:
                    </span>
                    <b className="text-slate-800 font-bold">{safeProdDate}</b>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 shrink-0" style={{ fontSize: fontConfig.details }}>
                <div className="flex items-baseline gap-1 min-w-0">
                  <span className="text-slate-500 font-medium shrink-0" style={{ fontSize: fontConfig.keys }}>
                    Batch:
                  </span>
                  <b className="text-slate-900 font-mono font-black truncate">{safeBatch}</b>
                </div>
                {showPack && (
                  <div className="flex items-baseline gap-1 min-w-0">
                    <span className="text-slate-500 font-medium shrink-0" style={{ fontSize: fontConfig.keys }}>
                      Kemasan:
                    </span>
                    <span className="text-slate-800 font-semibold truncate">{safePack}</span>
                  </div>
                )}
                <div className="flex items-baseline gap-1 shrink-0">
                  <span className="text-slate-500 font-medium shrink-0" style={{ fontSize: fontConfig.keys }}>
                    ED:
                  </span>
                  <b className="text-rose-600 font-black">{safeEd}</b>
                </div>
                <div className="flex items-baseline gap-1 min-w-0">
                  <span className="text-slate-500 font-medium shrink-0" style={{ fontSize: fontConfig.keys }}>
                    Tgl:
                  </span>
                  <b className="text-slate-800 font-bold truncate">{safeProdDate}</b>
                </div>
              </div>
            )}

            {showBarcode && (
              <div className="pt-0.5 border-t border-slate-200 flex flex-col items-center shrink-0">
                <BarcodeRenderer
                  value={safeBatch}
                  height={isSmall ? Math.min(11, fontConfig.barcodeHeight) : Math.min(20, fontConfig.barcodeHeight)}
                  width={isSmall ? 0.95 : 1.15}
                  displayValue={false}
                  className={`w-full ${isSmall ? 'max-h-[16px]' : 'max-h-[26px]'}`}
                />
                <div
                  className="font-mono text-slate-800 tracking-widest text-center"
                  style={{
                    fontSize: fontConfig.barcodeText,
                    lineHeight: 1,
                    marginTop: '1px'
                  }}
                >
                  *{safeBatch}*
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export const LabelPrintModal: React.FC<LabelPrintModalProps> = ({
  isOpen,
  onClose,
  data,
  companyProfile,
  businessName,
  initialSizeId = '2.5x5',
  initialFontSizePreset = 'standard',
  initialFontFamily = 'modern-sans',
  initialOrientation = 'portrait'
}) => {
  const resolvedCompanyName = companyProfile?.name?.trim() || businessName?.trim() || 'Usaha Saya';
  const [selectedSizeId, setSelectedSizeId] = useState<string>(initialSizeId);
  const [copies, setCopies] = useState<number>(data.qty && data.qty > 0 ? data.qty : 1);
  const [fontSizePreset, setFontSizePreset] = useState<FontSizePreset>(initialFontSizePreset);
  const [fontFamily, setFontFamily] = useState<LabelFontFamily>(initialFontFamily);
  const [showCompany, setShowCompany] = useState(true);
  const [showHalal, setShowHalal] = useState(true);
  const [showPack, setShowPack] = useState(true);
  const [showBarcode, setShowBarcode] = useState(true);
  const [zoomMode, setZoomMode] = useState<'actual' | 'zoom'>('zoom');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>(initialOrientation);

  // Sync initial size and formatting options when opened
  React.useEffect(() => {
    if (isOpen) {
      if (initialSizeId) setSelectedSizeId(initialSizeId);
      if (initialFontSizePreset) setFontSizePreset(initialFontSizePreset);
      if (initialFontFamily) setFontFamily(initialFontFamily);
      if (initialOrientation) setOrientation(initialOrientation);
      if (data.qty && data.qty > 0) {
        setCopies(data.qty);
      }
    }
  }, [isOpen, initialSizeId, initialFontSizePreset, initialFontFamily, initialOrientation, data.qty]);

  const activeSize = useMemo(() => {
    return LABEL_SIZE_OPTIONS.find((s) => s.id === selectedSizeId) || LABEL_SIZE_OPTIONS[0];
  }, [selectedSizeId]);

  if (!isOpen) return null;

  const handlePrint = () => {
    printLabelWindow(data, activeSize, copies, {
      showCompany,
      showHalal,
      showPack,
      showBarcode,
      companyName: resolvedCompanyName,
      fontSizePreset,
      fontFamily,
      orientation: activeSize.id === '10x15' ? orientation : 'landscape'
    });
  };

  const handleDownloadPdf = () => {
    exportLabelPDF(data, activeSize, copies, {
      showCompany,
      showHalal,
      showPack,
      showBarcode,
      companyName: resolvedCompanyName,
      fontSizePreset,
      orientation: activeSize.id === '10x15' ? orientation : 'landscape'
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-emerald-50/50 via-white to-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#087443]/10 text-[#087443] flex items-center justify-center font-bold shadow-inner">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                Cetak Label Produk &amp; Barcode
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {activeSize.name}
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                Pilih ukuran stiker thermal, periksa live preview, dan cetak dengan barcode Code-128
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Controls & Sizing */}
          <div className="lg:col-span-6 space-y-5">
            {/* 1. Pilih Ukuran Label */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-black text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                  <Sliders className="w-3.5 h-3.5 text-[#087443]" /> 1. Pilihan Ukuran Label:
                </label>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  {activeSize.widthMm} × {activeSize.heightMm} mm
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {LABEL_SIZE_OPTIONS.map((opt) => {
                  const isSelected = opt.id === selectedSizeId;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedSizeId(opt.id)}
                      className={`p-3 rounded-2xl text-left transition-all border cursor-pointer relative flex flex-col justify-between ${
                        isSelected
                          ? 'border-[#087443] bg-emerald-50/50 shadow-sm ring-2 ring-[#087443]/20'
                          : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50/70'
                      }`}
                    >
                      {opt.isPopular && (
                        <span className="absolute -top-2 right-2 text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-700 text-white shadow-2xs">
                          Rekomendasi
                        </span>
                      )}
                      <div>
                        <div className="flex items-center justify-between">
                          <b
                            className={`text-xs font-extrabold ${
                              isSelected ? 'text-[#087443]' : 'text-slate-900'
                            }`}
                          >
                            {opt.name}
                          </b>
                          {isSelected && <Check className="w-4 h-4 text-[#087443]" />}
                        </div>
                        <p className="text-[10px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                          {opt.description}
                        </p>
                      </div>
                      <div className="mt-2 pt-1 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                        <span>{opt.widthMm}mm</span>
                        <span>×</span>
                        <span>{opt.heightMm}mm</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Posisi / Orientasi Cetak Khusus 10x15 */}
              {selectedSizeId === '10x15' && (
                <div className="mt-2.5 p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200/90 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                      <span className="text-sm">🔄</span> Posisi &amp; Orientasi Cetak:
                    </span>
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100/90 px-2 py-0.5 rounded-md">
                      {orientation === 'portrait' ? '↕ Vertikal (Tegak 100×150 mm)' : '↔ Horizontal (Mendatar 150×100 mm)'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setOrientation('portrait')}
                      className={`min-h-[44px] py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all border cursor-pointer ${
                        orientation === 'portrait'
                          ? 'bg-[#087443] text-white border-[#087443] shadow-xs ring-2 ring-[#087443]/20'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span>↕</span> Vertikal (Tegak)
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrientation('landscape')}
                      className={`min-h-[44px] py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all border cursor-pointer ${
                        orientation === 'landscape'
                          ? 'bg-[#087443] text-white border-[#087443] shadow-xs ring-2 ring-[#087443]/20'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span>↔</span> Horizontal (Mendatar)
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Jumlah Lembar (Copies) */}
            <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200/80 space-y-3">
              <label className="text-xs font-black text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                <Copy className="w-3.5 h-3.5 text-[#087443]" /> 2. Jumlah Lembar Label:
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center border border-slate-300 rounded-xl bg-white overflow-hidden shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setCopies((c) => Math.max(1, c - 1))}
                    className="min-h-[44px] min-w-[44px] px-3 py-2 text-slate-600 hover:bg-slate-100 font-black text-sm cursor-pointer flex items-center justify-center"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={1000}
                    value={copies}
                    onChange={(e) => setCopies(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-16 min-h-[44px] text-center font-bold text-base sm:text-sm text-slate-900 focus:outline-hidden py-2"
                  />
                  <button
                    type="button"
                    onClick={() => setCopies((c) => c + 1)}
                    className="min-h-[44px] min-w-[44px] px-3 py-2 text-slate-600 hover:bg-slate-100 font-black text-sm cursor-pointer flex items-center justify-center"
                  >
                    +
                  </button>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setCopies(1)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      copies === 1
                        ? 'bg-[#087443] text-white shadow-2xs'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    1 Lembar (Tes)
                  </button>
                  {data.qty && data.qty > 1 && (
                    <button
                      type="button"
                      onClick={() => setCopies(data.qty || 1)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        copies === data.qty
                          ? 'bg-[#087443] text-white shadow-2xs'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Semua Porsi ({data.qty} pcs)
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Pada printer thermal continuous, setiap lembar akan otomatis dipisahkan (page break) sehingga stiker siap tempel.
              </p>
            </div>

            {/* 3. Pengaturan Ukuran Font (Font Size) */}
            <div className="bg-emerald-50/40 p-4 rounded-2xl border border-emerald-200/60 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                  <span className="w-5 h-5 rounded-md bg-[#087443] text-white flex items-center justify-center text-[11px] font-black font-serif">A</span>
                  3. Pengaturan Ukuran Font:
                </label>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {FONT_SIZE_PRESETS[fontSizePreset].badge}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(FONT_SIZE_PRESETS) as FontSizePreset[]).map((key) => {
                  const preset = FONT_SIZE_PRESETS[key];
                  const isSel = fontSizePreset === key;
                  const cfg =
                    activeSize.id === '2.5x5' || activeSize.id === '3x5'
                      ? preset.config_2_5x5
                      : activeSize.id === '10x15'
                      ? preset.config_10x15
                      : preset.config_large;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFontSizePreset(key)}
                      className={`p-2.5 rounded-xl text-left border cursor-pointer transition-all ${
                        isSel
                          ? 'border-[#087443] bg-white shadow-xs ring-2 ring-[#087443]/20 font-bold'
                          : 'border-slate-200 bg-white/70 hover:bg-white text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className={isSel ? 'text-[#087443] font-black' : 'font-extrabold text-slate-900'}>
                          {preset.label}
                        </span>
                        {isSel && <Check className="w-3.5 h-3.5 text-[#087443]" />}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1 font-mono">
                        <span>Nama: {cfg.productName}</span>
                        <span>ED: {cfg.details}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500 leading-snug">
                {FONT_SIZE_PRESETS[fontSizePreset].description}
              </p>
            </div>

            {/* 4. Gaya / Jenis Font (Typography) */}
            <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200/80 space-y-2.5">
              <label className="text-xs font-black text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                <Sliders className="w-3.5 h-3.5 text-[#087443]" /> 4. Jenis Huruf (Font):
              </label>
              <div className="grid grid-cols-2 gap-2">
                {FONT_FAMILIES.map((fam) => {
                  const isSel = fontFamily === fam.id;
                  return (
                    <button
                      key={fam.id}
                      type="button"
                      onClick={() => setFontFamily(fam.id)}
                      className={`p-2 rounded-xl text-left border cursor-pointer transition-all ${
                        isSel
                          ? 'border-[#087443] bg-white shadow-xs ring-1.5 ring-[#087443]/30 font-bold'
                          : 'border-slate-200 bg-white/80 hover:bg-white text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={isSel ? 'text-[#087443] font-bold' : 'text-slate-800 font-semibold'}
                          style={{ fontFamily: fam.css }}
                        >
                          {fam.name}
                        </span>
                        {isSel && <Check className="w-3 h-3 text-[#087443]" />}
                      </div>
                      <span className="text-[9px] text-slate-400 block truncate mt-0.5">
                        {fam.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5. Pengaturan Tampilan Elemen */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label className="text-xs font-black text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-[#087443]" /> 5. Elemen yang Dicetak:
                </label>
                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCompany(true);
                      setShowHalal(true);
                      setShowPack(true);
                      setShowBarcode(true);
                    }}
                    className="min-h-[44px] sm:min-h-0 font-bold text-[#087443] hover:text-[#065e36] bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 cursor-pointer transition-colors"
                  >
                    + Semua Elemen (Lengkap)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCompany(false);
                      setShowHalal(false);
                      setShowPack(false);
                      setShowBarcode(true);
                    }}
                    className="min-h-[44px] sm:min-h-0 text-slate-500 hover:text-slate-800 bg-white px-2.5 py-1 rounded-lg border border-slate-200 cursor-pointer transition-colors"
                  >
                    Ringkas
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="min-h-[44px] flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCompany}
                    onChange={(e) => setShowCompany(e.target.checked)}
                    className="w-4 h-4 rounded text-[#087443] focus:ring-[#087443]"
                  />
                  <span className="font-semibold text-slate-800">Nama Perusahaan</span>
                </label>
                <label className="min-h-[44px] flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showHalal}
                    onChange={(e) => setShowHalal(e.target.checked)}
                    className="w-4 h-4 rounded text-[#087443] focus:ring-[#087443]"
                  />
                  <span className="font-semibold text-slate-800">Badge Halal</span>
                </label>
                <label className="min-h-[44px] flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPack}
                    onChange={(e) => setShowPack(e.target.checked)}
                    className="w-4 h-4 rounded text-[#087443] focus:ring-[#087443]"
                  />
                  <span className="font-semibold text-slate-800">Jenis Kemasan</span>
                </label>
                <label className="min-h-[44px] flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showBarcode}
                    onChange={(e) => setShowBarcode(e.target.checked)}
                    className="w-4 h-4 rounded text-[#087443] focus:ring-[#087443]"
                  />
                  <span className="font-semibold text-slate-800">Barcode Code-128</span>
                </label>
              </div>

              {showCompany && showHalal && showPack && showBarcode && (
                <div className="mt-2.5 px-3 py-2 rounded-xl bg-emerald-50/80 border border-emerald-200 text-[11px] text-emerald-800 flex items-center gap-2">
                  <Check className="w-4 h-4 text-[#087443] shrink-0" />
                  <span>
                    <b>Tata Letak Presisi Aktif:</b> Semua materi cetak otomatis dirapatkan secara proporsional agar 100% muat di dalam label {activeSize.name} tanpa terpotong.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Preview Panel */}
          <div className="lg:col-span-6 flex flex-col justify-between bg-slate-50/70 p-4 sm:p-5 rounded-3xl border border-slate-200">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#087443]" />
                  <span className="text-xs font-black text-slate-900 uppercase tracking-wider">
                    Live Preview Stiker
                  </span>
                </div>
                <div className="flex items-center gap-1 bg-white p-0.5 rounded-xl border border-slate-200 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setZoomMode('actual')}
                    className={`min-h-[44px] sm:min-h-0 px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                      zoomMode === 'actual'
                        ? 'bg-[#087443] text-white shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Skala Nyata
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomMode('zoom')}
                    className={`min-h-[44px] sm:min-h-0 px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                      zoomMode === 'zoom'
                        ? 'bg-[#087443] text-white shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Zoom HD (Jelas)
                  </button>
                </div>
              </div>

              {/* Dimension Specs Pill */}
              <div className="flex items-center justify-between text-[11px] text-slate-500 mb-3 px-1">
                <span>
                  Ukuran Fisik:{' '}
                  <b className="text-slate-800">
                    {activeSize.id === '10x15'
                      ? orientation === 'portrait'
                        ? '10.0 cm × 15.0 cm (Vertikal)'
                        : '15.0 cm × 10.0 cm (Horizontal)'
                      : `${activeSize.widthCm} cm × ${activeSize.heightCm} cm`}
                  </b>
                </span>
                <span>
                  Orientasi:{' '}
                  <b className="text-[#087443]">
                    {activeSize.id === '10x15' && orientation === 'portrait'
                      ? '↕ Vertikal (Tegak)'
                      : 'Horizontal'}
                  </b>
                </span>
              </div>

              {/* The Live Label Box */}
              <div className="no-dark-adapt flex items-center justify-center p-3 sm:p-4 bg-slate-100/70 rounded-2xl border border-slate-200/90 shadow-inner min-h-[220px] overflow-x-auto">
                <LabelStickerPreview
                  data={data}
                  activeSize={activeSize}
                  companyName={resolvedCompanyName}
                  fontSizePreset={fontSizePreset}
                  fontFamily={fontFamily}
                  orientation={orientation}
                  zoomMode={zoomMode}
                  showCompany={showCompany}
                  showHalal={showHalal}
                  showPack={showPack}
                  showBarcode={showBarcode}
                />
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-200/80 flex items-center justify-between text-xs text-slate-500">
              <span>
                Total Cetak: <b className="text-slate-900">{copies} Lembar</b>
              </span>
              <span className="text-[#087443] font-semibold flex items-center gap-1">
                ✓ Siap Dicetak ke Printer Thermal / Stiker
              </span>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer transition-colors"
          >
            Tutup
          </button>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-[#087443] border border-[#087443]/30 font-bold text-xs flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
              title={`Unduh stiker label PDF presisi ${activeSize.widthMm}×${activeSize.heightMm} mm`}
            >
              <Download className="w-4 h-4" /> Unduh PDF Stiker ({activeSize.widthMm}×{activeSize.heightMm}mm)
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs flex items-center gap-2 shadow-md cursor-pointer transition-colors"
            >
              <Printer className="w-4 h-4" /> Cetak Label Sekarang ({copies} Lembar)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
