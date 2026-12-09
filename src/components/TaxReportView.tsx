import React, { useState, useMemo } from 'react';
import { Sale, CompanyProfile, NavPage } from '../types';
import { rupiah, fmtDate, today, downloadExcel } from '../utils/formatters';
import {
  ReceiptText,
  Printer,
  Download,
  FileSpreadsheet,
  FileCode,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Building2,
  User,
  Calendar,
  Sparkles,
  ShieldCheck,
  QrCode,
  Copy,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  Scale,
  DollarSign
} from 'lucide-react';

interface TaxReportViewProps {
  sales: Sale[];
  companyProfile: CompanyProfile;
  onNavigate: (page: NavPage) => void;
  onUpdateProfile?: (profile: CompanyProfile) => void;
}

export interface MonthlyTaxRecord {
  monthIndex: number; // 0 to 11
  monthName: string;
  year: number;
  periodLabel: string;
  salesCount: number;
  grossSales: number;
  accumulatedYTD: number;
  taxableTurnover: number;
  taxDue: number;
  note: string;
}

const MONTH_NAMES = [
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

export const TaxReportView: React.FC<TaxReportViewProps> = ({
  sales,
  companyProfile,
  onNavigate,
  onUpdateProfile
}) => {
  // Configurable Parameters
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>('all'); // 'all' or 0..11
  const [taxpayerType, setTaxpayerType] = useState<'Badan' | 'Orang Pribadi'>(
    companyProfile.taxpayerType || 'Badan'
  );
  const resolvedOrgName = companyProfile.name?.trim() || 'Usaha Saya';
  const orgInitials = (() => {
    const clean = resolvedOrgName.replace(/^(PT\.?|CV\.?|UD\.?|KOPERASI|TOKO)\s+/i, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'MS';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  })();

  const [msmeName, setMsmeName] = useState<string>(resolvedOrgName);
  const [msmeNpwp, setMsmeNpwp] = useState<string>(
    companyProfile.npwp || '-'
  );
  const [msmeAddress, setMsmeAddress] = useState<string>(
    companyProfile.address || '-'
  );
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  // Simulation mode for user testing
  const [useSimulatedData, setUseSimulatedData] = useState<boolean>(false);

  // Available years from sales data
  const availableYears = useMemo(() => {
    const years = new Set<number>();
    years.add(2026);
    years.add(2025);
    sales.forEach((s) => {
      if (s.date) {
        const y = parseInt(s.date.split('-')[0], 10);
        if (!isNaN(y)) years.add(y);
      }
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [sales]);

  // Simulated benchmark sales distribution across 12 months for testing
  const simulatedMonthlySales = useMemo(() => {
    // Generates a realistic trajectory exceeding Rp500M in H2 to demonstrate the PP 20/2026 threshold rule
    return [
      48500000,  // Jan
      52000000,  // Feb
      58000000,  // Mar
      61500000,  // Apr
      65000000,  // Mei
      72000000,  // Jun (Total YTD ~ 357M)
      76500000,  // Jul (Total YTD ~ 433.5M)
      85000000,  // Agu (Total YTD ~ 518.5M -> Crosses 500M here!)
      92000000,  // Sep
      88000000,  // Okt
      95000000,  // Nov
      104000000  // Des
    ];
  }, []);

  // Compute 12-month records based on real sales or simulation
  const fullYearRecords: MonthlyTaxRecord[] = useMemo(() => {
    // 1. Group real sales by month index (0 to 11) for the selected year
    const monthlyGross: number[] = new Array(12).fill(0);
    const monthlyCount: number[] = new Array(12).fill(0);

    sales.forEach((s) => {
      if (!s.date) return;
      const parts = s.date.split('-');
      if (parts.length >= 2) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1; // 0-indexed
        if (y === selectedYear && m >= 0 && m < 12) {
          monthlyGross[m] += Number(s.total_penjualan ?? s.total) || 0;
          monthlyCount[m] += 1;
        }
      }
    });

    // 2. Progressive calculation with PP 20/2026 rules (Tarif 0,5% Berlaku Selamanya)
    let runningYTD = 0;
    const records: MonthlyTaxRecord[] = [];
    const THRESHOLD = 500000000; // Rp 500.000.000 (Fasilitas Bebas Pajak Wajib Pajak Orang Pribadi)

    for (let m = 0; m < 12; m++) {
      const gross = useSimulatedData ? simulatedMonthlySales[m] : monthlyGross[m];
      const count = useSimulatedData ? 14 + m * 2 : monthlyCount[m];

      const prevYTD = runningYTD;
      runningYTD += gross;

      let taxable = 0;
      let tax = 0;
      let note = '';

      if (taxpayerType === 'Badan') {
        // Wajib Pajak Badan: Dikenakan 0.5% dari rupiah pertama tanpa batasan 500 juta
        taxable = gross;
        tax = Math.round(taxable * 0.005);
        note = gross > 0 ? 'Tarif 0.5% (Non-Fasilitas Batasan)' : 'Nihil Transaksi';
      } else {
        // Wajib Pajak Orang Pribadi: PP 20/2026 Tarif 0.5% Berlaku Selamanya & Fasilitas Bebas Pajak s.d. Rp 500 Jt
        if (runningYTD <= THRESHOLD) {
          taxable = 0;
          tax = 0;
          note = gross > 0 ? 'Fasilitas Omzet Bebas Pajak (≤ Rp 500 Jt)' : 'Nihil Transaksi';
        } else if (prevYTD < THRESHOLD && runningYTD > THRESHOLD) {
          // Bulan transisi melewati ambang batas Rp 500 Juta
          taxable = runningYTD - THRESHOLD;
          tax = Math.round(taxable * 0.005);
          const nonTaxablePortion = gross - taxable;
          note = `Melampaui Rp500 Jt (Bebas: ${rupiah(nonTaxablePortion)}, Kena Pajak 0.5%: ${rupiah(taxable)})`;
        } else {
          // Akumulasi YTD sebelumnya sudah >= 500 Juta: dikenakan 0.5% selamanya
          taxable = gross;
          tax = Math.round(taxable * 0.005);
          note = 'Dikenakan 0.5% (PP 20/2026: Berlaku Selamanya)';
        }
      }

      records.push({
        monthIndex: m,
        monthName: MONTH_NAMES[m],
        year: selectedYear,
        periodLabel: `${MONTH_NAMES[m]} ${selectedYear}`,
        salesCount: count,
        grossSales: gross,
        accumulatedYTD: runningYTD,
        taxableTurnover: taxable,
        taxDue: tax,
        note
      });
    }

    return records;
  }, [sales, selectedYear, useSimulatedData, taxpayerType, simulatedMonthlySales]);

  // Filtered view records (either all 12 months or single selected month)
  const displayRecords = useMemo(() => {
    if (selectedMonth === 'all') {
      return fullYearRecords;
    }
    return [fullYearRecords[selectedMonth]];
  }, [fullYearRecords, selectedMonth]);

  // Aggregated Totals
  const totals = useMemo(() => {
    const totalGross = displayRecords.reduce((acc, r) => acc + r.grossSales, 0);
    const totalTaxable = displayRecords.reduce((acc, r) => acc + r.taxableTurnover, 0);
    const totalTax = displayRecords.reduce((acc, r) => acc + r.taxDue, 0);
    const totalTransactions = displayRecords.reduce((acc, r) => acc + r.salesCount, 0);
    return {
      totalGross,
      totalTaxable,
      totalTax,
      totalTransactions
    };
  }, [displayRecords]);

  // Matching Raw Sales transactions for the selected period
  const matchingSalesTransactions = useMemo(() => {
    return sales.filter((s) => {
      if (!s.date) return false;
      const parts = s.date.split('-');
      if (parts.length < 2) return false;
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      if (y !== selectedYear) return false;
      if (selectedMonth !== 'all' && m !== selectedMonth) return false;
      return true;
    });
  }, [sales, selectedYear, selectedMonth]);

  // Period title for official document
  const documentPeriodTitle = useMemo(() => {
    if (selectedMonth === 'all') {
      return `Tahun Pajak ${selectedYear} (Januari - Desember)`;
    }
    return `Masa Pajak ${MONTH_NAMES[selectedMonth]} ${selectedYear}`;
  }, [selectedMonth, selectedYear]);

  // Verification authenticity hash
  const verificationCode = useMemo(() => {
    const raw = `${msmeNpwp}-${selectedYear}-${selectedMonth}-${taxpayerType}-${totals.totalTax}`;
    let hash = 0;
    for (let i = 0; i < raw.length; i++) {
      hash = (hash << 5) - hash + raw.charCodeAt(i);
      hash |= 0;
    }
    const hex = Math.abs(hash).toString(16).toUpperCase().padStart(8, '0');
    return `MSR-TAX-${selectedYear}-${hex}`;
  }, [msmeNpwp, selectedYear, selectedMonth, taxpayerType, totals.totalTax]);

  // Simulated DJP Billing Code (15 digits)
  const billingCode = useMemo(() => {
    const seed = Math.abs(parseInt(verificationCode.replace(/\D/g, '').slice(0, 8) || '20260913', 10));
    return `026${(seed * 13).toString().slice(0, 12).padEnd(12, '7')}`;
  }, [verificationCode]);

  // Print Handler
  const handlePrint = () => {
    window.print();
  };

  // Excel Export Handler
  const handleExportExcel = () => {
    const headers = [
      'No',
      'Bulan / Masa Pajak',
      'Peredaran Bruto (Omzet)',
      'Akumulasi Omzet YTD',
      'Omzet Kena Pajak',
      'PPh Final Terutang (0.5%)',
      'Keterangan Regulasi'
    ];

    const rows = displayRecords.map((r, i) => [
      i + 1,
      r.periodLabel,
      r.grossSales,
      r.accumulatedYTD,
      r.taxableTurnover,
      r.taxDue,
      r.note
    ]);

    // Add Totals row
    rows.push([
      '',
      'TOTAL KESELURUHAN',
      totals.totalGross,
      displayRecords[displayRecords.length - 1]?.accumulatedYTD || 0,
      totals.totalTaxable,
      totals.totalTax,
      `Wajib Pajak: ${taxpayerType}`
    ]);

    const filename = `Laporan_PPh_Final_PP20_2026_${taxpayerType.replace(/\s+/g, '_')}_${selectedYear}_${
      selectedMonth === 'all' ? 'Tahunan' : MONTH_NAMES[selectedMonth]
    }`;

    downloadExcel(filename, headers, rows, 'PPh_Final_PP20_2026');
  };

  // Standalone HTML/PDF Payload Download
  const handleDownloadHTMLDocument = () => {
    const htmlContent = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Laporan Perhitungan PPh Final PP 20/2026 - ${msmeName}</title>
  <style>
    @page { size: A4 portrait; margin: 18mm 15mm 18mm 15mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1e293b; line-height: 1.4; font-size: 11pt; margin: 0; padding: 24px; background: #fff; }
    .header-bar { border-bottom: 2.5px solid #087443; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-start; }
    .company-title { font-size: 14pt; font-weight: 900; color: #087443; margin: 0 0 2px 0; }
    .subtitle { font-size: 8.5pt; color: #475569; margin: 0; }
    .doc-title { text-align: center; margin: 16px 0 14px 0; }
    .doc-title h1 { font-size: 13pt; font-weight: 900; color: #0f172a; margin: 0; text-transform: uppercase; letter-spacing: 0.5px; }
    .doc-title p { font-size: 9.5pt; color: #087443; font-weight: 700; margin: 3px 0 0 0; }
    .meta-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; margin-bottom: 18px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 9pt; }
    .meta-item { display: flex; }
    .meta-label { width: 140px; color: #64748b; font-weight: 600; }
    .meta-val { color: #0f172a; font-weight: 700; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 9pt; }
    th { background: #087443; color: #ffffff; text-align: left; padding: 7px 8px; font-weight: 700; border: 1px solid #087443; font-size: 8.5pt; }
    th.text-right, td.text-right { text-align: right; }
    th.text-center, td.text-center { text-align: center; }
    td { padding: 6px 8px; border: 1px solid #cbd5e1; color: #1e293b; }
    tr:nth-child(even) td { background: #f8fafc; }
    .total-row td { font-weight: 900; background: #e9f8f0 !important; color: #087443; border-top: 2px solid #087443; border-bottom: 2px solid #087443; }
    .footer-note { font-size: 8pt; color: #64748b; border-left: 3px solid #087443; padding-left: 8px; margin-top: 14px; line-height: 1.4; }
    .sig-grid { margin-top: 32px; display: flex; justify-content: space-between; page-break-inside: avoid; }
    .sig-box { width: 45%; text-align: center; font-size: 8.5pt; }
    .sig-space { height: 60px; display: flex; align-items: center; justify-content: center; color: #94a3b8; font-style: italic; }
    .badge { display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 7.5pt; font-weight: 800; background: #e2e8f0; color: #334155; }
    .badge-green { background: #dcfce7; color: #15803d; }
  </style>
</head>
<body>
  <div class="header-bar">
    <div>
      <div class="company-title">${msmeName || resolvedOrgName}</div>
      <p class="subtitle">Generated via Minsora App - Halal &amp; MSME Ecosystem | Sistem Manajemen Usaha &amp; Kepatuhan Pajak</p>
    </div>
    <div style="text-align: right; font-size: 8pt; color: #64748b;">
      <div>Dokumen Resmi Sistem Pajak Minsora</div>
      <div style="font-family: monospace; font-weight: bold; color: #087443;">Kode: ${verificationCode}</div>
    </div>
  </div>

  <div class="doc-title">
    <h1>LAPORAN PERHITUNGAN PAJAK UMKM (PPh FINAL PP 20/2026)</h1>
    <p>Dasar Pengenaan Pajak Peredaran Bruto Sesuai PP No. 20 Tahun 2026: Tarif PPh 0,5% bagi UMKM Orang Pribadi Berlaku Selamanya</p>
  </div>

  <div class="meta-box">
    <div class="meta-item"><span class="meta-label">Nama Wajib Pajak:</span><span class="meta-val">${msmeName}</span></div>
    <div class="meta-item"><span class="meta-label">Periode Pajak:</span><span class="meta-val">${documentPeriodTitle}</span></div>
    <div class="meta-item"><span class="meta-label">NPWP:</span><span class="meta-val font-mono">${msmeNpwp}</span></div>
    <div class="meta-item"><span class="meta-label">Tanggal Cetak:</span><span class="meta-val">${fmtDate(today())}</span></div>
    <div class="meta-item"><span class="meta-label">Jenis Wajib Pajak:</span><span class="meta-val">${taxpayerType === 'Badan' ? 'Wajib Pajak Badan (Tarif 0.5% dari Rp 1)' : 'Wajib Pajak Orang Pribadi (0.5% Berlaku Selamanya & Bebas s.d Rp 500 Juta)'}</span></div>
    <div class="meta-item"><span class="meta-label">Alamat Usaha:</span><span class="meta-val">${msmeAddress}</span></div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="text-center" style="width: 35px;">No</th>
        <th>Bulan / Periode</th>
        <th class="text-right">Peredaran Bruto (Omzet)</th>
        <th class="text-right">Akumulasi Omzet YTD</th>
        <th class="text-right">Omzet Kena Pajak</th>
        <th class="text-right">PPh Final Terutang (0.5%)</th>
      </tr>
    </thead>
    <tbody>
      ${displayRecords
        .map(
          (r, i) => `
        <tr>
          <td class="text-center">${i + 1}</td>
          <td><strong>${r.periodLabel}</strong></td>
          <td class="text-right">${rupiah(r.grossSales)}</td>
          <td class="text-right">${rupiah(r.accumulatedYTD)}</td>
          <td class="text-right font-bold">${rupiah(r.taxableTurnover)}</td>
          <td class="text-right font-bold" style="color: #087443;">${rupiah(r.taxDue)}</td>
        </tr>
      `
        )
        .join('')}
      <tr class="total-row">
        <td colspan="2" class="text-center">TOTAL KESELURUHAN</td>
        <td class="text-right">${rupiah(totals.totalGross)}</td>
        <td class="text-right">${rupiah(displayRecords[displayRecords.length - 1]?.accumulatedYTD || 0)}</td>
        <td class="text-right">${rupiah(totals.totalTaxable)}</td>
        <td class="text-right" style="font-size: 10pt;">${rupiah(totals.totalTax)}</td>
      </tr>
    </tbody>
  </table>

  <div class="footer-note">
    <strong>Catatan Regulasi PPh Final UMKM PP 20/2026:</strong>
    <br/>
    1. Peredaran Bruto (Omzet) ditarik otomatis dari seluruh transaksi Fitur Penjualan resmi tanpa dikurangi HPP atau pengeluaran operasional.
    <br/>
    2. ${
      taxpayerType === 'Badan'
        ? 'Wajib Pajak Badan dikenakan tarif 0.5% secara final sejak rupiah pertama peredaran bruto tanpa batasan omzet tidak kena pajak.'
        : 'Sesuai PP 20/2026: Tarif PPh Final 0,5% bagi UMKM Orang Pribadi berlaku selamanya tanpa batas waktu kadaluarsa masa pajak, dengan fasilitas peredaran bruto tidak kena pajak sampai dengan Rp 500.000.000 (lima ratus juta rupiah) dalam 1 Tahun Pajak.'
    }
    <br/>
    3. Kode Akun Pajak (KAP): <strong>411128</strong> | Kode Jenis Setoran (KJS): <strong>420</strong> (PPh Final UMKM PP 20/2026). Batas waktu pembayaran: Tanggal 15 bulan berikutnya.
    <br/>
    <em>Disclaimer: Laporan ini dibuat otomatis melalui aplikasi MinSora ERP untuk ${msmeName || resolvedOrgName} berdasarkan data transaksi pengguna.</em>
  </div>

  <div class="sig-grid">
    <div class="sig-box">
      <div>Sistem Perpajakan MinSora</div>
      <div style="font-size: 7.5pt; color: #087443; font-weight: bold;">(Terverifikasi Otomatis Digital)</div>
      <div class="sig-space">
        <div style="border: 1.5px dashed #087443; padding: 6px 12px; border-radius: 6px; color: #087443; font-weight: bold;">
          MINSORA VERIFIED<br/><span style="font-size: 7pt;">${(msmeName || resolvedOrgName).toUpperCase()}</span>
        </div>
      </div>
      <div><strong>Sistem Perpajakan Minsora</strong></div>
      <div style="font-size: 7.5pt; color: #64748b;">ID Tiket: ${verificationCode}</div>
    </div>

    <div class="sig-box">
      <div>Mengetahui / Penanggung Jawab Keuangan</div>
      <div style="font-size: 7.5pt; color: #64748b;">${msmeName}</div>
      <div class="sig-space"></div>
      <div><strong>${companyProfile.halalSupervisor ? companyProfile.halalSupervisor.split('(')[0].trim() : 'Pimpinan Perusahaan'}</strong></div>
      <div style="font-size: 7.5pt; color: #64748b;">Penyelia Halal / Pimpinan Usaha</div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Laporan_PPh_Final_PP20_2026_${taxpayerType.replace(/\s+/g, '_')}_${selectedYear}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // JSON Document Payload Download (as requested: "Provide the response as a downloadable document payload")
  const handleDownloadJSONPayload = () => {
    const payload = {
      meta: {
        application: 'MinSora ERP - Halal & MSME Ecosystem',
        business_name: msmeName || resolvedOrgName,
        document_title: 'LAPORAN PERHITUNGAN PAJAK UMKM (PPh FINAL PP 20/2026)',
        regulation_reference: 'Peraturan Pemerintah Republik Indonesia Nomor 20 Tahun 2026: Tarif PPh 0,5% bagi UMKM Orang Pribadi Berlaku Selamanya',
        tax_rate: 0.005,
        currency: 'IDR',
        verification_code: verificationCode,
        generated_at: new Date().toISOString()
      },
      taxpayer: {
        business_name: msmeName,
        npwp: msmeNpwp,
        taxpayer_type: taxpayerType,
        address: msmeAddress,
        halal_supervisor: companyProfile.halalSupervisor || '-'
      },
      tax_period: {
        year: selectedYear,
        month_scope: selectedMonth === 'all' ? 'FULL_YEAR' : MONTH_NAMES[selectedMonth],
        period_title: documentPeriodTitle
      },
      calculation_summary: {
        total_gross_turnover: totals.totalGross,
        total_taxable_turnover: totals.totalTaxable,
        total_tax_due: totals.totalTax,
        total_sales_transactions: totals.totalTransactions,
        taxpayer_threshold_applied: taxpayerType === 'Orang Pribadi' ? 500000000 : 0
      },
      monthly_details: displayRecords.map((r, idx) => ({
        row_no: idx + 1,
        month_index: r.monthIndex + 1,
        month_name: r.monthName,
        period_label: r.periodLabel,
        gross_sales: r.grossSales,
        accumulated_ytd: r.accumulatedYTD,
        taxable_turnover: r.taxableTurnover,
        tax_due: r.taxDue,
        status_note: r.note
      })),
      djp_billing_guide: {
        kap: '411128',
        kjs: '420',
        uraian: `PPh Final UMKM PP 20/2026 - ${documentPeriodTitle}`,
        simulated_billing_id: billingCode,
        due_date_rule: 'Tanggal 15 bulan berikutnya setelah masa pajak berakhir'
      },
      legal_disclaimer:
        `Laporan ini dibuat otomatis melalui aplikasi MinSora ERP untuk ${msmeName || resolvedOrgName} berdasarkan data transaksi pengguna.`
    };

    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Payload_Pajak_PPh_Final_PP20_2026_${selectedYear}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Copy DJP Billing text
  const handleCopyBilling = async () => {
    const text = `KAP: 411128
KJS: 420 (PPh Final UMKM PP 20/2026)
Wajib Pajak: ${msmeName}
NPWP: ${msmeNpwp}
Masa/Tahun: ${documentPeriodTitle}
Jumlah Setoran Pajak: ${rupiah(totals.totalTax)}
Kode Billing Simulasi: ${billingCode}
Dibuat melalui: MinSora ERP (${msmeName || resolvedOrgName})`;

    try {
      await navigator.clipboard.writeText(text);
      setCopyFeedback('Informasi Kode Billing DJP disalin ke clipboard!');
    } catch {
      setCopyFeedback('Salin manual tidak diizinkan browser. Gunakan tombol Unduh Dokumen atau Cetak.');
    }
    setTimeout(() => setCopyFeedback(null), 3500);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Title */}
      <div className="no-print bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-2 rounded-xl bg-emerald-50 text-[#087443]">
              <ReceiptText className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Pajak UMKM &amp; Generator Dokumen (PPh Final 0.5% PP 20/2026)
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            Perhitungan resmi PPh Final PP No. 20 Tahun 2026: Tarif PPh 0,5% bagi UMKM Orang Pribadi Berlaku Selamanya. Cetak laporan berformat resmi {msmeName || resolvedOrgName}.
          </p>
        </div>

        {/* Action Controls in Header */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handlePrint}
            title="Cetak atau Simpan sebagai PDF"
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065b34] text-white text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" /> Cetak / Simpan PDF
          </button>

          <button
            onClick={handleDownloadHTMLDocument}
            title="Unduh Berkas Dokumen HTML / Standalone PDF"
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Unduh Dokumen
          </button>

          <button
            onClick={handleExportExcel}
            title="Export Excel Rekap Pajak"
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#e9f8f0] hover:bg-[#d5f3e2] text-[#087443] border border-[#cbeedc] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Excel (.xlsx)
          </button>

          <button
            onClick={handleDownloadJSONPayload}
            title="Unduh Data Payload JSON e-SPT"
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/70 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FileCode className="w-3.5 h-3.5 text-amber-700" /> Payload JSON
          </button>
        </div>
      </div>

      {/* Copy Feedback notification */}
      {copyFeedback && (
        <div className="p-3 rounded-xl bg-[#e9f8f0] border border-[#cbeedc] text-[#087443] text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {copyFeedback}
        </div>
      )}

      {/* Parameters & Configuration Card */}
      <div className="no-print bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#087443]" />
            <h2 className="text-sm font-black text-slate-800 uppercase tracking-wider">
              Parameter Pengenaan Pajak PP 20/2026
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setUseSimulatedData(!useSimulatedData)}
              className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border ${
                useSimulatedData
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              {useSimulatedData ? 'Mode: Simulasi Omzet 12 Bulan Aktif' : 'Simulasi Omzet Lengkap 2026'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {/* 1. Taxpayer Type Selection */}
          <div className="space-y-1">
            <label className="block font-bold text-slate-700">Kategori Wajib Pajak *</label>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setTaxpayerType('Badan')}
                className={`min-h-[44px] py-1.5 px-2 rounded-lg font-bold text-center transition-all cursor-pointer ${
                  taxpayerType === 'Badan'
                    ? 'bg-[#087443] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Badan (PT/CV)
              </button>
              <button
                type="button"
                onClick={() => setTaxpayerType('Orang Pribadi')}
                className={`min-h-[44px] py-1.5 px-2 rounded-lg font-bold text-center transition-all cursor-pointer ${
                  taxpayerType === 'Orang Pribadi'
                    ? 'bg-[#087443] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Orang Pribadi
              </button>
            </div>
            <p className="text-[10px] text-slate-500 leading-tight mt-1">
              {taxpayerType === 'Badan'
                ? 'Badan kena tarif 0.5% sejak rupiah pertama omzet.'
                : 'Orang Pribadi: tarif 0.5% berlaku selamanya & bebas pajak s/d omzet kumulatif Rp 500 Jt.'}
            </p>
          </div>

          {/* 2. Tax Period Year */}
          <div className="space-y-1">
            <label className="block font-bold text-slate-700">Tahun Pajak</label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
              className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2 text-base sm:text-xs font-bold text-slate-800 outline-none focus:border-[#087443]"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  Tahun Pajak {y}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-slate-500">Berdasarkan tahun buku transaksi penjualan.</p>
          </div>

          {/* 3. Scope: Full Year or Specific Month */}
          <div className="space-y-1">
            <label className="block font-bold text-slate-700">Ruang Lingkup Masa Pajak</label>
            <select
              value={selectedMonth}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedMonth(val === 'all' ? 'all' : parseInt(val, 10));
              }}
              className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2 text-base sm:text-xs font-bold text-slate-800 outline-none focus:border-[#087443]"
            >
              <option value="all">Setahun Penuh (12 Bulan / SPT Tahunan)</option>
              {MONTH_NAMES.map((m, idx) => (
                <option key={idx} value={idx}>
                  Masa Pajak {m} {selectedYear}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-slate-500">Pilih masa pajak bulanan atau 1 tahun buku.</p>
          </div>

          {/* 4. NPWP MSME */}
          <div className="space-y-1">
            <label className="block font-bold text-slate-700">NPWP Wajib Pajak (16/15 Digit)</label>
            <input
              type="text"
              inputMode="numeric"
              value={msmeNpwp}
              onChange={(e) => setMsmeNpwp(e.target.value)}
              placeholder="01.234.567.8-012.000"
              className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2 text-base sm:text-xs font-mono font-bold text-slate-800 outline-none focus:border-[#087443]"
            />
            <p className="text-[10px] text-slate-500">Nomor Pokok Wajib Pajak terdaftar di DJP.</p>
          </div>
        </div>

        {/* Secondary parameters: Business Name & Address */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Nama Entitas Bisnis / Wajib Pajak (UMKM)</label>
            <input
              type="text"
              value={msmeName}
              onChange={(e) => setMsmeName(e.target.value)}
              className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2 text-base sm:text-xs font-bold text-slate-800 outline-none focus:border-[#087443]"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Alamat Operasional Wajib Pajak</label>
            <input
              type="text"
              value={msmeAddress}
              onChange={(e) => setMsmeAddress(e.target.value)}
              className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2 text-base sm:text-xs text-slate-700 outline-none focus:border-[#087443]"
            />
          </div>
        </div>

        {/* Regulatory Banner explaining calculation rules */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3 text-xs">
          <InfoIcon className="w-5 h-5 text-[#087443] shrink-0 mt-0.5" />
          <div className="space-y-1 text-slate-600">
            <span className="font-bold text-slate-800">
              Prinsip Perhitungan Pajak PP No. 20 Tahun 2026 (Tarif PPh 0,5% bagi UMKM Orang Pribadi Berlaku Selamanya):
            </span>
            <p className="text-[11px] leading-relaxed">
              1. <strong>Dasar Pengenaan Pajak (DPP)</strong> adalah seluruh peredaran bruto (omzet kotor transaksi penjualan riil) tanpa dikurangi HPP atau biaya operasional.
              <br />
              2. <strong>Regulasi PP 20/2026</strong> menetapkan bahwa tarif <strong>PPh Final 0.5%</strong> bagi UMKM Wajib Pajak Orang Pribadi <strong>Berlaku Selamanya</strong> (permanen tanpa batas waktu masa berlaku tahun pajak).
              {taxpayerType === 'Orang Pribadi' ? (
                <>
                  <br />
                  3. <strong>Wajib Pajak Orang Pribadi</strong> berhak atas fasilitas batasan peredaran bruto tidak kena pajak sampai dengan <strong>Rp 500.000.000</strong> dalam 1 Tahun Pajak. Bagian omzet kumulatif YTD di bawah Rp 500 Juta tidak dikenakan PPh Final (PPh = Rp 0). Setelah akumulasi melewati Rp 500 Juta, bagian omzet di atas Rp 500 Juta dikenakan PPh Final 0.5% yang berlaku selamanya.
                </>
              ) : (
                <>
                  <br />
                  3. <strong>Wajib Pajak Badan (PT / CV / Koperasi)</strong> tidak memperoleh fasilitas batasan Rp 500 Juta; pajak terutang dihitung 0.5% secara final sejak rupiah pertama peredaran bruto setiap masa pajak.
                </>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* KPI Overview Summary Cards */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
            Total Peredaran Bruto (Omzet)
          </span>
          <div className="text-xl font-black text-slate-900 tracking-tight">
            {rupiah(totals.totalGross)}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Dari {totals.totalTransactions} transaksi {selectedMonth === 'all' ? 'sepanjang tahun' : 'di masa ini'}
          </span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
            Akumulasi YTD Akhir
          </span>
          <div className="text-xl font-black text-slate-900 tracking-tight">
            {rupiah(displayRecords[displayRecords.length - 1]?.accumulatedYTD || 0)}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {taxpayerType === 'Orang Pribadi'
              ? (displayRecords[displayRecords.length - 1]?.accumulatedYTD || 0) > 500000000
                ? 'Melewati batas Rp 500 Juta'
                : 'Di bawah ambang batas Rp 500 Juta'
              : 'Akumulasi omzet berjalan'}
          </span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
            Omzet Kena Pajak (DPP)
          </span>
          <div className="text-xl font-black text-[#087443] tracking-tight">
            {rupiah(totals.totalTaxable)}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {taxpayerType === 'Orang Pribadi' && totals.totalGross > totals.totalTaxable
              ? `Bebas pajak: ${rupiah(totals.totalGross - totals.totalTaxable)}`
              : 'Dasar pengenaan tarif 0.5%'}
          </span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#cbeedc] bg-linear-to-br from-emerald-50/50 to-white shadow-xs">
          <span className="text-[11px] font-bold text-[#087443] uppercase tracking-wider block mb-1">
            PPh Final Terutang (0.5%)
          </span>
          <div className="text-2xl font-black text-[#087443] tracking-tight">
            {rupiah(totals.totalTax)}
          </div>
          <div className="flex items-center gap-1 text-[11px] text-[#065b34] font-semibold mt-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#087443]" />
            Tarif PP 20/2026 (0.5% Selamanya)
          </div>
        </div>
      </div>

      {/* THE OFFICIAL DOCUMENT SHEET (Exact Corporate & Tax Format) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-md p-6 sm:p-10 space-y-6 print:p-0 print:border-none print:shadow-none">
        {/* Document Header */}
        <div className="border-b-2 border-[#087443] pb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white border border-[#cbeedc] shadow-xs flex items-center justify-center font-black text-[#087443] text-lg shrink-0">
              {orgInitials}
            </div>
            <div>
              <div className="text-sm font-black text-[#087443] uppercase tracking-wider">
                {msmeName || resolvedOrgName}
              </div>
              <div className="text-[11px] text-slate-500 font-medium">
                Generated via Minsora App - Halal &amp; MSME Ecosystem
              </div>
              <div className="text-[10px] text-slate-400">
                Sistem Terpadu Penjaminan Produk Halal, Produksi, HPP &amp; Perpajakan UMKM
              </div>
            </div>
          </div>

          <div className="text-left sm:text-right text-[11px] text-slate-500">
            <div className="font-bold text-slate-700">KODE DOKUMEN SISTEM:</div>
            <div className="font-mono font-bold text-[#087443] text-xs">{verificationCode}</div>
            <div className="text-[10px] text-slate-400">Tanggal Cetak: {fmtDate(today())}</div>
          </div>
        </div>

        {/* Document Title */}
        <div className="text-center py-2">
          <h2 className="text-lg sm:text-xl font-black text-slate-900 uppercase tracking-tight">
            LAPORAN PERHITUNGAN PAJAK UMKM (PPh FINAL PP 20/2026)
          </h2>
          <p className="text-xs sm:text-sm font-semibold text-[#087443] mt-1">
            Dasar Pengenaan Pajak Peredaran Bruto Sesuai PP No. 20 Tahun 2026 (Tarif 0,5% Berlaku Selamanya)
          </p>
        </div>

        {/* Metadata Card */}
        <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1.5">
            <div className="flex">
              <span className="w-36 text-slate-500 font-semibold">Nama Wajib Pajak:</span>
              <span className="font-bold text-slate-900">{msmeName}</span>
            </div>
            <div className="flex">
              <span className="w-36 text-slate-500 font-semibold">NPWP:</span>
              <span className="font-mono font-bold text-slate-900">{msmeNpwp}</span>
            </div>
            <div className="flex">
              <span className="w-36 text-slate-500 font-semibold">Alamat Usaha:</span>
              <span className="text-slate-700">{msmeAddress}</span>
            </div>
          </div>

          <div className="space-y-1.5 sm:border-l sm:border-slate-200 sm:pl-4">
            <div className="flex">
              <span className="w-36 text-slate-500 font-semibold">Periode Pajak:</span>
              <span className="font-bold text-[#087443]">{documentPeriodTitle}</span>
            </div>
            <div className="flex">
              <span className="w-36 text-slate-500 font-semibold">Jenis Wajib Pajak:</span>
              <span className="font-bold text-slate-900">
                {taxpayerType === 'Badan' ? 'Wajib Pajak Badan (PT / CV / Koperasi)' : 'Wajib Pajak Orang Pribadi (WPOP)'}
              </span>
            </div>
            <div className="flex">
              <span className="w-36 text-slate-500 font-semibold">Tarif Pajak:</span>
              <span className="font-bold text-slate-900">0.5% (Final - PP 20/2026 Berlaku Selamanya)</span>
            </div>
          </div>
        </div>

        {/* BODY - MOBILE CARD VIEW (HIDDEN ON PRINT & MD+) */}
        <div className="md:hidden print:hidden space-y-2.5">
          {displayRecords.map((item, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 bg-[#fbfdfc] p-3.5 space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold text-slate-400">#{idx + 1}</span>
                  <h4 className="font-bold text-slate-900 text-sm">
                    {item.periodLabel}
                    {item.salesCount > 0 && (
                      <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                        ({item.salesCount} trx)
                      </span>
                    )}
                  </h4>
                  <p className="text-[10px] text-slate-500 mt-0.5">{item.note}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">PPh 0.5%</span>
                  <span className="font-mono font-black text-sm text-[#087443]">{rupiah(item.taxDue)}</span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                <div>
                  <span className="text-slate-400 block">Omzet</span>
                  <span className="font-mono font-semibold text-slate-800">{rupiah(item.grossSales)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Akum. YTD</span>
                  <span className="font-mono text-slate-600">{rupiah(item.accumulatedYTD)}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 block">Kena Pajak</span>
                  <span className="font-mono font-bold text-slate-900">{rupiah(item.taxableTurnover)}</span>
                </div>
              </div>
            </div>
          ))}
          <div className="rounded-xl bg-[#e9f8f0] border-2 border-[#087443] p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-black uppercase text-[#087443]">TOTAL KESELURUHAN</span>
              <span className="font-mono font-black text-base text-[#087443]">{rupiah(totals.totalTax)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-emerald-200 text-[11px]">
              <div>
                <span className="text-emerald-700 block">Total Omzet Bruto</span>
                <span className="font-mono font-bold text-slate-900">{rupiah(totals.totalGross)}</span>
              </div>
              <div className="text-right">
                <span className="text-emerald-700 block">Total Kena Pajak</span>
                <span className="font-mono font-bold text-slate-900">{rupiah(totals.totalTaxable)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* BODY - SUMMARY TABLE */}
        <div className="hidden md:block print:block overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#087443] text-white font-bold text-[11px]">
                <th className="py-3 px-3 text-center w-12 border-b border-emerald-700">No</th>
                <th className="py-3 px-4 border-b border-emerald-700">Bulan / Periode</th>
                <th className="py-3 px-4 text-right border-b border-emerald-700">Peredaran Bruto (Omzet)</th>
                <th className="py-3 px-4 text-right border-b border-emerald-700">Akumulasi Omzet YTD</th>
                <th className="py-3 px-4 text-right border-b border-emerald-700">Omzet Kena Pajak</th>
                <th className="py-3 px-4 text-right border-b border-emerald-700">PPh Final Terutang (0.5%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-medium">
              {displayRecords.map((item, idx) => (
                <tr
                  key={idx}
                  className={`hover:bg-slate-50 transition-colors ${
                    idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'
                  }`}
                >
                  <td className="py-2.5 px-3 text-center text-slate-500">{idx + 1}</td>
                  <td className="py-2.5 px-4 font-bold text-slate-900">
                    <div className="flex items-center gap-2">
                      <span>{item.periodLabel}</span>
                      {item.salesCount > 0 && (
                        <span className="text-[10px] text-slate-400 font-normal">
                          ({item.salesCount} trx)
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 font-normal">{item.note}</div>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-slate-800">
                    {rupiah(item.grossSales)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-slate-600">
                    {rupiah(item.accumulatedYTD)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900">
                    {rupiah(item.taxableTurnover)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-extrabold text-[#087443]">
                    {rupiah(item.taxDue)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#e9f8f0] font-black text-slate-900 border-t-2 border-[#087443]">
                <td colSpan={2} className="py-3 px-4 text-center text-xs tracking-wider uppercase text-[#087443]">
                  TOTAL KESELURUHAN
                </td>
                <td className="py-3 px-4 text-right font-mono text-xs text-slate-900">
                  {rupiah(totals.totalGross)}
                </td>
                <td className="py-3 px-4 text-right font-mono text-xs text-slate-600">
                  {rupiah(displayRecords[displayRecords.length - 1]?.accumulatedYTD || 0)}
                </td>
                <td className="py-3 px-4 text-right font-mono text-xs text-slate-900">
                  {rupiah(totals.totalTaxable)}
                </td>
                <td className="py-3 px-4 text-right font-mono text-sm text-[#087443]">
                  {rupiah(totals.totalTax)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* DJP Billing Code Box for Tax Payment */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
              Instruksi Penyetoran Pajak DJP (e-Billing):
            </span>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-semibold text-slate-700">
                KAP: <strong className="text-slate-900">411128</strong> (PPh Final)
              </span>
              <span className="text-slate-300">|</span>
              <span className="font-semibold text-slate-700">
                KJS: <strong className="text-slate-900">420</strong> (UMKM PP 20/2026)
              </span>
              <span className="text-slate-300">|</span>
              <span className="font-semibold text-slate-700">
                ID Billing Simulasi: <strong className="font-mono text-[#087443]">{billingCode}</strong>
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Setorkan paling lambat tanggal 15 bulan berikutnya melalui Bank Persepsi, Kantor Pos, ATM, atau Internet Banking.
            </p>
          </div>

          <button
            onClick={handleCopyBilling}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer shrink-0"
          >
            <Copy className="w-3.5 h-3.5 text-[#087443]" /> Salin Info Setor
          </button>
        </div>

        {/* Footer Notes & Disclaimer */}
        <div className="text-[11px] text-slate-500 space-y-1 border-l-2 border-[#087443] pl-3">
          <p className="font-semibold text-slate-700">
            Klausul Regulasi &amp; Kepatuhan:
          </p>
          <p>
            1. Perhitungan ini dibuat sesuai dengan ketentuan Peraturan Pemerintah Republik Indonesia No. 20 Tahun 2026: Tarif PPh 0,5% bagi UMKM Orang Pribadi Berlaku Selamanya.
          </p>
          <p>
            2. Peredaran bruto yang menjadi dasar pengenaan pajak berasal langsung dari data transaksi Fitur Penjualan aplikasi Minsora.
          </p>
          <p className="italic text-slate-600 font-medium">
            "Laporan ini dibuat otomatis melalui aplikasi MinSora ERP untuk {msmeName || resolvedOrgName} berdasarkan data transaksi pengguna."
          </p>
        </div>

        {/* QR Code & Signature Blocks */}
        <div className="pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-8 items-end text-xs">
          {/* Left: System Signature & QR Code */}
          <div className="flex items-center gap-4">
            <div className="p-2 rounded-xl bg-white border border-slate-200 shadow-xs shrink-0 flex flex-col items-center">
              {/* Vector QR Code SVG */}
              <svg className="w-16 h-16 text-[#087443]" viewBox="0 0 24 24" fill="currentColor">
                <path d="M2 2h8v8H2V2zm2 2v4h4V4H4zm10-2h8v8h-8V2zm2 2v4h4V4h-4zM2 14h8v8H2v-8zm2 2v4h4v-4H4zm14 2h4v4h-4v-4zm-4-4h2v2h-2v-2zm4 0h2v2h-2v-2zm-4 4h2v4h-2v-4zm6-2h2v2h-2v-2z" />
              </svg>
              <span className="text-[8px] font-mono text-slate-400 mt-1">VERIFIED MINSORA</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Verifikasi Digital:</span>
              <strong className="text-slate-900 block">Sistem Perpajakan Minsora</strong>
              <span className="text-[11px] text-[#087443] font-semibold block">
                {msmeName || resolvedOrgName}
              </span>
              <span className="text-[10px] text-slate-400 block font-mono">
                Hash: {verificationCode}
              </span>
            </div>
          </div>

          {/* Right: MSME Official Signature */}
          <div className="text-center sm:text-right space-y-1">
            <span className="text-[11px] text-slate-500 block">
              Dinyatakan sah oleh Wajib Pajak,
            </span>
            <div className="h-14 flex items-center justify-center sm:justify-end">
              <div className="border border-dashed border-slate-300 rounded-lg px-4 py-1.5 text-[10px] text-slate-400 font-mono italic">
                [Tanda Tangan &amp; Cap Usaha]
              </div>
            </div>
            <strong className="text-slate-900 block text-xs underline">
              {companyProfile.halalSupervisor ? companyProfile.halalSupervisor.split('(')[0].trim() : 'Pimpinan Perusahaan'}
            </strong>
            <span className="text-[10px] text-slate-500 block">
              Penyelia Halal / Pimpinan {msmeName}
            </span>
          </div>
        </div>
      </div>

      {/* Raw Sales Evidence for Selected Period (Expandable Detail) */}
      <div className="no-print bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#087443]" />
              Bukti Transaksi Penjualan Pendukung ({matchingSalesTransactions.length} Transaksi)
            </h3>
            <p className="text-xs text-slate-500">
              Transaksi riil dari "Fitur Penjualan" yang menjadi dasar perhitungan omzet kotor periode ini.
            </p>
          </div>

          <button
            onClick={() => onNavigate('sales')}
            className="min-h-[44px] px-2 text-xs font-bold text-[#087443] hover:text-[#065b34] flex items-center gap-1 cursor-pointer self-start sm:self-auto"
          >
            Buka Fitur Penjualan <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {matchingSalesTransactions.length > 0 ? (
          <>
            {/* Mobile Evidence Cards */}
            <div className="md:hidden print:hidden space-y-2.5">
              {matchingSalesTransactions.map((s, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-[#fbfdfc] p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-bold text-slate-900">{s.productName}</h4>
                      <p className="text-[11px] text-slate-500 font-mono">{fmtDate(s.date)}</p>
                    </div>
                    <span className="font-mono font-black text-slate-900 shrink-0">{rupiah(s.total)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1 border-t border-slate-100">
                    <span>{s.qty} × {rupiah(s.price)}</span>
                    <span className="font-medium truncate max-w-[160px]">{s.buyer || 'Pelanggan Umum'}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block print:block overflow-x-auto rounded-xl border border-slate-200 text-xs">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold text-slate-600 border-b border-slate-200">
                    <th className="py-2 px-3">Tanggal</th>
                    <th className="py-2 px-3">Produk</th>
                    <th className="py-2 px-3 text-center">Qty</th>
                    <th className="py-2 px-3 text-right">Harga Satuan</th>
                    <th className="py-2 px-3 text-right">Total Transaksi</th>
                    <th className="py-2 px-3">Pelanggan / Pembeli</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {matchingSalesTransactions.map((s, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 text-slate-600 font-mono">{fmtDate(s.date)}</td>
                      <td className="py-2 px-3 font-bold text-slate-800">{s.productName}</td>
                      <td className="py-2 px-3 text-center font-semibold">{s.qty}</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600">{rupiah(s.price)}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">{rupiah(s.total)}</td>
                      <td className="py-2 px-3 text-slate-600">{s.buyer || 'Pelanggan Umum'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="p-6 rounded-xl bg-slate-50 text-center border border-dashed border-slate-200">
            <p className="text-xs text-slate-500 font-medium">
              Tidak ada catatan penjualan tersimpan di Fitur Penjualan untuk {documentPeriodTitle}.
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Omzet kotor pada tabel dihitung Rp 0 atau Anda dapat mengklik tombol "Simulasi Omzet Lengkap 2026" di atas untuk melihat simulasi.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

// Simple Info Icon helper to avoid missing import
function InfoIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  );
}
