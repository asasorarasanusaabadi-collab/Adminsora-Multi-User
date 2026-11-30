import React, { useState } from 'react';
import { Activity, AuditRecord, AuditAnswer, CompanyProfile } from '../types';
import { AUDIT_CHECKLIST_SECTIONS } from '../data/initialData';
import { fmtDate, today, downloadCSV } from '../utils/formatters';
import { ShieldCheck, Plus, Download, CheckCircle2, AlertTriangle, Eye, Printer } from 'lucide-react';

interface AuditViewProps {
  activities: Activity[];
  audits: AuditRecord[];
  companyProfile?: CompanyProfile;
  ownerName?: string;
  onSaveAudit: (record: Omit<AuditRecord, 'id'>) => void;
  onExportCSV: (type: string) => void;
}

export const AuditView: React.FC<AuditViewProps> = ({
  activities,
  audits,
  companyProfile,
  ownerName,
  onSaveAudit,
  onExportCSV
}) => {
  const defaultAuditor = `${ownerName || companyProfile?.halalSupervisor || 'Penyelia Halal'} (Penyelia Halal)`;
  const resolvedCompanyName = companyProfile?.name?.trim() || 'Usaha Saya';
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('all');
  const [selectedAuditForView, setSelectedAuditForView] = useState<AuditRecord | null>(null);

  // Form State
  const [auditDate, setAuditDate] = useState(today());
  const [auditorName, setAuditorName] = useState(defaultAuditor);
  const [auditeeName, setAuditeeName] = useState('Kepala Dapur Produksi & Tim Logistik');
  const [unitName, setUnitName] = useState('Unit Dapur & Pengolahan');
  const [conclusion, setConclusion] = useState<'Memenuhi' | 'Dengan Catatan' | 'Tidak Memenuhi'>('Memenuhi');
  const [findings, setFindings] = useState('Semua 60 kriteria SJPH telah dipenuhi dengan baik. Tidak ditemukan bahan tanpa sertifikat halal.');
  const [correctiveActions, setCorrectiveActions] = useState('Pertahankan monitoring tanggal expired sertifikat supplier setiap awal bulan.');
  const [dueDate, setDueDate] = useState('2025-06-30');

  // Answers mapping for 60 questions: default all to 'Ya'
  const [answers, setAnswers] = useState<Record<number, AuditAnswer>>(() => {
    const initial: Record<number, AuditAnswer> = {};
    AUDIT_CHECKLIST_SECTIONS.forEach((sec) => {
      sec.items.forEach((item) => {
        initial[item.no] = {
          no: item.no,
          result: 'Ya',
          evidence: 'Tersedia SOP dan rekaman kartu kendali',
          remark: 'Sesuai standar'
        };
      });
    });
    return initial;
  });

  const passCount = audits.filter((a) => a.conclusion === 'Memenuhi').length;
  const noteCount = audits.filter((a) => a.conclusion === 'Dengan Catatan').length;
  const failCount = audits.filter((a) => a.conclusion === 'Tidak Memenuhi').length;

  const handleOpenNewAudit = () => {
    setAuditDate(today());
    setAuditorName(defaultAuditor);
    setAuditeeName('Kepala Dapur Produksi & Tim Logistik');
    setUnitName('Unit Dapur & Pengolahan');
    setConclusion('Memenuhi');
    setFindings('Semua kriteria SJPH telah dipenuhi dengan baik. Tidak ditemukan bahan tanpa sertifikat halal.');
    setCorrectiveActions('Pertahankan monitoring tanggal expired sertifikat supplier setiap awal bulan.');
    setDueDate('2025-06-30');
    setIsModalOpen(true);
  };

  const handleAnswerChange = (
    qNo: number,
    field: keyof AuditAnswer,
    value: 'Ya' | 'Tidak' | 'N/A' | string
  ) => {
    setAnswers((prev) => ({
      ...prev,
      [qNo]: {
        ...prev[qNo],
        [field]: value
      }
    }));
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();

    onSaveAudit({
      date: auditDate,
      auditor: auditorName.trim(),
      auditee: auditeeName.trim(),
      unit: unitName.trim(),
      answers,
      conclusion,
      findings: findings.trim(),
      correctiveActions: correctiveActions.trim(),
      dueDate,
      verificationStatus: 'Selesai'
    });

    setIsModalOpen(false);
  };

  const handleExportAuditCSV = () => {
    const headers = ['ID', 'Tanggal', 'Unit/Fasilitas', 'Auditor', 'Auditee', 'Hasil Kesimpulan', 'Temuan Utama', 'Batas Waktu'];
    const rows = audits.map((a) => [
      a.id,
      a.date,
      a.unit,
      a.auditor,
      a.auditee,
      a.conclusion,
      a.findings,
      a.dueDate
    ]);
    const safeSlug = resolvedCompanyName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Usaha';
    downloadCSV(`Laporan_Audit_Internal_SJPH_${safeSlug}`, headers, rows);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>📑</span> Aktivitas &amp; Laporan SJPH
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Rekap log aktivitas transaksi, audit trail sistem, dan form Audit Internal Kriteria SJPH 60 butir.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onExportCSV('productions')}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Produksi CSV
          </button>
          <button
            onClick={() => onExportCSV('sales')}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Penjualan CSV
          </button>
          <button
            onClick={() => onExportCSV('ingredients')}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Bahan CSV
          </button>
        </div>
      </div>

      {/* Audit Internal SPJH Card */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#087443]" /> 🛡️ Audit Internal SPJH (60 Butir Kriteria)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
              Pemeriksaan komprehensif Penyelia Halal mencakup Kebijakan Halal, Tim Manajemen Halal, Pelatihan, Bahan Baku, Fasilitas Produksi, dan Kemampuan Telusur (Traceability).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleOpenNewAudit}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Audit Internal Baru
            </button>
            <button
              onClick={handleExportAuditCSV}
              className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] font-bold text-xs border border-[#cbeedc] flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export Audit CSV
            </button>
          </div>
        </div>

        {/* 4 Audit KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <span className="text-[11px] text-slate-400 font-bold block uppercase">Total Audit</span>
            <strong className="text-xl sm:text-2xl font-black text-slate-900 mt-1 block">
              {audits.length}
            </strong>
          </div>

          <div className="p-3.5 rounded-xl bg-[#e9f8f0] border border-[#cbeedc]">
            <span className="text-[11px] text-[#087443] font-bold block uppercase">Memenuhi</span>
            <strong className="text-xl sm:text-2xl font-black text-[#087443] mt-1 block">
              {passCount}
            </strong>
          </div>

          <div className="p-3.5 rounded-xl bg-[#fff8ef] border border-[#f7d9b9]">
            <span className="text-[11px] text-[#f47b20] font-bold block uppercase">Dengan Catatan</span>
            <strong className="text-xl sm:text-2xl font-black text-[#f47b20] mt-1 block">
              {noteCount}
            </strong>
          </div>

          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200">
            <span className="text-[11px] text-rose-600 font-bold block uppercase">Tidak Memenuhi</span>
            <strong className="text-xl sm:text-2xl font-black text-rose-600 mt-1 block">
              {failCount}
            </strong>
          </div>
        </div>

        {/* Audit Records Mobile Card View */}
        <div className="md:hidden space-y-3">
          {audits.length > 0 ? (
            audits.map((a) => (
              <div key={a.id} className="rounded-2xl border border-slate-200 bg-[#fbfdfc] p-4 space-y-2.5 text-xs shadow-2xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-slate-500">{fmtDate(a.date)}</span>
                    <h3 className="font-bold text-slate-900 text-sm mt-0.5">{a.unit}</h3>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      a.conclusion === 'Memenuhi'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : a.conclusion === 'Dengan Catatan'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {a.conclusion}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 bg-white p-2.5 rounded-xl border border-slate-100 text-[11px]">
                  <div>
                    <span className="text-slate-400 block">Auditor</span>
                    <span className="font-semibold text-slate-700 block truncate">{a.auditor}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Auditee</span>
                    <span className="font-semibold text-slate-700 block truncate">{a.auditee}</span>
                  </div>
                </div>
                <p className="text-slate-600 line-clamp-2 leading-relaxed">{a.findings}</p>
                <div className="flex justify-end pt-1">
                  <button
                    onClick={() => setSelectedAuditForView(a)}
                    className="min-h-[44px] px-4 rounded-xl bg-[#e9f8f0] hover:bg-[#d5f3e2] text-[#087443] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-4 h-4" /> Detail Laporan
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              Belum ada riwayat Audit Internal SPJH. Klik "Audit Internal Baru" untuk mengisi form 60 butir evaluasi.
            </div>
          )}
        </div>

        {/* Audit Records Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f7faf8] text-[10px] font-extrabold text-[#61736b] uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-3">Tanggal</th>
                <th className="py-3 px-3">Fasilitas / Unit</th>
                <th className="py-3 px-3">Auditor</th>
                <th className="py-3 px-3">Auditee</th>
                <th className="py-3 px-3">Hasil Evaluasi</th>
                <th className="py-3 px-3">Temuan &amp; Verifikasi</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {audits.length > 0 ? (
                audits.map((a) => (
                  <tr key={a.id} className="hover:bg-[#fbfdfc] transition-colors">
                    <td className="py-3 px-3 text-slate-600">{fmtDate(a.date)}</td>
                    <td className="py-3 px-3 font-bold text-slate-900">{a.unit}</td>
                    <td className="py-3 px-3 text-slate-700">{a.auditor}</td>
                    <td className="py-3 px-3 text-slate-700">{a.auditee}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          a.conclusion === 'Memenuhi'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : a.conclusion === 'Dengan Catatan'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {a.conclusion}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-600 max-w-xs truncate" title={a.findings}>
                      {a.findings}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => setSelectedAuditForView(a)}
                        className="min-h-[44px] px-3 py-1.5 rounded-lg bg-[#e9f8f0] hover:bg-[#d5f3e2] text-[#087443] font-bold text-xs inline-flex items-center gap-1 cursor-pointer ml-auto"
                      >
                        <Eye className="w-3.5 h-3.5" /> Detail
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    Belum ada riwayat Audit Internal SPJH. Klik "Audit Internal Baru" untuk mengisi form 60 butir evaluasi.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Activity Log Trail */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
        <h2 className="text-base font-extrabold text-slate-800">Audit Trail Aktivitas Sistem</h2>
        {/* Mobile Activity Trail Cards */}
        <div className="md:hidden space-y-2.5">
          {activities.map((act) => (
            <div key={act.id} className="rounded-xl border border-slate-200 bg-[#fbfdfc] p-3.5 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900">{act.action}</span>
                <span className="font-mono text-[10px] text-slate-500 shrink-0">{act.time}</span>
              </div>
              <p className="text-slate-600 leading-relaxed">{act.detail}</p>
            </div>
          ))}
        </div>
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f7faf8] text-[10px] font-extrabold text-[#61736b] uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-3 w-40">Waktu</th>
                <th className="py-3 px-3 w-48">Aktivitas</th>
                <th className="py-3 px-3">Rincian Operasional</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activities.map((act) => (
                <tr key={act.id} className="hover:bg-[#fbfdfc] transition-colors">
                  <td className="py-3 px-3 text-slate-500 font-mono text-[11px]">{act.time}</td>
                  <td className="py-3 px-3 font-bold text-slate-900">{act.action}</td>
                  <td className="py-3 px-3 text-slate-600">{act.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 60 BUTIR AUDIT CHECKLIST */}
      {isModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
          className="fixed inset-0 bg-[#062c1d]/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 z-50 overflow-y-auto animate-in fade-in"
        >
          <div className="w-full max-w-5xl bg-white rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto space-y-6">
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-6 h-6 text-[#087443]" /> Checklist Audit Internal SPJH (60 Butir)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Penyelia Halal — Sistem Jaminan Produk Halal (SJPH) {resolvedCompanyName}
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center cursor-pointer text-sm shrink-0"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-6 text-xs">
              {/* Header Info */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal Audit</label>
                  <input
                    type="date"
                    required
                    value={auditDate}
                    onChange={(e) => setAuditDate(e.target.value)}
                    className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl p-2 text-base sm:text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Auditor (Penyelia Halal)</label>
                  <input
                    type="text"
                    required
                    value={auditorName}
                    onChange={(e) => setAuditorName(e.target.value)}
                    className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl p-2 text-base sm:text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Auditee (Kepala Bagian)</label>
                  <input
                    type="text"
                    required
                    value={auditeeName}
                    onChange={(e) => setAuditeeName(e.target.value)}
                    className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl p-2 text-base sm:text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Unit / Lokasi</label>
                  <input
                    type="text"
                    required
                    value={unitName}
                    onChange={(e) => setUnitName(e.target.value)}
                    className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl p-2 text-base sm:text-xs outline-none"
                  />
                </div>
              </div>

              {/* 60 Questions grouped by Section */}
              <div className="space-y-6">
                {AUDIT_CHECKLIST_SECTIONS.map((section) => (
                  <div key={section.code} className="border border-slate-200 rounded-2xl overflow-hidden">
                    <div className="bg-[#e9f8f0] px-4 py-3 border-b border-[#cbeedc] flex items-center justify-between">
                      <b className="text-sm font-extrabold text-[#087443]">{section.title}</b>
                      <span className="text-[11px] font-bold text-[#087443] bg-white px-2.5 py-0.5 rounded-full">
                        {section.items.length} Pertanyaan
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {section.items.map((item) => {
                        const ans = answers[item.no] || {
                          no: item.no,
                          result: 'Ya',
                          evidence: '',
                          remark: ''
                        };

                        return (
                          <div
                            key={item.no}
                            className="p-3 sm:p-4 hover:bg-slate-50/70 transition-colors grid grid-cols-1 lg:grid-cols-12 gap-3 items-start"
                          >
                            <div className="lg:col-span-1 text-center font-black text-slate-400">
                              #{item.no}
                            </div>
                            <div className="lg:col-span-5 font-semibold text-slate-900 leading-snug">
                              {item.question}
                            </div>

                            {/* Radio Choices */}
                            <div className="lg:col-span-2 flex flex-wrap items-center gap-2">
                              {(['Ya', 'Tidak', 'N/A'] as const).map((opt) => (
                                <label
                                  key={opt}
                                  className="min-h-[44px] px-2 flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer rounded-lg hover:bg-slate-100"
                                >
                                  <input
                                    type="radio"
                                    name={`q-${item.no}`}
                                    value={opt}
                                    checked={ans.result === opt}
                                    onChange={() => handleAnswerChange(item.no, 'result', opt)}
                                    className="accent-[#087443] w-4 h-4"
                                  />
                                  <span>{opt}</span>
                                </label>
                              ))}
                            </div>

                            {/* Evidence & Remarks inputs */}
                            <div className="lg:col-span-2">
                              <input
                                type="text"
                                value={ans.evidence}
                                onChange={(e) =>
                                  handleAnswerChange(item.no, 'evidence', e.target.value)
                                }
                                placeholder="Bukti objektif / SOP..."
                                className="w-full min-h-[44px] bg-white border border-slate-200 rounded-lg p-2 text-base sm:text-xs outline-none"
                              />
                            </div>
                            <div className="lg:col-span-2">
                              <input
                                type="text"
                                value={ans.remark}
                                onChange={(e) =>
                                  handleAnswerChange(item.no, 'remark', e.target.value)
                                }
                                placeholder="Catatan / temuan..."
                                className="w-full min-h-[44px] bg-white border border-slate-200 rounded-lg p-2 text-base sm:text-xs outline-none"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Conclusion & Action Plan */}
              <div className="bg-[#f7faf8] p-5 rounded-2xl border border-slate-200 space-y-4">
                <h3 className="font-extrabold text-sm text-slate-900">
                  Kesimpulan &amp; Rencana Tindak Lanjut
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Status Kesimpulan Akhir
                    </label>
                    <select
                      value={conclusion}
                      onChange={(e) =>
                        setConclusion(
                          e.target.value as 'Memenuhi' | 'Dengan Catatan' | 'Tidak Memenuhi'
                        )
                      }
                      className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs font-bold outline-none text-[#087443]"
                    >
                      <option value="Memenuhi">Memenuhi Kriteria SJPH</option>
                      <option value="Dengan Catatan">Memenuhi Dengan Catatan Korektif</option>
                      <option value="Tidak Memenuhi">Tidak Memenuhi (Butuh Audit Ulang)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Target Penyelesaian (Due Date)
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Ringkasan Temuan Audit
                  </label>
                  <textarea
                    rows={2}
                    value={findings}
                    onChange={(e) => setFindings(e.target.value)}
                    className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Tindakan Koreksi &amp; Perbaikan (Corrective Action)
                  </label>
                  <textarea
                    rows={2}
                    value={correctiveActions}
                    onChange={(e) => setCorrectiveActions(e.target.value)}
                    className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none"
                  />
                </div>
              </div>

              {/* Submit buttons */}
              <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Tutup Form
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold shadow-md cursor-pointer"
                >
                  Simpan Hasil Audit Internal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAIL MODAL FOR SAVED AUDIT */}
      {selectedAuditForView && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedAuditForView(null);
          }}
          className="fixed inset-0 bg-[#062c1d]/75 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
        >
          <div className="w-full max-w-2xl bg-white rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-extrabold text-slate-900">
                Detail Laporan Audit #{selectedAuditForView.id}
              </h2>
              <button
                onClick={() => setSelectedAuditForView(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 text-slate-500 font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl">
              <div>
                <span className="text-slate-400 block text-[10px]">Tanggal:</span>
                <b>{fmtDate(selectedAuditForView.date)}</b>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Hasil:</span>
                <b className="text-[#087443]">{selectedAuditForView.conclusion}</b>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Auditor:</span>
                <span>{selectedAuditForView.auditor}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Auditee:</span>
                <span>{selectedAuditForView.auditee}</span>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-bold text-slate-800">Temuan Audit:</h4>
              <p className="p-3 bg-slate-50 rounded-xl text-slate-700">{selectedAuditForView.findings}</p>
            </div>

            <div className="space-y-2">
              <h4 className="font-bold text-slate-800">Tindakan Perbaikan:</h4>
              <p className="p-3 bg-[#e9f8f0] rounded-xl text-[#087443]">{selectedAuditForView.correctiveActions}</p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3">
              <button
                onClick={() => window.print()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#087443] text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Cetak Lembar Hasil
              </button>
              <button
                onClick={() => setSelectedAuditForView(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
