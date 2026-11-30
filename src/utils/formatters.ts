import * as XLSX from 'xlsx';

export function rupiah(n: number | string | undefined | null): string {
  const num = Number(n) || 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(num);
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function fmtDate(d: string | undefined | null): string {
  if (!d) return '-';
  const trimmed = String(d).trim();
  if (!trimmed) return '-';
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parts = trimmed.split('-');
    if (parts.length === 3 && parts[0].length === 4) {
      return `${parts[2].slice(0, 2)}/${parts[1]}/${parts[0]}`;
    }
    const parsed = new Date(trimmed);
    if (isNaN(parsed.getTime())) {
      return trimmed;
    }
    return parsed.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  } catch {
    return trimmed;
  }
}

export const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

/**
 * Format YYYY-MM-DD into "DD MMMM YYYY" (e.g. 1 September 2026)
 */
export function formatIndonesianDate(d: string | undefined | null): string {
  if (!d) return '-';
  try {
    const parts = d.split('-');
    if (parts.length === 3) {
      const day = parseInt(parts[2], 10);
      const monthIdx = parseInt(parts[1], 10) - 1;
      const year = parts[0];
      const monthName = INDONESIAN_MONTHS[monthIdx] || parts[1];
      return `${day} ${monthName} ${year}`;
    }
  } catch {
    // fallback
  }
  return d;
}

/**
 * Build clean Indonesian period label (e.g. "1 - 30 September 2026")
 */
export function formatPeriodRangeLabel(startDate: string, endDate: string): string {
  if (!startDate && !endDate) return 'Semua Periode';
  if (startDate && !endDate) return `Mulai ${formatIndonesianDate(startDate)}`;
  if (!startDate && endDate) return `Sampai ${formatIndonesianDate(endDate)}`;
  if (startDate === endDate) return formatIndonesianDate(startDate);

  try {
    const p1 = startDate.split('-');
    const p2 = endDate.split('-');
    if (p1.length === 3 && p2.length === 3) {
      const d1 = parseInt(p1[2], 10);
      const m1 = parseInt(p1[1], 10) - 1;
      const y1 = p1[0];

      const d2 = parseInt(p2[2], 10);
      const m2 = parseInt(p2[1], 10) - 1;
      const y2 = p2[0];

      // Same month & year: "1 - 30 September 2026"
      if (m1 === m2 && y1 === y2) {
        return `${d1} - ${d2} ${INDONESIAN_MONTHS[m2]} ${y2}`;
      }
      // Same year: "15 Agustus - 15 September 2026"
      if (y1 === y2) {
        return `${d1} ${INDONESIAN_MONTHS[m1]} - ${d2} ${INDONESIAN_MONTHS[m2]} ${y2}`;
      }
      // Different year: "15 Desember 2025 - 15 Januari 2026"
      return `${formatIndonesianDate(startDate)} s/d ${formatIndonesianDate(endDate)}`;
    }
  } catch {
    // fallback
  }
  return `${fmtDate(startDate)} - ${fmtDate(endDate)}`;
}

export function generateBatchCode(productCode: string, dateStr: string): string {
  const cleanCode = (productCode || 'PRD').trim();
  const d = dateStr || today();
  // Format DDMMYY: 2025-05-10 -> 100525
  const parts = d.split('-');
  let dd = '01', mm = '01', yy = '25';
  if (parts.length === 3) {
    dd = parts[2].padStart(2, '0');
    mm = parts[1].padStart(2, '0');
    yy = parts[0].slice(-2);
  }
  return `${cleanCode}-${dd}${mm}${yy}`;
}

export function calculateED(dateStr: string, shelfDays: number): string {
  const d = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
  d.setDate(d.getDate() + (Number(shelfDays) || 1));
  return d.toISOString().slice(0, 10);
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  const csvContent = [
    headers.map(h => `"${String(h).replace(/"/g, '""')}"`).join(','),
    ...rows.map(row => row.map(col => `"${String(col ?? '').replace(/"/g, '""')}"`).join(','))
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadExcel(filename: string, headers: string[], rows: (string | number)[][], sheetName = 'Sheet1'): void {
  try {
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, `${filename}.xlsx`);
  } catch (err) {
    console.error('Failed to export Excel, falling back to CSV', err);
    downloadCSV(filename, headers, rows);
  }
}

export const ROMAN_MONTHS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/**
 * Generate standard invoice number format:
 * nomor/kode produk/ABH/bulan romawi/tahun
 * Contoh: 024/ABH88/ABH/X/2026
 */
export function generateInvoiceNumber(
  sequenceNum: number,
  productCode?: string,
  dateStr?: string
): string {
  const seqStr = String(sequenceNum || 1).padStart(3, '0');
  const cleanCode = (productCode || 'ABH88').trim().replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'ABH88';

  const d = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
  const monthIdx = isNaN(d.getMonth()) ? (new Date().getMonth() + 1) : (d.getMonth() + 1);
  const romanMonth = ROMAN_MONTHS[monthIdx] || 'X';
  const year = isNaN(d.getFullYear()) ? new Date().getFullYear() : d.getFullYear();

  return `${seqStr}/${cleanCode}/ABH/${romanMonth}/${year}`;
}
