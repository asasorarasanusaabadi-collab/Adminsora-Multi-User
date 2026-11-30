import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Product, Ingredient, CompanyProfile, CashTransaction, Purchase, ProductionBatch, Sale } from '../types';
import { fmtDate, today, rupiah } from './formatters';

function extractInitials(name?: string): string {
  const clean = (name || 'MS')
    .replace(/^(PT\.?|CV\.?|UD\.?|KOPERASI|TOKO)\s+/i, '')
    .trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

// Generate fallback business Logo DataURL if none is provided
function getAsasoraLogoDataUrl(companyName?: string): string {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    const initials = extractInitials(companyName);
    const shortTag = (companyName || 'MINSORA')
      .replace(/^(PT\.?|CV\.?|UD\.?)\s+/i, '')
      .trim()
      .split(/\s+/)[0]
      ?.slice(0, 10)
      .toUpperCase() || 'MINSORA';

    // Circular background
    ctx.beginPath();
    ctx.arc(80, 80, 76, 0, Math.PI * 2);
    ctx.fillStyle = '#087443';
    ctx.fill();

    // Gold inner border
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f47b20';
    ctx.stroke();

    // Center circular badge
    ctx.beginPath();
    ctx.arc(80, 80, 64, 0, Math.PI * 2);
    ctx.fillStyle = '#065e36';
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 38px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, 80, 68);

    // Subtitle text
    ctx.fillStyle = '#ffdfb0';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(shortTag, 80, 102);

    ctx.fillStyle = '#a3e3be';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText('HALAL SJPH', 80, 118);

    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

// Generate organic business logo with sprout & fork motif
export function getAsasoraInvoiceLogoDataUrl(companyName?: string): string {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 300;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    ctx.clearRect(0, 0, 320, 300);

    // Left Leaf (Organic Forest Green)
    ctx.beginPath();
    ctx.moveTo(160, 160);
    ctx.bezierCurveTo(90, 140, 65, 75, 115, 35);
    ctx.bezierCurveTo(155, 55, 160, 115, 160, 160);
    ctx.fillStyle = '#4a934a';
    ctx.fill();

    // Right Leaf / Sprout with fork prongs (Gold/Amber)
    ctx.beginPath();
    ctx.moveTo(160, 160);
    ctx.bezierCurveTo(180, 115, 195, 55, 225, 40);
    ctx.bezierCurveTo(250, 80, 220, 135, 160, 160);
    ctx.fillStyle = '#e58e26';
    ctx.fill();

    // Fork tine slit accents
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(198, 70);
    ctx.lineTo(208, 92);
    ctx.moveTo(210, 64);
    ctx.lineTo(218, 86);
    ctx.moveTo(222, 58);
    ctx.lineTo(228, 80);
    ctx.stroke();

    // Stem base
    ctx.beginPath();
    ctx.moveTo(156, 155);
    ctx.quadraticCurveTo(160, 175, 158, 182);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#387b38';
    ctx.stroke();

    const cleanName = (companyName || 'MINSORA ERP').trim().toUpperCase();
    const words = cleanName.split(/\s+/);
    const primaryLine = words.slice(0, 2).join(' ').slice(0, 14);
    const secondaryLine = words.slice(2).join(' ').slice(0, 20) || 'HALAL ERP';

    ctx.fillStyle = '#1e3d23';
    ctx.font = 'bold 26px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(primaryLine, 160, 218);

    ctx.fillStyle = '#617a65';
    ctx.font = 'bold 12px Arial, Helvetica, sans-serif';
    ctx.fillText(secondaryLine, 160, 242);

    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

/**
 * EXPORT DAFTAR PRODUK KE PDF
 */
export function exportProductsPDF(products: Product[], companyProfile?: CompanyProfile): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  let y = margin;

  // 1. KOP HEADER HIJAU & EMAS
  doc.setFillColor(8, 116, 67); // Corporate Forest Green #087443
  doc.rect(margin, y, contentWidth, 2.5, 'F');
  y += 5;

  // Logo
  let logoData = companyProfile?.logoUrl;
  if (!logoData || !logoData.startsWith('data:image')) {
    logoData = getAsasoraLogoDataUrl(companyProfile?.name);
  }

  let textX = margin;
  if (logoData) {
    try {
      const format = logoData.includes('png') ? 'PNG' : 'JPEG';
      doc.addImage(logoData, format, margin, y, 16, 16);
      textX = margin + 19;
    } catch {
      textX = margin;
    }
  }

  // Identitas Perusahaan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(8, 116, 67);
  doc.text(companyProfile?.name || 'Usaha Saya', textX, y + 4);

  // Metadata Dokumen (Kanan)
  const dateStr = today().replace(/-/g, '');
  const docCode = `DOC/PRD-${dateStr}/CATALOG`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`No. Dokumen: ${docCode}`, pageWidth - margin, y + 2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Tanggal Cetak: ${fmtDate(today())}`, pageWidth - margin, y + 6.5, { align: 'right' });
  doc.text(`Status Dokumen: RESMI / TERVERIFIKASI`, pageWidth - margin, y + 11, { align: 'right' });

  // Subtitle Perusahaan
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('MinSora ERP - Divisi Pengolahan Produk & Kepatuhan SJPH', textX, y + 9);

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    companyProfile?.address || '-',
    textX,
    y + 13.5
  );

  y += 20;

  // Garis Pembatas Halus
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // 2. JUDUL DOKUMEN & SUMMARY CARD
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('MASTER KATALOG & DAFTAR PRODUK HALAL', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Lampiran Formulir SJPH: Daftar Varian Produk Jadi, Formula Standar, Kemasan, dan Shelf Life.', margin, y + 4.5);

  y += 9;

  // Summary Banner Box
  doc.setFillColor(245, 248, 246);
  doc.roundedRect(margin, y, contentWidth, 12, 2, 2, 'F');
  doc.setDrawColor(203, 238, 220);
  doc.roundedRect(margin, y, contentWidth, 12, 2, 2, 'S');

  const totalFresh = products.filter(p => p.category === 'Fresh' || p.group === 'Fresh').length;
  const totalFrozen = products.filter(p => p.category?.includes('Frozen') || p.group?.includes('Frozen')).length;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(8, 116, 67);
  doc.text(`TOTAL KATALOG: ${products.length} Varian Produk`, margin + 4, y + 7.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Fresh/Catering: ${totalFresh} Item`, margin + 65, y + 7.5);
  doc.text(`Frozen & Snack: ${totalFrozen} Item`, margin + 115, y + 7.5);
  doc.text(`Sertifikat SJPH: ${companyProfile?.certNumber || 'ID31110001234560124'}`, pageWidth - margin - 4, y + 7.5, { align: 'right' });

  y += 16;

  // 3. TABEL PRODUK
  const tableData = products.map((p, idx) => [
    p.no || idx + 1,
    p.name,
    p.code,
    p.category || 'Fresh',
    p.subCategory || '-',
    p.formula || '-',
    p.pack || 'Lunch Box',
    `${p.shelf || 1} Hari`
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [[
      'No',
      'Nama Produk',
      'Kode',
      'Kategori',
      'Sub Kategori',
      'Formula',
      'Kemasan',
      'Masa Simpan'
    ]],
    body: tableData,
    theme: 'plain',
    headStyles: {
      fillColor: [8, 116, 67],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'left',
      cellPadding: 3
    },
    styles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
      cellPadding: 2.8,
      lineColor: [241, 245, 249],
      lineWidth: 0.2
    },
    alternateRowStyles: {
      fillColor: [249, 252, 250]
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 46, fontStyle: 'bold', textColor: [8, 116, 67] },
      2: { cellWidth: 20, fontStyle: 'bold' },
      3: { cellWidth: 22 },
      4: { cellWidth: 26 },
      5: { cellWidth: 18, halign: 'center' },
      6: { cellWidth: 28 },
      7: { cellWidth: 16, halign: 'center', fontStyle: 'bold', textColor: [225, 29, 72] }
    }
  });

  // 4. FOOTER & TANDA TANGAN
  // @ts-expect-error autoTable finalY
  let finalY = doc.lastAutoTable.finalY + 10;
  if (finalY > pageHeight - 35) {
    doc.addPage();
    finalY = margin + 10;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `* Seluruh produk di atas diproduksi menggunakan fasilitas bersih dan bahan-bahan yang telah tersertifikasi Halal.`,
    margin,
    finalY
  );

  finalY += 8;

  // Signatures
  const colW = contentWidth / 3;
  const sigY = finalY;

  // Staff Administrasi
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Dipersiapkan Oleh,', margin + colW * 0.5, sigY, { align: 'center' });
  doc.text('Staff Administrasi Produk', margin + colW * 0.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('( Bagian Litbang & Mutu )', margin + colW * 0.5, sigY + 22, { align: 'center' });

  // Penyelia Halal
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Diverifikasi Oleh,', margin + colW * 1.5, sigY, { align: 'center' });
  doc.text('Penyelia Halal Bersertifikat', margin + colW * 1.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(8, 116, 67);
  doc.text(`( ${companyProfile?.halalSupervisor || 'Ahmad Fauzi, S.TP'} )`, margin + colW * 1.5, sigY + 22, { align: 'center' });

  // Pimpinan Perusahaan
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Disetujui Oleh,', margin + colW * 2.5, sigY, { align: 'center' });
  doc.text('Pimpinan Perusahaan', margin + colW * 2.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('( Direktur Operasional )', margin + colW * 2.5, sigY + 22, { align: 'center' });

  // Save / Download
  doc.save(`Daftar_Produk_${dateStr}.pdf`);
}

/**
 * EXPORT DAFTAR PRODUK KE EXCEL (.XLSX)
 */
export function exportProductsExcel(products: Product[], companyProfile?: CompanyProfile): void {
  const wb = XLSX.utils.book_new();

  const dataAoa: (string | number)[][] = [
    [companyProfile?.name || 'Usaha Saya'],
    ['DIVISI PRODUKSI & SISTEM JAMINAN PRODUK HALAL (SJPH)'],
    [`Daftar Master Produk - MinSora ERP`],
    [`Tanggal Ekspor: ${fmtDate(today())} | NIB: ${companyProfile?.nib || '-'} | No. Sertifikat Halal: ${companyProfile?.certNumber || '-'}`],
    [], // Blank line
    [
      'NO',
      'NAMA PRODUK',
      'KODE PRODUK',
      'KATEGORI',
      'KODE KATEGORI',
      'SUB KATEGORI',
      'SATUAN',
      'KODE FORMULA',
      'KEMASAN',
      'MASA SIMPAN (HARI)',
      'STATUS HALAL'
    ]
  ];

  products.forEach((p, idx) => {
    dataAoa.push([
      p.no || idx + 1,
      p.name,
      p.code,
      p.category || 'Fresh',
      p.categoryCode || 'FSH',
      p.subCategory || '-',
      p.unit || 'porsi',
      p.formula || '-',
      p.pack || 'Lunch Box',
      p.shelf || 1,
      'Halal Terdaftar'
    ]);
  });

  // Summary row
  dataAoa.push([]);
  dataAoa.push(['TOTAL VARIAN', products.length, '', '', '', '', '', '', '', '', '']);

  const ws = XLSX.utils.aoa_to_sheet(dataAoa);

  // Column widths
  ws['!cols'] = [
    { wch: 6 },  // No
    { wch: 32 }, // Nama
    { wch: 14 }, // Kode
    { wch: 16 }, // Kategori
    { wch: 14 }, // Kode Kat
    { wch: 20 }, // Sub Kat
    { wch: 10 }, // Satuan
    { wch: 14 }, // Formula
    { wch: 24 }, // Kemasan
    { wch: 18 }, // Shelf
    { wch: 16 }  // Status
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Master Produk');
  const dateStr = today().replace(/-/g, '');
  XLSX.writeFile(wb, `Daftar_Produk_${dateStr}.xlsx`);
}

/**
 * EXPORT DAFTAR BAHAN BAKU KE PDF
 */
export function exportIngredientsPDF(ingredients: Ingredient[], companyProfile?: CompanyProfile): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  let y = margin;

  // 1. KOP HEADER
  doc.setFillColor(8, 116, 67); // #087443
  doc.rect(margin, y, contentWidth, 2.5, 'F');
  y += 5;

  let logoData = companyProfile?.logoUrl;
  if (!logoData || !logoData.startsWith('data:image')) {
    logoData = getAsasoraLogoDataUrl(companyProfile?.name);
  }

  let textX = margin;
  if (logoData) {
    try {
      const format = logoData.includes('png') ? 'PNG' : 'JPEG';
      doc.addImage(logoData, format, margin, y, 16, 16);
      textX = margin + 19;
    } catch {
      textX = margin;
    }
  }

  // Identitas Perusahaan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(8, 116, 67);
  doc.text(companyProfile?.name || 'Usaha Saya', textX, y + 4);

  // Metadata Dokumen
  const dateStr = today().replace(/-/g, '');
  const docCode = `SJPH/ING-${dateStr}/APPROVED`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`No. Dokumen: ${docCode}`, pageWidth - margin, y + 2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Tanggal Cetak: ${fmtDate(today())}`, pageWidth - margin, y + 6.5, { align: 'right' });
  doc.text(`Status Audit: MEMENUHI SJPH`, pageWidth - margin, y + 11, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Daftar Bahan Baku Halal, Merek, Produsen & Sertifikasi Resmi BPJPH/MUI', textX, y + 9);

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    companyProfile?.address || '-',
    textX,
    y + 13.5
  );

  y += 20;

  // Garis Pembatas
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // 2. JUDUL DOKUMEN & SUMMARY
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('DAFTAR BAHAN BAKU HALAL RESMI (SJPH)', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Lampiran Wajib Sertifikasi Halal: Verifikasi Bahan Baku, Bahan Tambahan, dan Kemasan.', margin, y + 4.5);

  y += 9;

  // Summary Box
  doc.setFillColor(245, 248, 246);
  doc.roundedRect(margin, y, contentWidth, 12, 2, 2, 'F');
  doc.setDrawColor(203, 238, 220);
  doc.roundedRect(margin, y, contentWidth, 12, 2, 2, 'S');

  const safeCount = ingredients.filter(i => i.status === 'Aman').length;
  const criticalCount = ingredients.filter(i => i.status === 'Kritis').length;
  const needDocCount = ingredients.filter(i => i.status === 'Butuh Dokumen').length;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(8, 116, 67);
  doc.text(`TOTAL BAHAN: ${ingredients.length} Item`, margin + 4, y + 7.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Status Aman: ${safeCount} Item`, margin + 50, y + 7.5);
  doc.text(`Mendekati ED: ${criticalCount} Item`, margin + 95, y + 7.5);
  doc.text(`Butuh Dokumen: ${needDocCount} Item`, margin + 135, y + 7.5);

  y += 16;

  // 3. TABEL BAHAN BAKU
  const tableData = ingredients.map((ing, idx) => [
    idx + 1,
    ing.name,
    ing.brand,
    ing.producer,
    `${ing.stock} ${ing.unit}`,
    ing.cert || '-',
    fmtDate(ing.valid),
    ing.status
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [[
      'No',
      'Nama Bahan Baku',
      'Merek Dagang',
      'Produsen / Distributor',
      'Stok Fisik',
      'Nomor Sertifikat Halal',
      'Masa Berlaku',
      'Status'
    ]],
    body: tableData,
    theme: 'plain',
    headStyles: {
      fillColor: [8, 116, 67],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'left',
      cellPadding: 3
    },
    styles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
      cellPadding: 2.8,
      lineColor: [241, 245, 249],
      lineWidth: 0.2
    },
    alternateRowStyles: {
      fillColor: [249, 252, 250]
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 40, fontStyle: 'bold', textColor: [8, 116, 67] },
      2: { cellWidth: 26 },
      3: { cellWidth: 32 },
      4: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
      5: { cellWidth: 28, fontSize: 7 },
      6: { cellWidth: 18, halign: 'center' },
      7: { cellWidth: 14, halign: 'center', fontStyle: 'bold' }
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'body' && hookData.column.index === 7) {
        const val = hookData.cell.raw;
        if (val === 'Aman') {
          hookData.cell.styles.textColor = [8, 116, 67];
        } else if (val === 'Kritis') {
          hookData.cell.styles.textColor = [244, 123, 32];
        } else {
          hookData.cell.styles.textColor = [225, 29, 72];
        }
      }
    }
  });

  // 4. FOOTER & TANDA TANGAN
  // @ts-expect-error autoTable finalY
  let finalY = doc.lastAutoTable.finalY + 10;
  if (finalY > pageHeight - 35) {
    doc.addPage();
    finalY = margin + 10;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `* Seluruh bahan kritis telah diverifikasi dokumen sertifikasi halalnya dan diperiksa kesesuaiannya dengan SJPH MUI/BPJPH.`,
    margin,
    finalY
  );

  finalY += 8;

  // Signatures
  const colW = contentWidth / 3;
  const sigY = finalY;

  // Staff Pergudangan
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Diperiksa Oleh,', margin + colW * 0.5, sigY, { align: 'center' });
  doc.text('Staff Gudang & Logistik', margin + colW * 0.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('( Bagian Pengadaan Bahan )', margin + colW * 0.5, sigY + 22, { align: 'center' });

  // Penyelia Halal
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Diverifikasi Oleh,', margin + colW * 1.5, sigY, { align: 'center' });
  doc.text('Penyelia Halal Bersertifikat', margin + colW * 1.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(8, 116, 67);
  doc.text(`( ${companyProfile?.halalSupervisor || 'Ahmad Fauzi, S.TP'} )`, margin + colW * 1.5, sigY + 22, { align: 'center' });

  // Pimpinan Perusahaan
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Disahkan Oleh,', margin + colW * 2.5, sigY, { align: 'center' });
  doc.text('Manajemen Puncak / Direktur', margin + colW * 2.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('( Direktur Utama )', margin + colW * 2.5, sigY + 22, { align: 'center' });

  // Save / Download
  doc.save(`Daftar_Bahan_Baku_Halal_${dateStr}.pdf`);
}

/**
 * EXPORT DAFTAR BAHAN BAKU KE EXCEL (.XLSX)
 */
export function exportIngredientsExcel(ingredients: Ingredient[], companyProfile?: CompanyProfile): void {
  const wb = XLSX.utils.book_new();

  const dataAoa: (string | number)[][] = [
    [companyProfile?.name || 'Usaha Saya'],
    ['LOGISTIK & SISTEM JAMINAN PRODUK HALAL (SJPH)'],
    [`Daftar Bahan Baku & Status Sertifikat Halal`],
    [`Tanggal Ekspor: ${fmtDate(today())} | NIB: ${companyProfile?.nib || '-'} | Auditor: ${companyProfile?.halalSupervisor || '-'}`],
    [], // Blank line
    [
      'NO',
      'NAMA BAHAN BAKU',
      'MEREK',
      'PRODUSEN / DISTRIBUTOR',
      'STOK',
      'SATUAN',
      'NOMOR SERTIFIKAT HALAL',
      'MASA BERLAKU SERTIFIKAT',
      'STATUS HALAL'
    ]
  ];

  ingredients.forEach((ing, idx) => {
    dataAoa.push([
      idx + 1,
      ing.name,
      ing.brand,
      ing.producer,
      ing.stock,
      ing.unit,
      ing.cert,
      ing.valid,
      ing.status
    ]);
  });

  // Summary row
  dataAoa.push([]);
  dataAoa.push(['TOTAL BAHAN BAKU', ingredients.length, '', '', '', '', '', '', '']);

  const ws = XLSX.utils.aoa_to_sheet(dataAoa);

  // Column widths
  ws['!cols'] = [
    { wch: 6 },  // No
    { wch: 30 }, // Nama Bahan
    { wch: 22 }, // Merek
    { wch: 28 }, // Produsen
    { wch: 10 }, // Stok
    { wch: 10 }, // Satuan
    { wch: 28 }, // No Sertifikat
    { wch: 18 }, // Masa Berlaku
    { wch: 16 }  // Status
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Daftar Bahan Halal');
  const dateStr = today().replace(/-/g, '');
  XLSX.writeFile(wb, `Daftar_Bahan_Baku_Halal_${dateStr}.xlsx`);
}

export interface FinanceReportData {
  periodLabel: string;
  revenue: number;
  cogs: number;
  grossProfit: number;
  grossMargin: number;
  totalExpense: number;
  netProfit: number;
  netMargin: number;
  totalPurchases: number;
  totalQtySold: number;
  totalQtyProduced: number;
  salesCount: number;
  purchasesCount: number;
  productionsCount: number;
  expenses: { id: number; date: string; category: string; description: string; amount: number }[];
}

/**
 * EXPORT LAPORAN KEUANGAN & LABA RUGI KE PDF
 */
export function exportFinancePDF(data: FinanceReportData, companyProfile?: CompanyProfile): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  let y = margin;

  // 1. KOP HEADER
  doc.setFillColor(8, 116, 67); // #087443
  doc.rect(margin, y, contentWidth, 2.5, 'F');
  y += 5;

  let logoData = companyProfile?.logoUrl;
  if (!logoData || !logoData.startsWith('data:image')) {
    logoData = getAsasoraLogoDataUrl(companyProfile?.name);
  }

  let textX = margin;
  if (logoData) {
    try {
      const format = logoData.includes('png') ? 'PNG' : 'JPEG';
      doc.addImage(logoData, format, margin, y, 16, 16);
      textX = margin + 19;
    } catch {
      textX = margin;
    }
  }

  // Identitas Perusahaan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(8, 116, 67);
  doc.text(companyProfile?.name || 'Usaha Saya', textX, y + 4);

  // Metadata Dokumen (Kanan)
  const dateStr = today().replace(/-/g, '');
  const docCode = `FIN/LR-${dateStr}/RPT`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`No. Dokumen: ${docCode}`, pageWidth - margin, y + 2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Tanggal Cetak: ${fmtDate(today())}`, pageWidth - margin, y + 6.5, { align: 'right' });
  doc.text(`Siklus Laporan: RESMI TERSINKRONISASI`, pageWidth - margin, y + 11, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Divisi Akuntansi, Anggaran & Pengendalian Biaya Operasional Halal', textX, y + 9);

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    companyProfile?.address || '-',
    textX,
    y + 13.5
  );

  y += 20;

  // Pembatas
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // 2. JUDUL DOKUMEN & PERIODE BADGE
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('LAPORAN KEUANGAN & LABA RUGI KOMPREHENSIF', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Periode Evaluasi: ${data.periodLabel}`, margin, y + 4.5);

  y += 9;

  // Summary Metrics Box
  doc.setFillColor(245, 248, 246);
  doc.roundedRect(margin, y, contentWidth, 14, 2, 2, 'F');
  doc.setDrawColor(203, 238, 220);
  doc.roundedRect(margin, y, contentWidth, 14, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(8, 116, 67);
  doc.text(`OMZET: Rp ${data.revenue.toLocaleString('id-ID')}`, margin + 4, y + 5.5);
  doc.text(`LABA BERSIH: Rp ${data.netProfit.toLocaleString('id-ID')}`, margin + 4, y + 10.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`HPP Terpakai: Rp ${data.cogs.toLocaleString('id-ID')}`, margin + 65, y + 5.5);
  doc.text(`Beban Operasional: Rp ${data.totalExpense.toLocaleString('id-ID')}`, margin + 65, y + 10.5);

  doc.text(`Net Margin: ${data.netMargin.toFixed(1)}%`, margin + 130, y + 5.5);
  doc.text(`Pembelian Gudang: Rp ${data.totalPurchases.toLocaleString('id-ID')}`, margin + 130, y + 10.5);

  y += 18;

  // 3. TABEL LABA RUGI KOMPREHENSIF
  const statementRows = [
    ['1', 'Pendapatan / Penjualan Usaha Bersih', `${data.salesCount} Transaksi`, `Rp ${data.revenue.toLocaleString('id-ID')}`, '100.0%'],
    ['2', '(-) Beban Pokok Penjualan (HPP Bahan Terpakai)', 'Formula SJPH', `(Rp ${data.cogs.toLocaleString('id-ID')})`, `${data.revenue > 0 ? ((data.cogs / data.revenue) * 100).toFixed(1) : 0}%`],
    ['3', 'LABA KOTOR (GROSS PROFIT)', 'Penjualan - HPP', `Rp ${data.grossProfit.toLocaleString('id-ID')}`, `${data.grossMargin.toFixed(1)}%`],
    ['4', '(-) Beban Operasional (Listrik, Gas, Gaji, dll)', `${data.expenses.length} Pos Biaya`, `(Rp ${data.totalExpense.toLocaleString('id-ID')})`, `${data.revenue > 0 ? ((data.totalExpense / data.revenue) * 100).toFixed(1) : 0}%`],
    ['5', 'LABA BERSIH USAHA (NET PROFIT)', 'Laba Kotor - Beban', `Rp ${data.netProfit.toLocaleString('id-ID')}`, `${data.netMargin.toFixed(1)}%`],
    ['6', 'Arus Kas Pembelian Bahan Baku Gudang (Cash Flow)', `${data.purchasesCount} Faktur`, `Rp ${data.totalPurchases.toLocaleString('id-ID')}`, '-']
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [[
      'No',
      'Komponen Keuangan',
      'Basis Perhitungan',
      'Nominal (Rp)',
      'Rasio (%)'
    ]],
    body: statementRows,
    theme: 'plain',
    headStyles: {
      fillColor: [8, 116, 67],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      cellPadding: 3
    },
    styles: {
      fontSize: 8,
      textColor: [30, 41, 59],
      cellPadding: 3,
      lineColor: [241, 245, 249],
      lineWidth: 0.2
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 70, fontStyle: 'bold' },
      2: { cellWidth: 40 },
      3: { cellWidth: 40, halign: 'right', fontStyle: 'bold' },
      4: { cellWidth: 22, halign: 'center' }
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'body') {
        const rowIdx = hookData.row.index;
        if (rowIdx === 2 || rowIdx === 4) {
          hookData.cell.styles.fillColor = [233, 248, 240];
          hookData.cell.styles.textColor = [8, 116, 67];
          hookData.cell.styles.fontStyle = 'bold';
        }
      }
    }
  });

  // @ts-expect-error autoTable finalY
  let finalY = doc.lastAutoTable.finalY + 8;

  // 4. TABEL BEBAN OPERASIONAL (Jika ada)
  if (data.expenses.length > 0 && finalY < pageHeight - 65) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text('Rincian Beban Operasional Tercatat:', margin, finalY);
    finalY += 3;

    const expenseTableData = data.expenses.slice(0, 10).map((ex, i) => [
      i + 1,
      fmtDate(ex.date),
      ex.category,
      ex.description,
      `Rp ${ex.amount.toLocaleString('id-ID')}`
    ]);

    autoTable(doc, {
      startY: finalY,
      margin: { left: margin, right: margin },
      head: [['No', 'Tanggal', 'Kategori', 'Keterangan', 'Nominal']],
      body: expenseTableData,
      theme: 'plain',
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [51, 65, 85],
        fontSize: 7.5,
        fontStyle: 'bold',
        cellPadding: 2
      },
      styles: {
        fontSize: 7,
        textColor: [71, 85, 105],
        cellPadding: 2
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 25 },
        2: { cellWidth: 45 },
        3: { cellWidth: 70 },
        4: { cellWidth: 34, halign: 'right', fontStyle: 'bold', textColor: [225, 29, 72] }
      }
    });

    // @ts-expect-error autoTable finalY
    finalY = doc.lastAutoTable.finalY + 8;
  }

  if (finalY > pageHeight - 35) {
    doc.addPage();
    finalY = margin + 10;
  }

  // 5. SIGNATURE BLOCK
  const colW = contentWidth / 3;
  const sigY = finalY;

  // Bagian Keuangan
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Dibuat Oleh,', margin + colW * 0.5, sigY, { align: 'center' });
  doc.text('Staff Keuangan & Anggaran', margin + colW * 0.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('( Bagian Akuntansi )', margin + colW * 0.5, sigY + 22, { align: 'center' });

  // Penyelia Halal
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Diverifikasi Oleh,', margin + colW * 1.5, sigY, { align: 'center' });
  doc.text('Penyelia Halal Bersertifikat', margin + colW * 1.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(8, 116, 67);
  doc.text(`( ${companyProfile?.halalSupervisor || 'Ahmad Fauzi, S.TP'} )`, margin + colW * 1.5, sigY + 22, { align: 'center' });

  // Pimpinan Perusahaan
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Mengetahui & Menyetujui,', margin + colW * 2.5, sigY, { align: 'center' });
  doc.text('Pimpinan Perusahaan', margin + colW * 2.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('( Direktur Utama )', margin + colW * 2.5, sigY + 22, { align: 'center' });

  doc.save(`Laporan_Laba_Rugi_${dateStr}.pdf`);
}

/**
 * EXPORT LAPORAN KEUANGAN KE EXCEL (.XLSX)
 */
export function exportFinanceExcel(data: FinanceReportData, companyProfile?: CompanyProfile): void {
  const wb = XLSX.utils.book_new();

  const pnlAoa: (string | number)[][] = [
    [companyProfile?.name || 'Usaha Saya'],
    ['DIVISI KEUANGAN, AKUNTANSI & SISTEM JAMINAN PRODUK HALAL'],
    [`Laporan Laba Rugi Komprehensif - ${data.periodLabel}`],
    [`Tanggal Cetak: ${fmtDate(today())} | Auditor: ${companyProfile?.halalSupervisor || '-'}`],
    [],
    ['KOMPONEN KEUANGAN', 'BASIS PERHITUNGAN', 'NOMINAL (RP)', 'RASIO TERHADAP OMZET'],
    ['Pendapatan / Omzet Penjualan', `${data.salesCount} Transaksi`, data.revenue, '100%'],
    ['(-) Beban Pokok Penjualan (HPP)', 'Formula Standar SJPH', -data.cogs, `${data.revenue > 0 ? ((data.cogs / data.revenue) * 100).toFixed(1) : 0}%`],
    ['LABA KOTOR (GROSS PROFIT)', 'Omzet - HPP', data.grossProfit, `${data.grossMargin.toFixed(1)}%`],
    ['(-) Beban Operasional', `${data.expenses.length} Pos Biaya`, -data.totalExpense, `${data.revenue > 0 ? ((data.totalExpense / data.revenue) * 100).toFixed(1) : 0}%`],
    ['LABA BERSIH (NET PROFIT)', 'Laba Kotor - Beban', data.netProfit, `${data.netMargin.toFixed(1)}%`],
    [],
    ['ARUS KAS OPERASIONAL LAINNYA', '', '', ''],
    ['Pembelian Bahan Gudang', `${data.purchasesCount} Faktur Pembelian`, data.totalPurchases, 'Arus Kas Keluar'],
    ['Volume Produk Terjual', 'Penjualan Riil', data.totalQtySold, 'Porsi/Pack'],
    ['Volume Produksi Selesai', `${data.productionsCount} Batch Produksi`, data.totalQtyProduced, 'Porsi']
  ];

  const wsPnl = XLSX.utils.aoa_to_sheet(pnlAoa);
  wsPnl['!cols'] = [
    { wch: 38 },
    { wch: 25 },
    { wch: 20 },
    { wch: 24 }
  ];
  XLSX.utils.book_append_sheet(wb, wsPnl, 'Laba Rugi');

  // Sheet 2: Detail Beban Operasional
  const expAoa: (string | number)[][] = [
    ['RINCIAN BEBAN OPERASIONAL'],
    [`Periode: ${data.periodLabel}`],
    [],
    ['NO', 'TANGGAL', 'KATEGORI BEBAN', 'KETERANGAN', 'NOMINAL (RP)']
  ];

  data.expenses.forEach((ex, idx) => {
    expAoa.push([
      idx + 1,
      ex.date,
      ex.category,
      ex.description,
      ex.amount
    ]);
  });

  expAoa.push([]);
  expAoa.push(['TOTAL BEBAN OPERASIONAL', '', '', '', data.totalExpense]);

  const wsExp = XLSX.utils.aoa_to_sheet(expAoa);
  wsExp['!cols'] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 24 },
    { wch: 36 },
    { wch: 18 }
  ];
  XLSX.utils.book_append_sheet(wb, wsExp, 'Rincian Beban');

  const dateStr = today().replace(/-/g, '');
  XLSX.writeFile(wb, `Laporan_Keuangan_${dateStr}.xlsx`);
}

