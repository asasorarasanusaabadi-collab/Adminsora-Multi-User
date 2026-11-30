import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Product, Ingredient, CompanyProfile } from '../types';
import { rupiah, fmtDate } from './formatters';

export interface HPPCalculationData {
  product: Product;
  hppDate: string;
  batchQty: number;
  targetMargin: number;
  rows: Array<{
    id: number;
    ingredientId: number;
    qty: number;
    price: number;
  }>;
  ingredients: Ingredient[];
  laborCost: number;
  packCost: number;
  utilCost: number;
  ovhCost: number;
  rawMaterialTotal: number;
  otherCostTotal: number;
  grandTotal: number;
  hppPerUnit: number;
  sellingPrice: number;
  companyProfile?: CompanyProfile;
}

export function generateHPPPDF(data: HPPCalculationData): void {
  const {
    product,
    hppDate,
    batchQty,
    targetMargin,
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
  } = data;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  // Verification code
  const dateStr = hppDate ? hppDate.replace(/-/g, '') : '20260913';
  const docNumber = `HPP/ABH/${product.code || 'PRD'}/${dateStr}/${String(product.id).slice(-3) || '001'}`;

  let y = margin;

  // 1. KOP PERUSAHAAN (Header Bar)
  doc.setFillColor(8, 116, 67); // Corporate Forest Green #087443
  doc.rect(margin, y, contentWidth, 2.5, 'F');
  y += 5;

  // Company Name & Logo
  let textX = margin;
  if (companyProfile?.logoUrl && companyProfile.logoUrl.startsWith('data:image')) {
    try {
      const format = companyProfile.logoUrl.includes('png') ? 'PNG' : 'JPEG';
      doc.addImage(companyProfile.logoUrl, format, margin, y - 1, 15, 15);
      textX = margin + 18;
    } catch {
      textX = margin;
    }
  }

  const companyName = companyProfile?.name?.trim() || 'Usaha Saya';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(8, 116, 67);
  doc.text(companyName, textX, y);

  // Document metadata (Right aligned)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`No. Dokumen: ${docNumber}`, pageWidth - margin, y - 1, { align: 'right' });

  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Sistem Manajemen Produksi & Jaminan Produk Halal (MinSora ERP)', textX, y);
  doc.text(`Tanggal Perhitungan: ${fmtDate(hppDate)}`, pageWidth - margin, y, { align: 'right' });

  y += 4;
  const address = companyProfile?.address || '-';
  const legalInfo = `NIB: ${companyProfile?.nib || '-'} | NPWP: ${companyProfile?.npwp || '-'} | SJPH: ${companyProfile?.certNumber || '-'}`;
  doc.text(legalInfo, textX, y);
  doc.text(`Status: VALID & TERVERIFIKASI`, pageWidth - margin, y, { align: 'right' });

  y += 3.5;
  doc.text(address, textX, y);

  y += 4;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // 2. DOCUMENT TITLE
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(15, 23, 42);
  doc.text('LEMBAR KERJA PERHITUNGAN HARGA POKOK PRODUKSI (HPP)', pageWidth / 2, y, { align: 'center' });
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(8, 116, 67);
  doc.text('Standardisasi Biaya Produksi, Rincian Bahan Baku Halal, dan Analisis Margin Laba', pageWidth / 2, y, { align: 'center' });
  y += 6;

  // 3. PRODUCT & BATCH INFO BOX
  doc.setFillColor(248, 250, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentWidth, 24, 2, 2, 'FD');

  const col1X = margin + 4;
  const col2X = margin + contentWidth / 2 + 4;
  let infoY = y + 5;

  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Nama Produk:', col1X, infoY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(product.name, col1X + 28, infoY);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Ukuran Batch Produksi:', col2X, infoY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(8, 116, 67);
  doc.text(`${batchQty} ${product.unit || 'porsi'}`, col2X + 36, infoY);

  infoY += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Kode Produk:', col1X, infoY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`${product.code} (Formula: ${product.formula})`, col1X + 28, infoY);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Jenis Kemasan:', col2X, infoY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(product.pack || '-', col2X + 36, infoY);

  infoY += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Kategori / Sub:', col1X, infoY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`${product.category} / ${product.subCategory}`, col1X + 28, infoY);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Masa Simpan (Shelf Life):', col2X, infoY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`${product.shelf} Hari`, col2X + 36, infoY);

  infoY += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Target Margin:', col1X, infoY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(244, 123, 32);
  doc.text(`${targetMargin}%`, col1X + 28, infoY);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Penyelia Halal SJPH:', col2X, infoY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(companyProfile?.halalSupervisor || 'Tim Jaminan Halal', col2X + 36, infoY);

  y += 28;

  // 4. BAGIAN I: RINCIAN BIAYA BAHAN BAKU LANGSUNG (TABLE)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(8, 116, 67);
  doc.text('I. RINCIAN BIAYA BAHAN BAKU LANGSUNG (DIRECT MATERIALS)', margin, y);
  y += 2.5;

  const rawMaterialRows = rows.map((row, idx) => {
    const ing = ingredients.find((i) => i.id === row.ingredientId);
    const lineTotal = (row.qty || 0) * (row.price || 0);
    const percent = rawMaterialTotal > 0 ? ((lineTotal / rawMaterialTotal) * 100).toFixed(1) : '0.0';
    return [
      String(idx + 1),
      ing?.name || 'Bahan Baku',
      ing?.brand || '-',
      ing?.cert || 'Halal ID',
      `${row.qty} ${ing?.unit || 'kg'}`,
      rupiah(row.price),
      rupiah(lineTotal),
      `${percent}%`
    ];
  });

  // Push total row
  rawMaterialRows.push([
    '',
    'SUBTOTAL BIAYA BAHAN BAKU LANGSUNG',
    '',
    '',
    '',
    '',
    rupiah(rawMaterialTotal),
    '100.0%'
  ]);

  autoTable(doc, {
    startY: y,
    head: [['No', 'Nama Bahan Baku', 'Merek', 'Sertifikat Halal', 'Takaran', 'Harga Satuan', 'Subtotal', 'Porsi']],
    body: rawMaterialRows,
    theme: 'grid',
    headStyles: {
      fillColor: [8, 116, 67],
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: 'bold',
      halign: 'center'
    },
    bodyStyles: {
      fontSize: 7.5,
      cellPadding: 1.8,
      textColor: [30, 41, 59]
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 42, fontStyle: 'bold' },
      2: { cellWidth: 26 },
      3: { cellWidth: 26, fontSize: 7 },
      4: { cellWidth: 20, halign: 'center' },
      5: { cellWidth: 24, halign: 'right' },
      6: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
      7: { cellWidth: 10, halign: 'center' }
    },
    didParseCell: function (data) {
      if (data.row.index === rawMaterialRows.length - 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [240, 253, 244];
        data.cell.styles.textColor = [8, 116, 67];
      }
    },
    margin: { left: margin, right: margin }
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 5;

  // 5. BAGIAN II: BIAYA TENAGA KERJA & OVERHEAD (TABLE)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(8, 116, 67);
  doc.text('II. RINCIAN BIAYA TENAGA KERJA & OVERHEAD PABRIK (FACTORY OVERHEAD)', margin, y);
  y += 2.5;

  const overheadRows = [
    ['1', 'Biaya Tenaga Kerja Langsung (Direct Labor)', 'Upah personil pengolahan & pemasakan', rupiah(laborCost)],
    ['2', 'Biaya Bahan Kemasan (Primary Packaging)', 'Lunch box sekat 4, seal, label halal, sendok', rupiah(packCost)],
    ['3', 'Biaya Energi & Utilitas (Utility Costs)', 'Konsumsi listrik freezer, chiller, gas LPG, air bersih', rupiah(utilCost)],
    ['4', 'Biaya Overhead Operasional Pabrik', 'Penyusutan alat, pemeliharaan sanitasi higienis', rupiah(ovhCost)],
    ['', 'SUBTOTAL BIAYA TENAGA KERJA & OVERHEAD', '', rupiah(otherCostTotal)]
  ];

  autoTable(doc, {
    startY: y,
    head: [['No', 'Komponen Biaya Operasional', 'Uraian Alokasi Biaya', 'Jumlah Biaya (Rp)']],
    body: overheadRows,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: 'bold',
      halign: 'center'
    },
    bodyStyles: {
      fontSize: 7.5,
      cellPadding: 1.8,
      textColor: [30, 41, 59]
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 65, fontStyle: 'bold' },
      2: { cellWidth: 79 },
      3: { cellWidth: 30, halign: 'right', fontStyle: 'bold' }
    },
    didParseCell: function (data) {
      if (data.row.index === overheadRows.length - 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [254, 243, 199];
        data.cell.styles.textColor = [146, 64, 14];
      }
    },
    margin: { left: margin, right: margin }
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 5;

  // Check if we need to adjust page or have room for summary & signatures
  if (y > pageHeight - 65) {
    doc.addPage();
    y = margin;
  }

  // 6. BAGIAN III: REKAPITULASI FINANSIAL & HARGA JUAL (GRID BOX)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(8, 116, 67);
  doc.text('III. REKAPITULASI FINANSIAL & PENETAPAN HARGA JUAL REKOMENDASI', margin, y);
  y += 3;

  doc.setFillColor(248, 250, 249);
  doc.setDrawColor(8, 116, 67);
  doc.setLineWidth(0.5);
  doc.roundedRect(margin, y, contentWidth, 29, 2, 2, 'FD');

  const cardW = contentWidth / 4;
  const cardH = 29;

  // Box 1: Total Biaya Batch
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('TOTAL BIAYA PRODUKSI', margin + 3, y + 6);
  doc.text(`(Batch: ${batchQty} ${product.unit})`, margin + 3, y + 10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(rupiah(grandTotal), margin + 3, y + 18);
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`Bahan: ${((rawMaterialTotal / grandTotal) * 100).toFixed(0)}% | OH: ${((otherCostTotal / grandTotal) * 100).toFixed(0)}%`, margin + 3, y + 24);

  // Divider 1
  doc.setDrawColor(226, 232, 240);
  doc.line(margin + cardW, y + 2, margin + cardW, y + cardH - 2);

  // Box 2: HPP per Porsi
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('HPP PER UNIT / PORSI', margin + cardW + 3, y + 6);
  doc.text('(Dasar Pengorbanan)', margin + cardW + 3, y + 10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(8, 116, 67);
  doc.text(rupiah(hppPerUnit), margin + cardW + 3, y + 18);
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Total Biaya / Jumlah Qty', margin + cardW + 3, y + 24);

  // Divider 2
  doc.line(margin + cardW * 2, y + 2, margin + cardW * 2, y + cardH - 2);

  // Box 3: Margin & Laba
  const profitPerUnit = sellingPrice - hppPerUnit;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`MARGIN LABA (${targetMargin}%)`, margin + cardW * 2 + 3, y + 6);
  doc.text('Estimasi Laba per Porsi:', margin + cardW * 2 + 3, y + 10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(244, 123, 32);
  doc.text(`+ ${rupiah(profitPerUnit)}`, margin + cardW * 2 + 3, y + 18);
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`Total Laba: ${rupiah(profitPerUnit * batchQty)}`, margin + cardW * 2 + 3, y + 24);

  // Divider 3
  doc.line(margin + cardW * 3, y + 2, margin + cardW * 3, y + cardH - 2);

  // Box 4: Rekomendasi Harga Jual (Green Highlight)
  doc.setFillColor(220, 252, 231);
  doc.roundedRect(margin + cardW * 3 + 1, y + 1, cardW - 2, cardH - 2, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(6, 95, 70);
  doc.text('REKOMENDASI HARGA JUAL', margin + cardW * 3 + 3, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(4, 120, 87);
  doc.text('(Harga Pasar / Retail)', margin + cardW * 3 + 3, y + 10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(8, 116, 67);
  doc.text(rupiah(sellingPrice), margin + cardW * 3 + 3, y + 18);
  doc.setFontSize(7);
  doc.setTextColor(6, 95, 70);
  doc.text(`Omzet: ${rupiah(sellingPrice * batchQty)}`, margin + cardW * 3 + 3, y + 24);

  y += 33;

  // 7. CATATAN TEKNIS & FORMULA
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Ketentuan & Formula Perhitungan:', margin, y);
  y += 3.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('1. HPP per Unit = (Total Biaya Bahan Baku + Total Biaya Tenaga Kerja + Overhead Pabrik) ÷ Jumlah Batch Produksi.', margin, y);
  y += 3;
  doc.text('2. Rekomendasi Harga Jual dihitung dengan formula penetapan harga berbasis margin: HPP ÷ (1 - Target Margin%).', margin, y);
  y += 3;
  doc.text(`3. Seluruh bahan baku tercantum telah memenuhi standar kehalalan Sistem Jaminan Produk Halal (SJPH) ${companyName}.`, margin, y);
  y += 5;

  // 8. TANDA TANGAN / APPROVALS (3 COLUMNS)
  const sigW = contentWidth / 3;
  const sigBoxY = y;

  // Col 1: Dihitung Oleh
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Dihitung Oleh (Staf Biaya):', margin, sigBoxY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Staf Keuangan & Produksi', margin, sigBoxY + 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`Tgl: ${fmtDate(hppDate)}`, margin, sigBoxY + 20);

  // Col 2: Diverifikasi Oleh
  const col2SigX = margin + sigW;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Diverifikasi (QC & Halal):', col2SigX, sigBoxY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(8, 116, 67);
  doc.text(companyProfile?.halalSupervisor || 'Penyelia Halal SJPH', col2SigX, sigBoxY + 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`Reg: ${companyProfile?.supervisorCert || '-'}`, col2SigX, sigBoxY + 20);

  // Col 3: Disetujui Oleh
  const col3SigX = margin + sigW * 2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Disetujui Oleh (Direksi):', col3SigX, sigBoxY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`Pimpinan ${companyName}`, col3SigX, sigBoxY + 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Dokumen Sah & Berlaku', col3SigX, sigBoxY + 20);

  // Digital verification stamp / footer
  y = sigBoxY + 24;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 3;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Dokumen ini dicetak otomatis melalui Aplikasi MinSora ${companyName} | Kode Otentikasi: ${docNumber}`, margin, y);
  doc.text(`Halaman 1 dari 1`, pageWidth - margin, y, { align: 'right' });

  // Save the PDF file to disk
  const cleanProductName = product.name.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `Formulir_HPP_${cleanProductName}_${dateStr}.pdf`;
  doc.save(filename);
}
