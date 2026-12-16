import React, { useState, useRef } from 'react';
import {
  Lock,
  Clock,
  ExternalLink,
  Upload,
  CheckCircle2,
  AlertCircle,
  LogOut,
  CreditCard,
  FileImage,
  Trash2,
  ShieldAlert,
  Sparkles,
  RefreshCw
} from 'lucide-react';
import { TokenConfig, TokenPackageId, UserProfile } from '../types';
import {
  DEFAULT_TOKEN_CONFIG,
  isValidHttpUrl,
  submitTokenPaymentProof
} from '../firebase';
import { rupiah } from '../utils/formatters';

interface LockedAccountViewProps {
  userProfile: UserProfile;
  userEmail: string;
  effectiveStatus: 'locked' | 'pending_verification';
  tokenConfig: TokenConfig;
  onLogout: () => void;
}

function formatDateID(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });
}

async function compressPaymentImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar bukti pembayaran.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat diproses. Gunakan JPG, PNG, atau WEBP.'));
      img.onload = () => {
        const maxDim = 1080;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas browser tidak mendukung kompresi gambar.'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        let dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl.length > 720000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.5);
        }
        if (dataUrl.length > 780000) {
          reject(new Error('Ukuran gambar masih terlalu besar. Gunakan foto di bawah 3 MB.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const LockedAccountView: React.FC<LockedAccountViewProps> = ({
  userProfile,
  userEmail,
  effectiveStatus,
  tokenConfig,
  onLogout
}) => {
  const activeConfig: TokenConfig = {
    ...DEFAULT_TOKEN_CONFIG,
    ...tokenConfig
  };

  const [selectedPackage, setSelectedPackage] = useState<TokenPackageId>(
    userProfile.tokenPackage || '90'
  );
  const [paymentReference, setPaymentReference] = useState<string>(
    userProfile.paymentReference || ''
  );
  const [paymentNotes, setPaymentNotes] = useState<string>(
    userProfile.paymentNotes || ''
  );
  const [proofImage, setProofImage] = useState<string>(
    userProfile.paymentProofImage || ''
  );
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isReuploading, setIsReuploading] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const safePurchaseUrl = isValidHttpUrl(activeConfig.purchaseLink)
    ? activeConfig.purchaseLink.trim()
    : '';

  const packages: {
    id: TokenPackageId;
    title: string;
    durationLabel: string;
    price: number;
    badge?: string;
  }[] = [
    {
      id: '30',
      title: 'Paket Bulanan',
      durationLabel: '+30 Hari Aktif',
      price: Number(activeConfig.price30Days || DEFAULT_TOKEN_CONFIG.price30Days || 99000)
    },
    {
      id: '90',
      title: 'Paket Triwulan',
      durationLabel: '+90 Hari Aktif',
      price: Number(activeConfig.price90Days || DEFAULT_TOKEN_CONFIG.price90Days || 249000),
      badge: 'Populer'
    },
    {
      id: '365',
      title: 'Paket Tahunan',
      durationLabel: '+365 Hari Aktif',
      price: Number(activeConfig.price365Days || DEFAULT_TOKEN_CONFIG.price365Days || 799000),
      badge: 'Hemat'
    }
  ];

  const handleImageSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Harap pilih file gambar bukti transfer (JPG, PNG, atau WEBP).');
      return;
    }
    setIsCompressing(true);
    try {
      const compressed = await compressPaymentImage(file);
      setProofImage(compressed);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal memproses gambar bukti pembayaran.');
    } finally {
      setIsCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!proofImage && !paymentReference.trim()) {
      setErrorMsg(
        'Harap unggah gambar bukti pembayaran ATAU masukkan nomor referensi transaksi sebelum mengirim.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await submitTokenPaymentProof(userProfile.uid, {
        tokenPackage: selectedPackage,
        paymentProofImage: proofImage || undefined,
        paymentReference: paymentReference.trim(),
        paymentNotes: paymentNotes.trim()
      });
      setIsReuploading(false);
      setSuccessMsg(
        'Bukti pembayaran berhasil dikirim! Akun Anda kini berstatus Menunggu Verifikasi Admin Pusat.'
      );
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Gagal mengirim bukti pembayaran. Periksa koneksi internet Anda lalu coba lagi.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const showPendingSummary = effectiveStatus === 'pending_verification' && !isReuploading;

  return (
    <div className="min-h-screen bg-linear-to-br from-[#063e28] via-[#085c39] to-[#063a24] py-6 px-3 sm:px-6 flex items-start sm:items-center justify-center">
      <div className="w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-emerald-900/20 overflow-hidden my-auto">
        {/* Top Banner */}
        <div
          className={`px-5 py-5 sm:px-8 sm:py-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            effectiveStatus === 'pending_verification'
              ? 'bg-linear-to-r from-amber-600 to-orange-500'
              : 'bg-linear-to-r from-rose-700 via-rose-600 to-orange-600'
          }`}
        >
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              {effectiveStatus === 'pending_verification' ? (
                <Clock className="w-6 h-6 text-white" />
              ) : (
                <Lock className="w-6 h-6 text-white" />
              )}
            </div>
            <div>
              <span className="inline-block text-[10px] font-black uppercase tracking-widest bg-black/20 px-2.5 py-0.5 rounded-full mb-1">
                {effectiveStatus === 'pending_verification'
                  ? 'Status: Menunggu Verifikasi Admin'
                  : 'Status: Akun Terkunci'}
              </span>
              <h1 className="text-lg sm:text-2xl font-black tracking-tight">
                {effectiveStatus === 'pending_verification'
                  ? 'Pembayaran Token Sedang Diverifikasi'
                  : 'Masa Aktif Habis / Akun Terkunci'}
              </h1>
              <p className="text-xs sm:text-sm text-white/90 mt-1">
                {effectiveStatus === 'pending_verification'
                  ? 'Terima kasih! Bukti pembayaran Anda telah kami terima dan menunggu aktivasi Admin Pusat.'
                  : 'Masa uji coba gratis 90 hari atau masa aktif token usaha Anda telah berakhir.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shrink-0 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Akun</span>
          </button>
        </div>

        <div className="p-5 sm:p-8 space-y-6">
          {/* Account Info Card */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 rounded-2xl p-4 border border-slate-200 text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Nama Usaha</span>
              <span className="font-extrabold text-slate-900">{userProfile.businessName || '-'}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Email Akun</span>
              <span className="font-bold text-slate-700 break-all">{userProfile.email || userEmail}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Masa Aktif Berakhir</span>
              <span className="font-extrabold text-rose-600">{formatDateID(userProfile.expiredAt)}</span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-semibold flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {showPendingSummary ? (
            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="space-y-1 text-xs">
                  <h2 className="text-sm font-black text-slate-900">
                    Bukti Pembayaran Berhasil Dikirim
                  </h2>
                  <p className="text-slate-600 leading-relaxed">
                    Admin Pusat MinSora akan memverifikasi transaksi Anda. Setelah tombol <b>Verifikasi &amp; Aktifkan</b> ditekan oleh Admin, halaman ERP Anda akan otomatis terbuka kembali secara realtime.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white rounded-xl p-3.5 border border-amber-200/80 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Paket Dipilih</span>
                  <span className="font-extrabold text-[#087443]">
                    +{userProfile.tokenPackage || '90'} Hari Aktif
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Nomor Referensi</span>
                  <span className="font-mono font-bold text-slate-800">
                    {userProfile.paymentReference || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Waktu Kirim</span>
                  <span className="font-semibold text-slate-700">
                    {formatDateID(userProfile.paymentSubmittedAt)}
                  </span>
                </div>
              </div>

              {userProfile.paymentProofImage && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-600 block">
                    Pratinjau Bukti Pembayaran Terkirim:
                  </span>
                  <img
                    src={userProfile.paymentProofImage}
                    alt="Bukti pembayaran token"
                    className="max-h-60 rounded-xl border border-amber-200 bg-white object-contain p-1"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setIsReuploading(true)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-amber-100/60 border border-amber-300 text-amber-900 font-bold text-xs flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Perbarui / Unggah Ulang Bukti</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Purchase Info & External Link */}
              <div className="bg-[#f7faf8] border border-[#cbeedc] rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex items-start justify-between gap-3 flex-col sm:flex-row sm:items-center">
                  <div className="flex items-center gap-2.5">
                    <CreditCard className="w-5 h-5 text-[#087443] shrink-0" />
                    <div>
                      <h2 className="text-sm font-black text-slate-900">
                        Informasi Pembelian Token Aktivasi
                      </h2>
                      <p className="text-xs text-slate-600">
                        Lakukan pembelian token berbayar untuk mengaktifkan kembali seluruh fitur MinSora ERP.
                      </p>
                    </div>
                  </div>
                  {safePurchaseUrl && (
                    <a
                      href={safePurchaseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#f47b20] hover:bg-[#e06912] text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm shrink-0 transition-colors"
                    >
                      <span>Buka Link Pembelian Token</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>

                {activeConfig.paymentInstructions && (
                  <div className="bg-white rounded-xl p-3.5 border border-emerald-100 text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                    {activeConfig.paymentInstructions}
                  </div>
                )}
              </div>

              {/* Payment Proof Submission Form */}
              <form onSubmit={handleSubmitProof} className="space-y-5">
                <div>
                  <label className="text-xs font-extrabold text-slate-800 block mb-2.5">
                    1. Pilih Paket Token Aktivasi
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {packages.map((pkg) => {
                      const active = selectedPackage === pkg.id;
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => setSelectedPackage(pkg.id)}
                          className={`min-h-[44px] text-left p-4 rounded-2xl border-2 transition-all cursor-pointer relative ${
                            active
                              ? 'border-[#087443] bg-[#e9f8f0] shadow-xs'
                              : 'border-slate-200 bg-white hover:border-emerald-300'
                          }`}
                        >
                          {pkg.badge && (
                            <span className="absolute top-2.5 right-2.5 text-[10px] font-black px-2 py-0.5 rounded-full bg-[#f47b20] text-white">
                              {pkg.badge}
                            </span>
                          )}
                          <span className="text-[11px] font-bold text-slate-500 block">
                            {pkg.title}
                          </span>
                          <span className="text-sm font-black text-slate-900 block mt-0.5">
                            {pkg.durationLabel}
                          </span>
                          <span className="text-base font-black text-[#087443] block mt-1.5 tabular-nums">
                            {rupiah(pkg.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="payment-ref"
                      className="text-xs font-extrabold text-slate-800 block mb-1.5"
                    >
                      2. Nomor Referensi / Kode Pembayaran
                    </label>
                    <input
                      id="payment-ref"
                      type="text"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder="Contoh: TRF-20261130-8812"
                      maxLength={140}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-xs text-slate-900 focus:border-[#087443] focus:ring-3 focus:ring-[#087443]/15 outline-none"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Masukkan kode transaksi / nama pengirim rekening Anda.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="payment-notes"
                      className="text-xs font-extrabold text-slate-800 block mb-1.5"
                    >
                      Catatan Tambahan (Opsional)
                    </label>
                    <input
                      id="payment-notes"
                      type="text"
                      value={paymentNotes}
                      onChange={(e) => setPaymentNotes(e.target.value)}
                      placeholder="Contoh: Transfer via BCA a.n. Budi"
                      maxLength={400}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-xs text-slate-900 focus:border-[#087443] focus:ring-3 focus:ring-[#087443]/15 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-extrabold text-slate-800 block mb-1.5">
                    3. Unggah Gambar Bukti Pembayaran (Struk / Screenshot Transfer)
                  </label>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png, image/jpeg, image/jpg, image/webp"
                    onChange={handleImageSelected}
                    className="hidden"
                  />

                  {proofImage ? (
                    <div className="p-3.5 rounded-2xl border border-emerald-200 bg-[#f7faf8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="w-20 h-20 rounded-xl border border-slate-200 bg-white overflow-hidden shrink-0 flex items-center justify-center p-1">
                          <img
                            src={proofImage}
                            alt="Pratinjau bukti pembayaran"
                            className="max-w-full max-h-full w-auto h-auto object-contain block"
                          />
                        </div>
                        <div className="text-xs space-y-1">
                          <span className="font-extrabold text-[#087443] flex items-center gap-1.5">
                            <FileImage className="w-4 h-4" /> Gambar Bukti Siap Dikirim
                          </span>
                          <p className="text-slate-500 text-[11px]">
                            Otomatis terkompresi agar cepat diverifikasi oleh Admin Pusat.
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-xs cursor-pointer hover:bg-slate-50"
                        >
                          Ganti Gambar
                        </button>
                        <button
                          type="button"
                          onClick={() => setProofImage('')}
                          aria-label="Hapus bukti gambar"
                          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer hover:bg-rose-100"
                        >
                          <Trash2 className="w-4 h-4" /> Hapus
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isCompressing}
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full min-h-[110px] rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#087443] bg-slate-50 hover:bg-[#f7faf8] p-4 flex flex-col items-center justify-center gap-2 text-center transition-colors cursor-pointer"
                    >
                      <Upload className="w-6 h-6 text-[#087443]" />
                      <span className="text-xs font-extrabold text-slate-800">
                        {isCompressing
                          ? 'Mengompresi gambar bukti pembayaran...'
                          : 'Klik untuk Pilih / Foto Bukti Pembayaran'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Format JPG, PNG, atau WEBP (otomatis dikompresi)
                      </span>
                    </button>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Seluruh data usaha Anda tetap aman dan tidak terhapus saat akun terkunci.</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isReuploading && (
                      <button
                        type="button"
                        onClick={() => setIsReuploading(false)}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                      >
                        Batal
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={isSubmitting || isCompressing}
                      className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-extrabold text-xs shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      {isSubmitting ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Mengirim Bukti...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Kirim Bukti &amp; Ajukan Verifikasi</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
