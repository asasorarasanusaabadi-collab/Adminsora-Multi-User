import React, { useState, useMemo } from 'react';
import { Calendar, FileText, Download, X, Check, FileSpreadsheet, AlertCircle } from 'lucide-react';
import { formatIndonesianDate, formatPeriodRangeLabel, today } from '../utils/formatters';

export type PeriodPreset = 'this_month' | 'last_month' | 'this_year' | 'custom' | 'all';

interface ReportPeriodModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  themeColor?: 'emerald' | 'orange' | 'blue';
  totalAllRecords: number;
  onFilterChange?: (startDate: string, endDate: string, isAll: boolean) => void;
  filteredCount: number;
  summaryText?: string;
  onDownloadPDF: (periodLabel: string, startDate: string, endDate: string) => void;
  onDownloadExcel?: (periodLabel: string, startDate: string, endDate: string) => void;
}

export const ReportPeriodModal: React.FC<ReportPeriodModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  themeColor = 'emerald',
  totalAllRecords,
  onFilterChange,
  filteredCount,
  summaryText,
  onDownloadPDF,
  onDownloadExcel
}) => {
  // Preset state
  const [preset, setPreset] = useState<PeriodPreset>('this_month');

  // Helper to get start & end of month
  const getMonthRange = (offsetMonth = 0) => {
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth() + offsetMonth, 1);
    const year = target.getFullYear();
    const month = target.getMonth(); // 0-indexed

    const start = `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month + 1, 0).getDate();
    const end = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return { start, end };
  };

  const currentMonthRange = useMemo(() => getMonthRange(0), []);
  const lastMonthRange = useMemo(() => getMonthRange(-1), []);
  const currentYearRange = useMemo(() => {
    const y = new Date().getFullYear();
    return { start: `${y}-01-01`, end: `${y}-12-31` };
  }, []);

  const [customStart, setCustomStart] = useState<string>(currentMonthRange.start);
  const [customEnd, setCustomEnd] = useState<string>(currentMonthRange.end);

  // Active computed dates and label
  const { activeStart, activeEnd, periodLabel, isAll } = useMemo(() => {
    if (preset === 'all') {
      return {
        activeStart: '',
        activeEnd: '',
        periodLabel: 'Semua Periode Tercatat',
        isAll: true
      };
    }
    if (preset === 'this_month') {
      return {
        activeStart: currentMonthRange.start,
        activeEnd: currentMonthRange.end,
        periodLabel: formatPeriodRangeLabel(currentMonthRange.start, currentMonthRange.end),
        isAll: false
      };
    }
    if (preset === 'last_month') {
      return {
        activeStart: lastMonthRange.start,
        activeEnd: lastMonthRange.end,
        periodLabel: formatPeriodRangeLabel(lastMonthRange.start, lastMonthRange.end),
        isAll: false
      };
    }
    if (preset === 'this_year') {
      const year = new Date().getFullYear();
      return {
        activeStart: currentYearRange.start,
        activeEnd: currentYearRange.end,
        periodLabel: `Tahun ${year} (${formatPeriodRangeLabel(currentYearRange.start, currentYearRange.end)})`,
        isAll: false
      };
    }
    // Custom
    const label = formatPeriodRangeLabel(customStart, customEnd);
    return {
      activeStart: customStart,
      activeEnd: customEnd,
      periodLabel: label,
      isAll: false
    };
  }, [preset, currentMonthRange, lastMonthRange, currentYearRange, customStart, customEnd]);

  // Notify parent on changes
  React.useEffect(() => {
    if (isOpen && onFilterChange) {
      onFilterChange(activeStart, activeEnd, isAll);
    }
  }, [isOpen, activeStart, activeEnd, isAll, onFilterChange]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-[#f7faf8] to-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#087443]/10 text-[#087443] flex items-center justify-center">
              <Calendar className="w-5 h-5 text-[#087443]" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-800 text-base">{title}</h3>
              <p className="text-xs text-slate-500">
                {subtitle || 'Pilih periode tanggal laporan yang ingin diunduh.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            title="Tutup dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Preset Buttons Grid */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              Pilih Opsi Periode:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPreset('this_month')}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition-all text-left flex items-center justify-between cursor-pointer border ${
                  preset === 'this_month'
                    ? 'bg-[#087443] text-white border-[#087443] shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                <span>Bulan Ini</span>
                {preset === 'this_month' && <Check className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setPreset('last_month')}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition-all text-left flex items-center justify-between cursor-pointer border ${
                  preset === 'last_month'
                    ? 'bg-[#087443] text-white border-[#087443] shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                <span>Bulan Lalu</span>
                {preset === 'last_month' && <Check className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setPreset('this_year')}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition-all text-left flex items-center justify-between cursor-pointer border ${
                  preset === 'this_year'
                    ? 'bg-[#087443] text-white border-[#087443] shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                <span>Tahun Ini</span>
                {preset === 'this_year' && <Check className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setPreset('custom')}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition-all text-left flex items-center justify-between cursor-pointer border ${
                  preset === 'custom'
                    ? 'bg-[#087443] text-white border-[#087443] shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                <span>Rentang Kustom</span>
                {preset === 'custom' && <Check className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setPreset('all')}
                className={`min-h-[44px] col-span-2 sm:col-span-2 px-3 py-2 rounded-xl text-xs font-bold transition-all text-left flex items-center justify-between cursor-pointer border ${
                  preset === 'all'
                    ? 'bg-[#087443] text-white border-[#087443] shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                <span>Semua Data (Seluruh Waktu)</span>
                {preset === 'all' && <Check className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Custom Date Picker Inputs */}
          {preset === 'custom' && (
            <div className="p-3.5 bg-amber-50/70 rounded-xl border border-amber-200/80 space-y-3 animate-in fade-in duration-100">
              <span className="text-[11px] font-bold text-amber-900 block">
                Tentukan Tanggal Mulai & Tanggal Akhir:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    Dari Tanggal:
                  </label>
                  <input
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="w-full min-h-[44px] bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-base sm:text-xs text-slate-800 font-medium outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    Sampai Tanggal:
                  </label>
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="w-full min-h-[44px] bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-base sm:text-xs text-slate-800 font-medium outline-none focus:border-[#087443]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Active Period Preview Banner */}
          <div className="p-3.5 rounded-xl bg-[#e9f8f0] border border-[#cbeedc] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#087443]">
                Periode Terpilih Laporan:
              </span>
              <span className="text-[11px] font-black text-[#087443] bg-white px-2 py-0.5 rounded-md border border-[#cbeedc]">
                {filteredCount} Data
              </span>
            </div>
            <p className="text-sm font-extrabold text-slate-900">
              {periodLabel}
            </p>
            {summaryText && (
              <p className="text-xs text-slate-600 font-medium">
                {summaryText}
              </p>
            )}
          </div>

          {filteredCount === 0 && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <b>Tidak ada data pada periode ini.</b>
                <p className="text-[11px] text-rose-600 mt-0.5">
                  Coba pilih opsi &quot;Semua Data&quot; atau perluas rentang tanggal agar data transaksi dapat dicetak.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            Batal
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {onDownloadExcel && (
              <button
                type="button"
                disabled={filteredCount === 0}
                onClick={() => {
                  onDownloadExcel(periodLabel, activeStart, activeEnd);
                  onClose();
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-emerald-800 border border-emerald-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs"
                title="Download file Excel (.xlsx)"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>Excel (.xlsx)</span>
              </button>
            )}

            <button
              type="button"
              disabled={filteredCount === 0}
              onClick={() => {
                onDownloadPDF(periodLabel, activeStart, activeEnd);
                onClose();
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
              title="Download Laporan PDF Resmi"
            >
              <FileText className="w-4 h-4 text-white" />
              <span>Download PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