export interface CashFlowReportData {
  periodLabel: string;
  initialBalance: number;
  totalInflow: number;
  totalOutflow: number;
  netCashFlow: number;
  finalBalance: number;
  transactions: CashTransaction[];
  inflowByCategory: { category: string; amount: number; percentage: number }[];
  outflowByCategory: { category: string; amount: number; percentage: number }[];
}

/**
 * EXPORT LAPORAN ARUS KAS KE PDF RESMI
 */
export function exportCashFlowPDF(data: CashFlowReportData, companyProfile?: CompanyProfile): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  let y = margin;

  // 1. KOP HEADER
  doc.setFillColor(8, 116, 67); // #087443
  doc.rect(margin, y, contentWidth, 2.5, 'F');
  y += 5;

  let logoData = companyProfile?.logoUrl;
  if (!logoData || !logoData.startsWith('data:image')) {
    logoData = getAsasoraLogoDataUrl(companyProfile?.name);
  }

  let textX = margin;
  if (logoData) {
    try {
      const format = logoData.includes('png') ? 'PNG' : 'JPEG';
      doc.addImage(logoData, format, margin, y, 16, 16);
      textX = margin + 19;
    } catch {
      textX = margin;
    }
  }

  // Identitas Perusahaan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(8, 116, 67);
  doc.text(companyProfile?.name || 'Usaha Saya', textX, y + 4);

  // Metadata Dokumen (Kanan)
  const dateStr = today().replace(/-/g, '');
  const docCode = `KAS/CF-${dateStr}/RPT`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`No. Dokumen: ${docCode}`, pageWidth - margin, y + 2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Tanggal Cetak: ${fmtDate(today())}`, pageWidth - margin, y + 6.5, { align: 'right' });
  doc.text(`Siklus Laporan: BUKU KAS MUTASI AKTIF`, pageWidth - margin, y + 11, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Divisi Keuangan, Perbendaharaan Kas & Likuiditas Halal', textX, y + 9);

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    companyProfile?.address || '-',
    textX,
    y + 13.5
  );

  y += 20;

  // Pembatas
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // 2. JUDUL DOKUMEN & PERIODE
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('LAPORAN ARUS KAS (CASH FLOW STATEMENT)', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Periode Evaluasi: ${data.periodLabel}`, margin, y + 4.5);

  y += 9;

  // Summary Metrics Box
  doc.setFillColor(245, 248, 246);
  doc.roundedRect(margin, y, contentWidth, 14, 2, 2, 'F');
  doc.setDrawColor(203, 238, 220);
  doc.roundedRect(margin, y, contentWidth, 14, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`SALDO AWAL: Rp ${data.initialBalance.toLocaleString('id-ID')}`, margin + 3, y + 5.5);
  doc.setTextColor(8, 116, 67);
  doc.text(`TOTAL PEMASUKAN (+): Rp ${data.totalInflow.toLocaleString('id-ID')}`, margin + 3, y + 10.5);

  doc.setTextColor(225, 29, 72);
  doc.text(`TOTAL PENGELUARAN (-): Rp ${data.totalOutflow.toLocaleString('id-ID')}`, margin + 55, y + 5.5);
  doc.setTextColor(data.netCashFlow >= 0 ? 8 : 225, data.netCashFlow >= 0 ? 116 : 29, data.netCashFlow >= 0 ? 67 : 72);
  doc.text(`ARUS KAS BERSIH: Rp ${data.netCashFlow.toLocaleString('id-ID')}`, margin + 55, y + 10.5);

  doc.setTextColor(8, 116, 67);
  doc.setFontSize(8.5);
  doc.text(`SALDO AKHIR KAS: Rp ${data.finalBalance.toLocaleString('id-ID')}`, margin + 125, y + 8);

  y += 18;

  // 3. TABEL MUTASI ARUS KAS
  const cashRows = data.transactions.map((t, idx) => [
    idx + 1,
    fmtDate(t.date),
    t.trxNo || '-',
    t.category,
    t.description,
    t.paymentMethod || 'Kas/Bank',
    t.type === 'Pemasukan' ? `Rp ${t.amount.toLocaleString('id-ID')}` : '-',
    t.type === 'Pengeluaran' ? `Rp ${t.amount.toLocaleString('id-ID')}` : '-',
    t.runningBalance !== undefined ? `Rp ${t.runningBalance.toLocaleString('id-ID')}` : '-'
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [[
      'No',
      'Tanggal',
      'No. Trx',
      'Kategori',
      'Keterangan',
      'Metode',
      'Pemasukan (Rp)',
      'Pengeluaran (Rp)',
      'Saldo (Rp)'
    ]],
    body: cashRows,
    theme: 'striped',
    headStyles: {
      fillColor: [8, 116, 67],
      textColor: [255, 255, 255],
      fontSize: 7,
      fontStyle: 'bold',
      halign: 'left'
    },
    styles: {
      fontSize: 6.5,
      textColor: [30, 41, 59],
      cellPadding: 1.8
    },
    columnStyles: {
      0: { cellWidth: 7, halign: 'center' },
      1: { cellWidth: 16 },
      2: { cellWidth: 16 },
      3: { cellWidth: 20 },
      4: { cellWidth: 42 },
      5: { cellWidth: 20 },
      6: { cellWidth: 20, halign: 'right', fontStyle: 'bold', textColor: [8, 116, 67] },
      7: { cellWidth: 20, halign: 'right', fontStyle: 'bold', textColor: [225, 29, 72] },
      8: { cellWidth: 21, halign: 'right', fontStyle: 'bold' }
    }
  });

  // @ts-expect-error autoTable finalY
  let finalY = doc.lastAutoTable.finalY + 8;

  if (finalY > pageHeight - 35) {
    doc.addPage();
    finalY = margin + 10;
  }

  // SIGNATURE BLOCK
  const colW = contentWidth / 3;
  const sigY = finalY;

  // Bagian Kasir / Keuangan
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Dibuat Oleh,', margin + colW * 0.5, sigY, { align: 'center' });
  doc.text('Bendahara / Kasir Operasional', margin + colW * 0.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('( Bagian Keuangan )', margin + colW * 0.5, sigY + 22, { align: 'center' });

  // Penyelia Halal
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Diverifikasi Oleh,', margin + colW * 1.5, sigY, { align: 'center' });
  doc.text('Penyelia Halal Bersertifikat', margin + colW * 1.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(8, 116, 67);
  doc.text(`( ${companyProfile?.halalSupervisor || 'Ahmad Fauzi, S.TP'} )`, margin + colW * 1.5, sigY + 22, { align: 'center' });

  // Pimpinan Perusahaan
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Mengetahui & Menyetujui,', margin + colW * 2.5, sigY, { align: 'center' });
  doc.text('Pimpinan Perusahaan', margin + colW * 2.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('( Direktur Utama )', margin + colW * 2.5, sigY + 22, { align: 'center' });

  doc.save(`Laporan_Arus_Kas_${dateStr}.pdf`);
}

/**
 * EXPORT LAPORAN ARUS KAS KE EXCEL (.XLSX)
 */
export function exportCashFlowExcel(data: CashFlowReportData, companyProfile?: CompanyProfile): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Ringkasan & Rekapitulasi Arus Kas
  const summaryAoa: (string | number)[][] = [
    [companyProfile?.name || 'Usaha Saya'],
    ['DIVISI KEUANGAN & ARUS KAS OPERASIONAL'],
    [`Laporan Rekapitulasi Arus Kas - ${data.periodLabel}`],
    [`Tanggal Cetak: ${fmtDate(today())} | Auditor: ${companyProfile?.halalSupervisor || '-'}`],
    [],
    ['METRIK ARUS KAS', 'NOMINAL (RP)', 'KETERANGAN'],
    ['Saldo Awal Kas', data.initialBalance, 'Posisi kas sebelum awal periode'],
    ['Total Pemasukan Kas (+)', data.totalInflow, 'Akumulasi arus kas masuk (Penjualan lunas, modal, dll)'],
    ['Total Pengeluaran Kas (-)', -data.totalOutflow, 'Akumulasi arus kas keluar (Pembelian dibayar, beban, dll)'],
    ['Arus Kas Bersih (Net Cash Flow)', data.netCashFlow, data.netCashFlow >= 0 ? 'Surplus Kas' : 'Defisit Kas'],
    ['Saldo Akhir Kas', data.finalBalance, 'Posisi kas riil akhir periode'],
    [],
    ['RINCIAN PEMASUKAN PER KATEGORI', 'NOMINAL (RP)', 'PERSENTASE (%)']
  ];

  data.inflowByCategory.forEach((item) => {
    summaryAoa.push([item.category, item.amount, `${item.percentage.toFixed(1)}%`]);
  });

  summaryAoa.push([]);
  summaryAoa.push(['RINCIAN PENGELUARAN PER KATEGORI', 'NOMINAL (RP)', 'PERSENTASE (%)']);
  data.outflowByCategory.forEach((item) => {
    summaryAoa.push([item.category, item.amount, `${item.percentage.toFixed(1)}%`]);
  });

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryAoa);
  wsSummary['!cols'] = [{ wch: 38 }, { wch: 22 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan Kas');

  // Sheet 2: Mutasi Lengkap Buku Kas
  const trxAoa: (string | number)[][] = [
    ['BUKU MUTASI KAS LENGKAP'],
    [`Periode: ${data.periodLabel}`],
    [],
    [
      'NO',
      'TANGGAL',
      'NO. TRANSAKSI',
      'JENIS',
      'KATEGORI',
      'KETERANGAN',
      'METODE PEMBAYARAN',
      'PEMASUKAN (RP)',
      'PENGELUARAN (RP)',
      'SALDO BERJALAN (RP)',
      'SUMBER'
    ]
  ];

  data.transactions.forEach((t, idx) => {
    trxAoa.push([
      idx + 1,
      t.date,
      t.trxNo || '-',
      t.type,
      t.category,
      t.description,
      t.paymentMethod || 'Kas/Bank',
      t.type === 'Pemasukan' ? t.amount : 0,
      t.type === 'Pengeluaran' ? t.amount : 0,
      t.runningBalance !== undefined ? t.runningBalance : 0,
      t.source
    ]);
  });

  const wsTrx = XLSX.utils.aoa_to_sheet(trxAoa);
  wsTrx['!cols'] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 16 },
    { wch: 14 },
    { wch: 20 },
    { wch: 38 },
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 20 },
    { wch: 18 }
  ];
  XLSX.utils.book_append_sheet(wb, wsTrx, 'Buku Mutasi Kas');

  const dateStr = today().replace(/-/g, '');
  XLSX.writeFile(wb, `Laporan_Arus_Kas_${dateStr}.xlsx`);
}

function formatFileSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

function getImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth || 800, height: img.naturalHeight || 600 });
    };
    img.onerror = () => {
      resolve({ width: 800, height: 600 });
    };
    img.src = dataUrl;
  });
}

/**
 * EXPORT LAPORAN PEMBELIAN BAHAN BAKU KE PDF BESERTA LAMPIRAN FOTO BUKTI / NOTA
 */
export async function exportPurchasesPDF(
  purchases: Purchase[],
  periodLabel: string,
  companyProfile?: CompanyProfile
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  let y = margin;

  // 1. KOP HEADER
  doc.setFillColor(8, 116, 67); // Corporate Forest Green #087443
  doc.rect(margin, y, contentWidth, 2.5, 'F');
  y += 5;

  let logoData = companyProfile?.logoUrl;
  if (!logoData || !logoData.startsWith('data:image')) {
    logoData = getAsasoraLogoDataUrl(companyProfile?.name);
  }

  let textX = margin;
  if (logoData) {
    try {
      const format = logoData.includes('png') ? 'PNG' : 'JPEG';
      doc.addImage(logoData, format, margin, y, 16, 16);
      textX = margin + 19;
    } catch {
      textX = margin;
    }
  }

  // Identitas Perusahaan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(8, 116, 67);
  doc.text(companyProfile?.name || 'Usaha Saya', textX, y + 4);

  // Metadata Dokumen (Kanan)
  const dateStr = today().replace(/-/g, '');
  const docCode = `PUR/PB-${dateStr}/RPT`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`No. Dokumen: ${docCode}`, pageWidth - margin, y + 2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Tanggal Cetak: ${fmtDate(today())}`, pageWidth - margin, y + 6.5, { align: 'right' });
  doc.text(`Status: DOKUMEN RESMI PENGADAAN`, pageWidth - margin, y + 11, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Divisi Pengadaan Bahan Baku & Kepatuhan Sertifikasi Halal (SJPH)', textX, y + 9);

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    companyProfile?.address || '-',
    textX,
    y + 13.5
  );

  y += 20;

  // Garis Pembatas
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // 2. JUDUL DOKUMEN & PERIODE
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('LAPORAN PENGADAAN & PEMBELIAN BAHAN BAKU', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Periode: ${periodLabel}`, margin, y + 4.5);

  y += 9;

  // 3. RINGKASAN METRIK PEMBELIAN
  const totalBiaya = purchases.reduce((acc, curr) => acc + (Number(curr.total) || 0), 0);
  const totalItem = purchases.length;
  const uniqueIngredients = new Set(purchases.map((p) => p.ingredient)).size;
  const receiptsToAttach = purchases.filter((p) => p.receipt && p.receipt.dataUrl);

  doc.setFillColor(245, 248, 246);
  doc.roundedRect(margin, y, contentWidth, 14, 2, 2, 'F');
  doc.setDrawColor(203, 238, 220);
  doc.roundedRect(margin, y, contentWidth, 14, 2, 2, 'S');

  const third = contentWidth / 3;
  // Box 1: Total Pengeluaran
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('TOTAL BIAYA BELANJA', margin + 4, y + 4.5);
  doc.setFontSize(10.5);
  doc.setTextColor(8, 116, 67);
  doc.text(`Rp ${totalBiaya.toLocaleString('id-ID')}`, margin + 4, y + 10.5);

  // Box 2: Total Transaksi & Lampiran
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('TOTAL TRANSAKSI', margin + third + 4, y + 4.5);
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`${totalItem} Transaksi (${receiptsToAttach.length} Bukti Foto)`, margin + third + 4, y + 10.5);

  // Box 3: Varian Bahan
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('VARIAN BAHAN BAKU', margin + third * 2 + 4, y + 4.5);
  doc.setFontSize(10.5);
  doc.setTextColor(244, 123, 32);
  doc.text(`${uniqueIngredients} Jenis Bahan`, margin + third * 2 + 4, y + 10.5);

  y += 18;

  // 4. TABEL PEMBELIAN
  const tableRows = purchases.map((p, idx) => {
    let buktiStatus = p.receiptStatus || 'Tercatat';
    if (p.receipt && p.receipt.dataUrl) {
      const attachIdx = receiptsToAttach.findIndex((r) => r.id === p.id) + 1;
      buktiStatus = `Lampiran #${attachIdx}`;
    }
    return [
      idx + 1,
      fmtDate(p.date),
      p.ingredient,
      `${p.qty} ${p.unit}`,
      p.supplier || 'Supplier Umum',
      `Rp ${Number(p.total).toLocaleString('id-ID')}`,
      buktiStatus
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['No', 'Tanggal', 'Bahan Baku', 'Jumlah / Satuan', 'Supplier / Toko', 'Total Biaya (Rp)', 'Status Bukti']],
    body: tableRows,
    theme: 'plain',
    headStyles: {
      fillColor: [8, 116, 67],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      cellPadding: 2.8
    },
    alternateRowStyles: {
      fillColor: [250, 252, 251]
    },
    styles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
      cellPadding: 2.6,
      lineColor: [241, 245, 249],
      lineWidth: 0.2
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 22 },
      2: { cellWidth: 45, fontStyle: 'bold' },
      3: { cellWidth: 25, halign: 'center' },
      4: { cellWidth: 35 },
      5: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
      6: { cellWidth: 17, halign: 'center', fontSize: 6.5 }
    },
    foot: [
      [
        '',
        'TOTAL PENGELUARAN',
        '',
        '',
        '',
        `Rp ${totalBiaya.toLocaleString('id-ID')}`,
        ''
      ]
    ],
    footStyles: {
      fillColor: [233, 248, 240],
      textColor: [8, 116, 67],
      fontStyle: 'bold',
      fontSize: 8,
      cellPadding: 3
    }
  });

  // @ts-expect-error autoTable finalY
  let finalY = doc.lastAutoTable.finalY + 8;

  if (finalY > pageHeight - 38) {
    doc.addPage();
    finalY = margin + 10;
  }

  // 5. SIGNATURE BLOCK
  const colW = contentWidth / 3;
  const sigY = finalY;

  // Staf Pengadaan
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Dibuat Oleh,', margin + colW * 0.5, sigY, { align: 'center' });
  doc.text('Staf Pengadaan & Logistik', margin + colW * 0.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('( Bagian Pengadaan )', margin + colW * 0.5, sigY + 22, { align: 'center' });

  // Penyelia Halal
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Diverifikasi Oleh,', margin + colW * 1.5, sigY, { align: 'center' });
  doc.text('Penyelia Halal Bersertifikat', margin + colW * 1.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(8, 116, 67);
  doc.text(`( ${companyProfile?.halalSupervisor || 'Ahmad Fauzi, S.TP'} )`, margin + colW * 1.5, sigY + 22, { align: 'center' });

  // Pimpinan Perusahaan
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Mengetahui & Menyetujui,', margin + colW * 2.5, sigY, { align: 'center' });
  doc.text('Pimpinan Perusahaan', margin + colW * 2.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('( Direktur Utama )', margin + colW * 2.5, sigY + 22, { align: 'center' });

  // 6. LAMPIRAN BUKTI FOTO NOTA / STRUK PEMBELIAN
  for (let i = 0; i < receiptsToAttach.length; i++) {
    const p = receiptsToAttach[i];
    const receipt = p.receipt!;
    const attachNum = i + 1;

    // Setiap bukti transaksi diletakkan pada halaman lampiran tersendiri agar gambar jelas & terbaca
    doc.addPage();
    let attachY = margin;

    // Header Lampiran
    doc.setFillColor(8, 116, 67);
    doc.rect(margin, attachY, contentWidth, 2.5, 'F');
    attachY += 5;

    // Logo & Nama Perusahaan
    if (logoData) {
      try {
        const format = logoData.includes('png') ? 'PNG' : 'JPEG';
        doc.addImage(logoData, format, margin, attachY, 12, 12);
      } catch {
        // ignore
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(8, 116, 67);
    doc.text(companyProfile?.name || 'Usaha Saya', margin + 15, attachY + 3.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Dokumen Lampiran Bukti Fisik Nota / Faktur Pembelian Bahan Baku', margin + 15, attachY + 7.5);

    // Kanan: Nomor Lampiran
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(`LAMPIRAN #${attachNum} DARI ${receiptsToAttach.length}`, pageWidth - margin, attachY + 3.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Ref Dokumen: ${docCode}`, pageWidth - margin, attachY + 7.5, { align: 'right' });

    attachY += 13;

    // Garis Pemisah
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.4);
    doc.line(margin, attachY, pageWidth - margin, attachY);
    attachY += 4;

    // Card Informasi Rincian Transaksi
    doc.setFillColor(248, 250, 249);
    doc.roundedRect(margin, attachY, contentWidth, 24, 2, 2, 'F');
    doc.setDrawColor(203, 238, 220);
    doc.roundedRect(margin, attachY, contentWidth, 24, 2, 2, 'S');

    // Kolom 1
    const col1X = margin + 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text('TANGGAL TRANSAKSI', col1X, attachY + 4.5);
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(fmtDate(p.date), col1X, attachY + 9);

    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text('NAMA BAHAN BAKU', col1X, attachY + 15);
    doc.setFontSize(8.5);
    doc.setTextColor(8, 116, 67);
    doc.text(p.ingredient, col1X, attachY + 19.5);

    // Kolom 2
    const col2X = margin + 60;
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text('VOLUME / KUANTITAS', col2X, attachY + 4.5);
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${p.qty} ${p.unit}`, col2X, attachY + 9);

    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text('SUPPLIER / TOKO', col2X, attachY + 15);
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(p.supplier || 'Supplier Umum', col2X, attachY + 19.5);

    // Kolom 3
    const col3X = margin + 120;
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text('TOTAL BIAYA BELANJA', col3X, attachY + 4.5);
    doc.setFontSize(9.5);
    doc.setTextColor(8, 116, 67);
    doc.text(`Rp ${Number(p.total).toLocaleString('id-ID')}`, col3X, attachY + 9);

    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text('STATUS BUKTI NOTA', col3X, attachY + 15);
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(receipt.name || 'Nota_Bukti_Pembelian', col3X, attachY + 19.5);

    attachY += 27;

    // Render Foto Bukti Pembelian
    const isPdfFile = receipt.type?.includes('pdf') || receipt.dataUrl.startsWith('data:application/pdf');

    if (!isPdfFile && receipt.dataUrl.startsWith('data:image')) {
      try {
        const { width: natW, height: natH } = await getImageDimensions(receipt.dataUrl);
        const maxImgW = contentWidth; // 182mm
        const maxImgH = 185; // mm ruang tinggi yang tersedia

        const aspect = natW / (natH || 1);
        let renderW = maxImgW;
        let renderH = maxImgW / aspect;

        if (renderH > maxImgH) {
          renderH = maxImgH;
          renderW = maxImgH * aspect;
        }

        const renderX = margin + (contentWidth - renderW) / 2;
        const renderY = attachY + 2;

        // Card frame background
        doc.setFillColor(250, 250, 250);
        doc.roundedRect(renderX - 2, renderY - 2, renderW + 4, renderH + 4, 1.5, 1.5, 'F');
        doc.setDrawColor(218, 226, 222);
        doc.setLineWidth(0.3);
        doc.roundedRect(renderX - 2, renderY - 2, renderW + 4, renderH + 4, 1.5, 1.5, 'S');

        // Render Image
        const imgFormat = receipt.dataUrl.includes('png') ? 'PNG' : 'JPEG';
        doc.addImage(receipt.dataUrl, imgFormat, renderX, renderY, renderW, renderH, undefined, 'FAST');

        // Caption di bawah foto
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        const captionY = Math.min(renderY + renderH + 5, pageHeight - 10);
        doc.text(
          `Salinan Foto Dokumen: ${receipt.name || 'Bukti_Nota'} (${formatFileSize(receipt.size)}) | Terverifikasi Sistem MinSora`,
          pageWidth / 2,
          captionY,
          { align: 'center' }
        );
      } catch (imgErr) {
        console.warn('Gagal merender gambar receipt:', imgErr);
        doc.setFillColor(254, 242, 242);
        doc.roundedRect(margin, attachY, contentWidth, 50, 2, 2, 'F');
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8.5);
        doc.setTextColor(185, 28, 28);
        doc.text(`[Gagal menampilkan preview foto nota: ${receipt.name}]`, pageWidth / 2, attachY + 25, { align: 'center' });
      }
    } else {
      // Tampilan untuk file dokumen PDF
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(margin, attachY, contentWidth, 110, 2, 2, 'F');
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(margin, attachY, contentWidth, 110, 2, 2, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(30, 41, 59);
      doc.text('DOKUMEN LAMPIRAN BUKTI TRANSAKSI (FORMAT PDF)', pageWidth / 2, attachY + 45, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`Nama File: ${receipt.name || 'Bukti_Pembelian.pdf'}`, pageWidth / 2, attachY + 55, { align: 'center' });
      doc.text(`Ukuran File: ${formatFileSize(receipt.size)}`, pageWidth / 2, attachY + 62, { align: 'center' });
      doc.text('Dokumen ini terlampir dalam format PDF asli dan tersimpan di basis data MinSora ERP.', pageWidth / 2, attachY + 70, { align: 'center' });
      doc.text('Dapat diunduh secara terpisah melalui tombol "Lihat Bukti" pada aplikasi.', pageWidth / 2, attachY + 77, { align: 'center' });
    }

    // Footer Lampiran
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `MinSora ERP - ${companyProfile?.name || 'Usaha Saya'} - Lampiran Bukti Transaksi Resmi | Hal. ${doc.getNumberOfPages()}`,
      pageWidth / 2,
      pageHeight - 6,
      { align: 'center' }
    );
  }

  const sanitizedPeriod = periodLabel.replace(/[^a-zA-Z0-9]/g, '_');
  doc.save(`Laporan_Pembelian_Bahan_${sanitizedPeriod}_${dateStr}.pdf`);
}

/**
 * EXPORT LAPORAN PEMBELIAN BAHAN BAKU KE EXCEL (.XLSX)
 */
export function exportPurchasesExcel(
  purchases: Purchase[],
  periodLabel: string,
  companyProfile?: CompanyProfile
): void {
  const wb = XLSX.utils.book_new();

  const totalBiaya = purchases.reduce((acc, curr) => acc + (Number(curr.total) || 0), 0);

  const aoa: (string | number)[][] = [
    [companyProfile?.name || 'Usaha Saya'],
    ['LAPORAN PENGADAAN & PEMBELIAN BAHAN BAKU'],
    [`Periode: ${periodLabel}`],
    [`Tanggal Cetak: ${fmtDate(today())}`],
    [],
    ['No', 'Tanggal', 'Bahan Baku', 'Jumlah', 'Satuan', 'Supplier / Toko', 'Total Biaya (Rp)', 'Status Bukti']
  ];

  purchases.forEach((p, idx) => {
    aoa.push([
      idx + 1,
      p.date,
      p.ingredient,
      p.qty,
      p.unit,
      p.supplier || 'Supplier Umum',
      p.total,
      p.receipt ? 'Ada Bukti Nota' : p.receiptStatus || 'Tercatat'
    ]);
  });

  aoa.push([]);
  aoa.push(['', 'TOTAL', '', '', '', '', totalBiaya, '']);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 28 },
    { wch: 10 },
    { wch: 10 },
    { wch: 26 },
    { wch: 18 },
    { wch: 18 }
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Pembelian Bahan');
  const dateStr = today().replace(/-/g, '');
  const sanitizedPeriod = periodLabel.replace(/[^a-zA-Z0-9]/g, '_');
  XLSX.writeFile(wb, `Laporan_Pembelian_Bahan_${sanitizedPeriod}_${dateStr}.xlsx`);
}

/**
 * EXPORT LAPORAN BATCH PRODUKSI KE PDF DENGAN FILTER PERIODE
 */
export function exportProductionPDF(
  productions: ProductionBatch[],
  periodLabel: string,
  companyProfile?: CompanyProfile
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  let y = margin;

  // 1. KOP HEADER
  doc.setFillColor(8, 116, 67);
  doc.rect(margin, y, contentWidth, 2.5, 'F');
  y += 5;

  let logoData = companyProfile?.logoUrl;
  if (!logoData || !logoData.startsWith('data:image')) {
    logoData = getAsasoraLogoDataUrl(companyProfile?.name);
  }

  let textX = margin;
  if (logoData) {
    try {
      const format = logoData.includes('png') ? 'PNG' : 'JPEG';
      doc.addImage(logoData, format, margin, y, 16, 16);
      textX = margin + 19;
    } catch {
      textX = margin;
    }
  }

  // Identitas Perusahaan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(8, 116, 67);
  doc.text(companyProfile?.name || 'Usaha Saya', textX, y + 4);

  // Metadata Dokumen (Kanan)
  const dateStr = today().replace(/-/g, '');
  const docCode = `PRD/BATCH-${dateStr}/RPT`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`No. Dokumen: ${docCode}`, pageWidth - margin, y + 2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Tanggal Cetak: ${fmtDate(today())}`, pageWidth - margin, y + 6.5, { align: 'right' });
  doc.text(`Status: LOG PRODUKSI HALAL TERVERIFIKASI`, pageWidth - margin, y + 11, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Divisi Produksi Makanan Sehat, Penjaminan Mutu & Ketertelusuran Halal', textX, y + 9);

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    companyProfile?.address || '-',
    textX,
    y + 13.5
  );

  y += 20;

  // Garis Pembatas
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // 2. JUDUL DOKUMEN & PERIODE
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('LAPORAN CATATAN BATCH & LOG PRODUKSI', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Periode: ${periodLabel}`, margin, y + 4.5);

  y += 9;

  // 3. RINGKASAN METRIK PRODUKSI
  const totalPorsi = productions.reduce((acc, curr) => acc + (Number(curr.qty) || 0), 0);
  const totalBatch = productions.length;
  const uniqueProducts = new Set(productions.map((p) => p.productName)).size;

  doc.setFillColor(245, 248, 246);
  doc.roundedRect(margin, y, contentWidth, 14, 2, 2, 'F');
  doc.setDrawColor(203, 238, 220);
  doc.roundedRect(margin, y, contentWidth, 14, 2, 2, 'S');

  const third = contentWidth / 3;
  // Box 1: Total Porsi
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('TOTAL VOLUME HASIL PRODUKSI', margin + 4, y + 4.5);
  doc.setFontSize(10.5);
  doc.setTextColor(8, 116, 67);
  doc.text(`${totalPorsi.toLocaleString('id-ID')} Porsi / Pack`, margin + 4, y + 10.5);

  // Box 2: Total Batch
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('JUMLAH BATCH PRODUKSI', margin + third + 4, y + 4.5);
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`${totalBatch} Batch Terbit`, margin + third + 4, y + 10.5);

  // Box 3: Ragam Menu
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('VARIAN MENU DIPRODUKSI', margin + third * 2 + 4, y + 4.5);
  doc.setFontSize(10.5);
  doc.setTextColor(244, 123, 32);
  doc.text(`${uniqueProducts} Ragam Produk`, margin + third * 2 + 4, y + 10.5);

  y += 18;

  // 4. TABEL PRODUKSI
  const tableRows = productions.map((p, idx) => [
    idx + 1,
    fmtDate(p.date),
    p.productName,
    p.batch,
    `${p.qty} porsi`,
    fmtDate(p.ed),
    p.buyer || '-',
    p.notes || '-'
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['No', 'Tanggal', 'Nama Produk', 'Kode Batch', 'Hasil (Qty)', 'Kedaluwarsa (ED)', 'Tujuan / Pembeli', 'Catatan']],
    body: tableRows,
    theme: 'plain',
    headStyles: {
      fillColor: [8, 116, 67],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      cellPadding: 2.8
    },
    alternateRowStyles: {
      fillColor: [250, 252, 251]
    },
    styles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
      cellPadding: 2.6,
      lineColor: [241, 245, 249],
      lineWidth: 0.2
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 20 },
      2: { cellWidth: 38, fontStyle: 'bold' },
      3: { cellWidth: 28, fontStyle: 'bold', textColor: [8, 116, 67] },
      4: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
      5: { cellWidth: 22, textColor: [225, 29, 72] },
      6: { cellWidth: 26 },
      7: { cellWidth: 20, fontSize: 7 }
    },
    foot: [
      [
        '',
        'TOTAL HASIL PRODUKSI',
        '',
        '',
        `${totalPorsi.toLocaleString('id-ID')} porsi`,
        '',
        '',
        ''
      ]
    ],
    footStyles: {
      fillColor: [233, 248, 240],
      textColor: [8, 116, 67],
      fontStyle: 'bold',
      fontSize: 8,
      cellPadding: 3
    }
  });

  // @ts-expect-error autoTable finalY
  let finalY = doc.lastAutoTable.finalY + 8;

  if (finalY > pageHeight - 38) {
    doc.addPage();
    finalY = margin + 10;
  }

  // 5. SIGNATURE BLOCK
  const colW = contentWidth / 3;
  const sigY = finalY;

  // Kepala Produksi
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Dibuat Oleh,', margin + colW * 0.5, sigY, { align: 'center' });
  doc.text('Kepala Produksi / Kitchen Lead', margin + colW * 0.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('( Bagian Produksi )', margin + colW * 0.5, sigY + 22, { align: 'center' });

  // Penyelia Halal
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Diverifikasi Oleh,', margin + colW * 1.5, sigY, { align: 'center' });
  doc.text('Penyelia Halal Bersertifikat', margin + colW * 1.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(8, 116, 67);
  doc.text(`( ${companyProfile?.halalSupervisor || 'Ahmad Fauzi, S.TP'} )`, margin + colW * 1.5, sigY + 22, { align: 'center' });

  // Pimpinan Perusahaan
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Mengetahui & Menyetujui,', margin + colW * 2.5, sigY, { align: 'center' });
  doc.text('Pimpinan Perusahaan', margin + colW * 2.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('( Direktur Utama )', margin + colW * 2.5, sigY + 22, { align: 'center' });

  const sanitizedPeriod = periodLabel.replace(/[^a-zA-Z0-9]/g, '_');
  doc.save(`Laporan_Produksi_Batch_${sanitizedPeriod}_${dateStr}.pdf`);
}

/**
 * EXPORT LAPORAN BATCH PRODUKSI KE EXCEL (.XLSX)
 */
export function exportProductionExcel(
  productions: ProductionBatch[],
  periodLabel: string,
  companyProfile?: CompanyProfile
): void {
  const wb = XLSX.utils.book_new();

  const totalPorsi = productions.reduce((acc, curr) => acc + (Number(curr.qty) || 0), 0);

  const aoa: (string | number)[][] = [
    [companyProfile?.name || 'Usaha Saya'],
    ['LAPORAN CATATAN BATCH PRODUKSI'],
    [`Periode: ${periodLabel}`],
    [`Tanggal Cetak: ${fmtDate(today())}`],
    [],
    ['No', 'Tanggal', 'Nama Produk', 'Kode Produk', 'Kode Batch', 'Hasil Qty (Porsi)', 'Kedaluwarsa (ED)', 'Tujuan / Pembeli', 'Catatan']
  ];

  productions.forEach((p, idx) => {
    aoa.push([
      idx + 1,
      p.date,
      p.productName,
      p.productCode || '',
      p.batch,
      p.qty,
      p.ed,
      p.buyer || '-',
      p.notes || '-'
    ]);
  });

  aoa.push([]);
  aoa.push(['', 'TOTAL PORSI', '', '', '', totalPorsi, '', '', '']);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 28 },
    { wch: 14 },
    { wch: 22 },
    { wch: 16 },
    { wch: 16 },
    { wch: 24 },
    { wch: 28 }
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Log Produksi');
  const dateStr = today().replace(/-/g, '');
  const sanitizedPeriod = periodLabel.replace(/[^a-zA-Z0-9]/g, '_');
  XLSX.writeFile(wb, `Laporan_Produksi_Batch_${sanitizedPeriod}_${dateStr}.xlsx`);
}

/**
 * EXPORT LAPORAN PENJUALAN KE PDF DENGAN FILTER PERIODE
 */
export function exportSalesPDF(
  sales: Sale[],
  periodLabel: string,
  companyProfile?: CompanyProfile
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  let y = margin;

  // 1. KOP HEADER
  doc.setFillColor(8, 116, 67);
  doc.rect(margin, y, contentWidth, 2.5, 'F');
  y += 5;

  let logoData = companyProfile?.logoUrl;
  if (!logoData || !logoData.startsWith('data:image')) {
    logoData = getAsasoraLogoDataUrl(companyProfile?.name);
  }

  let textX = margin;
  if (logoData) {
    try {
      const format = logoData.includes('png') ? 'PNG' : 'JPEG';
      doc.addImage(logoData, format, margin, y, 16, 16);
      textX = margin + 19;
    } catch {
      textX = margin;
    }
  }

  // Identitas Perusahaan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(8, 116, 67);
  doc.text(companyProfile?.name || 'Usaha Saya', textX, y + 4);

  // Metadata Dokumen (Kanan)
  const dateStr = today().replace(/-/g, '');
  const docCode = `SLS/PJ-${dateStr}/RPT`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`No. Dokumen: ${docCode}`, pageWidth - margin, y + 2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Tanggal Cetak: ${fmtDate(today())}`, pageWidth - margin, y + 6.5, { align: 'right' });
  doc.text(`Status: LOG PENJUALAN RESMI`, pageWidth - margin, y + 11, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Divisi Penjualan, Pemasaran & Pendapatan Operasional', textX, y + 9);

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    companyProfile?.address || '-',
    textX,
    y + 13.5
  );

  y += 20;

  // Garis Pembatas
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // 2. JUDUL DOKUMEN & PERIODE
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('LAPORAN REKAPITULASI PENJUALAN', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Periode: ${periodLabel}`, margin, y + 4.5);

  y += 9;

  // 3. RINGKASAN METRIK PENJUALAN
  const totalOmzet = sales.reduce((acc, curr) => acc + (Number(curr.total) || 0), 0);
  const totalQtyTerjual = sales.reduce((acc, curr) => acc + (Number(curr.qty) || 0), 0);
  const totalTransaksi = sales.length;

  doc.setFillColor(245, 248, 246);
  doc.roundedRect(margin, y, contentWidth, 14, 2, 2, 'F');
  doc.setDrawColor(203, 238, 220);
  doc.roundedRect(margin, y, contentWidth, 14, 2, 2, 'S');

  const third = contentWidth / 3;
  // Box 1: Total Omzet
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('TOTAL OMZET PENJUALAN', margin + 4, y + 4.5);
  doc.setFontSize(10.5);
  doc.setTextColor(8, 116, 67);
  doc.text(`Rp ${totalOmzet.toLocaleString('id-ID')}`, margin + 4, y + 10.5);

  // Box 2: Total Transaksi
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('TOTAL TRANSAKSI', margin + third + 4, y + 4.5);
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`${totalTransaksi} Transaksi`, margin + third + 4, y + 10.5);

  // Box 3: Total Porsi Terjual
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('VOLUME TERJUAL', margin + third * 2 + 4, y + 4.5);
  doc.setFontSize(10.5);
  doc.setTextColor(244, 123, 32);
  doc.text(`${totalQtyTerjual.toLocaleString('id-ID')} Porsi / Pack`, margin + third * 2 + 4, y + 10.5);

  y += 18;

  // 4. TABEL PENJUALAN
  const tableRows = sales.map((s, idx) => [
    idx + 1,
    fmtDate(s.date),
    s.productName,
    `${s.qty} porsi`,
    `Rp ${Number(s.price).toLocaleString('id-ID')}`,
    `Rp ${Number(s.total).toLocaleString('id-ID')}`,
    s.buyer || 'Pelanggan Umum'
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['No', 'Tanggal', 'Nama Produk', 'Jumlah (Qty)', 'Harga Satuan (Rp)', 'Total Omzet (Rp)', 'Pembeli / Pelanggan']],
    body: tableRows,
    theme: 'plain',
    headStyles: {
      fillColor: [8, 116, 67],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      cellPadding: 2.8
    },
    alternateRowStyles: {
      fillColor: [250, 252, 251]
    },
    styles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
      cellPadding: 2.6,
      lineColor: [241, 245, 249],
      lineWidth: 0.2
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 22 },
      2: { cellWidth: 44, fontStyle: 'bold' },
      3: { cellWidth: 22, halign: 'center' },
      4: { cellWidth: 28, halign: 'right' },
      5: { cellWidth: 30, halign: 'right', fontStyle: 'bold', textColor: [8, 116, 67] },
      6: { cellWidth: 28 }
    },
    foot: [
      [
        '',
        'TOTAL PENDAPATAN',
        '',
        `${totalQtyTerjual} porsi`,
        '',
        `Rp ${totalOmzet.toLocaleString('id-ID')}`,
        ''
      ]
    ],
    footStyles: {
      fillColor: [233, 248, 240],
      textColor: [8, 116, 67],
      fontStyle: 'bold',
      fontSize: 8,
      cellPadding: 3
    }
  });

  // @ts-expect-error autoTable finalY
  let finalY = doc.lastAutoTable.finalY + 8;

  if (finalY > pageHeight - 38) {
    doc.addPage();
    finalY = margin + 10;
  }

  // 5. SIGNATURE BLOCK
  const colW = contentWidth / 3;
  const sigY = finalY;

  // Staf Penjualan
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Dibuat Oleh,', margin + colW * 0.5, sigY, { align: 'center' });
  doc.text('Staff Penjualan & Kasir', margin + colW * 0.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('( Bagian Kasir / Sales )', margin + colW * 0.5, sigY + 22, { align: 'center' });

  // Penyelia Halal
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Diverifikasi Oleh,', margin + colW * 1.5, sigY, { align: 'center' });
  doc.text('Penyelia Halal Bersertifikat', margin + colW * 1.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(8, 116, 67);
  doc.text(`( ${companyProfile?.halalSupervisor || 'Ahmad Fauzi, S.TP'} )`, margin + colW * 1.5, sigY + 22, { align: 'center' });

  // Pimpinan Perusahaan
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Mengetahui & Menyetujui,', margin + colW * 2.5, sigY, { align: 'center' });
  doc.text('Pimpinan Perusahaan', margin + colW * 2.5, sigY + 4, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('( Direktur Utama )', margin + colW * 2.5, sigY + 22, { align: 'center' });

  const sanitizedPeriod = periodLabel.replace(/[^a-zA-Z0-9]/g, '_');
  doc.save(`Laporan_Penjualan_${sanitizedPeriod}_${dateStr}.pdf`);
}

/**
 * EXPORT LAPORAN PENJUALAN KE EXCEL (.XLSX)
 */
export function exportSalesExcel(
  sales: Sale[],
  periodLabel: string,
  companyProfile?: CompanyProfile
): void {
  const wb = XLSX.utils.book_new();

  const totalOmzet = sales.reduce((acc, curr) => acc + (Number(curr.total) || 0), 0);
  const totalQty = sales.reduce((acc, curr) => acc + (Number(curr.qty) || 0), 0);

  const aoa: (string | number)[][] = [
    [companyProfile?.name || 'Usaha Saya'],
    ['LAPORAN REKAPITULASI PENJUALAN'],
    [`Periode: ${periodLabel}`],
    [`Tanggal Cetak: ${fmtDate(today())}`],
    [],
    ['No', 'Tanggal', 'Nama Produk', 'Jumlah (Qty)', 'Harga Satuan (Rp)', 'Total Omzet (Rp)', 'Pembeli / Pelanggan']
  ];

  sales.forEach((s, idx) => {
    aoa.push([
      idx + 1,
      s.date,
      s.productName,
      s.qty,
      s.price,
      s.total,
      s.buyer || 'Pelanggan Umum'
    ]);
  });

  aoa.push([]);
  aoa.push(['', 'TOTAL', '', totalQty, '', totalOmzet, '']);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 28 },
    { wch: 14 },
    { wch: 18 },
    { wch: 18 },
    { wch: 26 }
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Data Penjualan');
  const dateStr = today().replace(/-/g, '');
  const sanitizedPeriod = periodLabel.replace(/[^a-zA-Z0-9]/g, '_');
  XLSX.writeFile(wb, `Laporan_Penjualan_${sanitizedPeriod}_${dateStr}.xlsx`);
}

/**
 * EXPORT INVOICE PENJUALAN KE PDF
 * Komposisi dan desain modern yang bersih, elegan, dan presisi
 * mengacu persis pada spesifikasi template Asasora Food (contoh_invoice_asasora_food_a2482af7.pdf):
 * - Logo Asasora Bio Healthora di kiri atas
 * - Garis pemisah horizontal tipis
 * - Blok Pelanggan di kiri & Tanggal / Jatuh Tempo di kanan
 * - Judul tengah: Invoice # [Nomor]
 * - Garis pemisah tabel
 * - Header tabel: Nama | Jumlah | Harga Satuan | Sub total
 * - Rincian produk / layanan pesanan
 * - Garis pemisah bawah tabel
 * - Sub total & Total di sisi kanan
 * - Garis pembatas footer di bagian bawah dengan 3 kolom:
 *   [Nama Perusahaan] | [Alamat] & Telepon | [Nama Bank], [No. Rekening], SWIFT/BIC
 */
export function exportInvoicePDF(
  sale: Sale,
  companyProfile?: CompanyProfile,
  customBank?: { bankName?: string; accountNo?: string; accountName?: string; swiftBic?: string }
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 20; // 20mm margin kiri & kanan

  const resolvedCompanyName = companyProfile?.name?.trim() || 'Usaha Saya';

  // 1. Logo Perusahaan di kiri atas
  let logoData = companyProfile?.logoUrl;
  if (!logoData || !logoData.startsWith('data:image')) {
    logoData = getAsasoraInvoiceLogoDataUrl(resolvedCompanyName);
  }

  if (logoData) {
    try {
      const format = logoData.includes('png') ? 'PNG' : 'JPEG';
      doc.addImage(logoData, format, margin, 18, 28, 26);
    } catch {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(30, 61, 35);
      doc.text(resolvedCompanyName, margin, 26);
    }
  }

  // 2. Garis pembatas tipis di bawah logo
  let y = 47;
  doc.setDrawColor(218, 224, 230);
  doc.setLineWidth(0.35);
  doc.line(margin, y, pageWidth - margin, y);

  // 3. Blok Info Pelanggan (Kiri) & Info Tanggal (Kanan)
  y = 56;

  // Sisi Kiri: Pelanggan
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text('Pelanggan:', margin, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  const buyerName = sale.buyer || '[Nama perusahaan pelanggan]';
  doc.text(buyerName, margin, y + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const custAddr = sale.customerAddress || '[Alamat perusahaan pelanggan]';
  const splitCustAddr = doc.splitTextToSize(custAddr, 80);
  doc.text(splitCustAddr, margin, y + 10.5);

  // Sisi Kanan: Tanggal & Jatuh tempo (rata kanan)
  const tglStr = fmtDate(sale.date);
  let dueStr = sale.dueDate ? fmtDate(sale.dueDate) : '';
  if (!dueStr) {
    try {
      const d = new Date(sale.date);
      d.setDate(d.getDate() + 14);
      dueStr = fmtDate(d.toISOString().slice(0, 10));
    } catch {
      dueStr = tglStr;
    }
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Tanggal: ${tglStr}`, pageWidth - margin, y + 2.5, { align: 'right' });
  doc.text(`Jatuh tempo: ${dueStr}`, pageWidth - margin, y + 8, { align: 'right' });

  // 4. Judul Tengah: Invoice # [Nomor]
  y = 79;
  const invNo = sale.invoiceNo || (sale.id ? String(sale.id) : '71');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(invNo.length > 18 ? 13.5 : invNo.length > 10 ? 14.5 : 16.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Invoice # ${invNo}`, pageWidth / 2, y, { align: 'center' });

  // 5. Garis pemisah di atas tabel
  y = 93;
  doc.setDrawColor(218, 224, 230);
  doc.setLineWidth(0.35);
  doc.line(margin, y, pageWidth - margin, y);

  // Header Tabel Kolom
  y = 99;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Nama', margin, y);
  doc.text('Jumlah', margin + 95, y, { align: 'right' });
  doc.text('Harga Satuan', margin + 138, y, { align: 'right' });
  doc.text('Sub total', pageWidth - margin, y, { align: 'right' });

  // Daftar Item Produk / Layanan
  const items = (sale.items && sale.items.length > 0)
    ? sale.items
    : [{
        id: 1,
        name: sale.productName || 'Produk saya',
        qty: sale.qty || 1,
        price: sale.price || 0,
        subtotal: sale.total || ((sale.qty || 1) * (sale.price || 0))
      }];

  y += 2;
  items.forEach((item) => {
    y += 8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);

    const splitItemName = doc.splitTextToSize(item.name, 68);
    doc.text(splitItemName, margin, y);
    doc.text(String(item.qty), margin + 95, y, { align: 'right' });
    doc.text(Number(item.price || 0).toLocaleString('id-ID'), margin + 138, y, { align: 'right' });
    doc.text(Number(item.subtotal || 0).toLocaleString('id-ID'), pageWidth - margin, y, { align: 'right' });

    if (splitItemName.length > 1) {
      y += (splitItemName.length - 1) * 4.5;
    }
  });

  // 6. Garis pemisah di bawah tabel
  y += 12;
  doc.setDrawColor(218, 224, 230);
  doc.setLineWidth(0.35);
  doc.line(margin, y, pageWidth - margin, y);

  // 7. Sub total & Total di sisi kanan
  const totalAmount = items.reduce((sum, it) => sum + (Number(it.subtotal) || 0), 0) || Number(sale.total) || 0;
  y += 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(`Sub total: Rp ${totalAmount.toLocaleString('id-ID')}`, pageWidth - margin, y, { align: 'right' });

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Total: Rp ${totalAmount.toLocaleString('id-ID')}`, pageWidth - margin, y, { align: 'right' });

  // 8. Footer di bagian bawah halaman
  const footerY = Math.max(y + 20, 248);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.line(margin, footerY, pageWidth - margin, footerY);

  const footContentY = footerY + 5.5;

  // Zona Kiri & Tengah: Perusahaan & Alamat (x = 20 s/d 116)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(8, 116, 67); // Corporate Forest Green
  doc.text(resolvedCompanyName, margin, footContentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  const compAddr = companyProfile?.address || '-';
  const splitCompAddr = doc.splitTextToSize(compAddr, 94);
  doc.text(splitCompAddr, margin, footContentY + 4.5);

  const phoneY = footContentY + 4.5 + splitCompAddr.length * 3.8;
  const compPhone = companyProfile?.phone || '-';
  doc.text(`Telepon / WA: ${compPhone}`, margin, phoneY);

  // PEMISAH TEGAS (Garis vertikal tegas antara alamat dan nomor rekening)
  const dividerX = 120;
  doc.setDrawColor(180, 195, 205);
  doc.setLineWidth(0.75); // Garis pemisah tegas dan jelas
  doc.line(dividerX, footerY + 2.5, dividerX, footerY + 28);

  // Zona Kanan: Rincian Rekening Bank & Tujuan Transfer (x = 125 s/d 190)
  const bankX = 125;
  const bankName = customBank?.bankName || sale.bankInfo?.bankName || companyProfile?.bankName || '-';
  const bankAcc = customBank?.accountNo || sale.bankInfo?.accountNo || companyProfile?.bankAccountNo || '-';
  const bankAccName = customBank?.accountName || sale.bankInfo?.accountName || companyProfile?.bankAccountName || resolvedCompanyName;
  const swift = customBank?.swiftBic || sale.bankInfo?.swiftBic || companyProfile?.bankSwift || '-';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(8, 116, 67);
  doc.text('TUJUAN TRANSFER / PEMBAYARAN:', bankX, footContentY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(bankName, bankX, footContentY + 4.5);

  doc.setFont('courier', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(bankAcc, bankX, footContentY + 9);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(`a.n. ${bankAccName}`, bankX, footContentY + 13.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`SWIFT/BIC: ${swift}`, bankX, footContentY + 17.5);

  // 9. Simpan & Unduh Langsung PDF
  const cleanInvNo = String(invNo).replace(/[^a-zA-Z0-9_-]/g, '_');
  const cleanBuyer = String(sale.buyer || 'Pelanggan').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Invoice_${cleanInvNo}_${cleanBuyer}.pdf`);
}

