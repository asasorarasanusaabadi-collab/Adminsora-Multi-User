import React, { useState, useEffect, useRef } from 'react';
import { CompanyProfile, TokenConfig, UserProfile } from '../types';
import {
  firebaseProjectInfo,
  changeUserPassword,
  isEmailPasswordAccount,
  DEFAULT_TOKEN_CONFIG,
  isValidHttpUrl
} from '../firebase';
import {
  Save,
  RotateCcw,
  Download,
  Upload,
  ShieldCheck,
  CheckCircle2,
  Image as ImageIcon,
  Trash2,
  AlertCircle,
  RefreshCw,
  FileCheck,
  Cloud,
  User,
  Building2,
  Mail,
  LogOut,
  KeyRound,
  Eye,
  EyeOff,
  Link2,
  CreditCard,
  Palette
} from 'lucide-react';
import { DESIGN_STYLE_OPTIONS, useTheme } from '../context/ThemeContext';

interface SettingsViewProps {
  profile: CompanyProfile;
  onUpdateProfile: (newProfile: CompanyProfile) => void;
  onExportFullBackup: () => void;
  onImportFullBackup: (jsonString: string) => void;
  onResetFactory: () => void;
  onClearAllDummyData?: () => void | Promise<void>;
  syncStatus?: 'connected' | 'syncing' | 'offline' | 'error';
  onSyncAllToCloud?: () => Promise<void>;
  userProfile?: UserProfile | null;
  userEmail?: string;
  onUpdateUserProfile?: (ownerName: string, businessName: string) => Promise<void>;
  onLogout?: () => void;
  isSuperAdmin?: boolean;
  tokenConfig?: TokenConfig;
  onSaveTokenConfig?: (config: TokenConfig) => Promise<void>;
}

function getLogoInitials(name?: string): string {
  const clean = (name || 'MS')
    .replace(/^(PT\.?|CV\.?|UD\.?|KOPERASI|TOKO)\s+/i, '')
    .trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  onUpdateProfile,
  onExportFullBackup,
  onImportFullBackup,
  onResetFactory,
  onClearAllDummyData,
  syncStatus = 'connected',
  onSyncAllToCloud,
  userProfile,
  userEmail,
  onUpdateUserProfile,
  onLogout,
  isSuperAdmin = false,
  tokenConfig,
  onSaveTokenConfig
}) => {
  const { settings: themeSettings, resolvedDark, activeBrandHex, openStudio } = useTheme();
  const [formData, setFormData] = useState<CompanyProfile>({ ...profile });
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [syncSuccessMsg, setSyncSuccessMsg] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDraggingLogo, setIsDraggingLogo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const quickLogoInputRef = useRef<HTMLInputElement>(null);

  // Account Profile State (Firebase Auth + users/{uid})
  const [ownerNameInput, setOwnerNameInput] = useState(userProfile?.ownerName || '');
  const [businessNameInput, setBusinessNameInput] = useState(userProfile?.businessName || profile.name || '');
  const [accountSuccessMsg, setAccountSuccessMsg] = useState<string | null>(null);
  const [accountErrorMsg, setAccountErrorMsg] = useState<string | null>(null);
  const [isSavingAccount, setIsSavingAccount] = useState(false);

  // Super Admin Token Link & Pricing Configuration
  const [tokenForm, setTokenForm] = useState<TokenConfig>({
    ...DEFAULT_TOKEN_CONFIG,
    ...tokenConfig
  });
  const [isSavingTokenConfig, setIsSavingTokenConfig] = useState(false);
  const [tokenConfigSuccess, setTokenConfigSuccess] = useState<string | null>(null);
  const [tokenConfigError, setTokenConfigError] = useState<string | null>(null);

  // Change Password State (never persisted locally or in Firestore; sent directly to Firebase Auth)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPassFields, setShowPassFields] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordSuccessMsg, setPasswordSuccessMsg] = useState<string | null>(null);
  const [passwordErrorMsg, setPasswordErrorMsg] = useState<string | null>(null);
  const canChangePassword = isEmailPasswordAccount();

  useEffect(() => {
    setOwnerNameInput(userProfile?.ownerName || '');
    setBusinessNameInput(userProfile?.businessName || profile.name || '');
  }, [userProfile, profile.name]);

  useEffect(() => {
    if (tokenConfig) {
      setTokenForm({
        ...DEFAULT_TOKEN_CONFIG,
        ...tokenConfig
      });
    }
  }, [tokenConfig]);

  useEffect(() => {
    setFormData({ ...profile });
  }, [profile]);

  const resolvedBusinessName = formData.name?.trim() || userProfile?.businessName?.trim() || 'Usaha Saya';
  const activeEmail = userProfile?.email || userEmail || '-';
  const logoInitials = getLogoInitials(resolvedBusinessName);

  const handleSaveAccountProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountErrorMsg(null);
    setAccountSuccessMsg(null);

    const cleanOwner = ownerNameInput.trim();
    const cleanBusiness = businessNameInput.trim();
    if (!cleanOwner) {
      setAccountErrorMsg('Nama Pemilik tidak boleh kosong.');
      return;
    }
    if (!cleanBusiness) {
      setAccountErrorMsg('Nama Usaha tidak boleh kosong.');
      return;
    }

    setIsSavingAccount(true);
    try {
      if (onUpdateUserProfile) {
        await onUpdateUserProfile(cleanOwner, cleanBusiness);
      }
      setAccountSuccessMsg('Profil pemilik & nama usaha berhasil diperbarui!');
      setTimeout(() => setAccountSuccessMsg(null), 4500);
    } catch (err) {
      console.error(err);
      setAccountErrorMsg('Gagal menyimpan profil akun ke Cloud Firestore. Silakan coba lagi.');
    } finally {
      setIsSavingAccount(false);
    }
  };

  const handleChange = (field: keyof CompanyProfile, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMessage(null);

    if (!formData.name.trim()) {
      setErrorMessage('Nama Perusahaan / Usaha wajib diisi.');
      return;
    }

    setIsSaving(true);
    try {
      onUpdateProfile(formData);
      setIsSaving(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      setIsSaving(false);
      setErrorMessage('Terjadi kesalahan saat menyimpan pengaturan. Silakan coba lagi.');
      console.error(err);
    }
  };

  const processLogoFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMessage('Format file tidak didukung. Harap unggah gambar format PNG, JPG, JPEG, SVG, atau WebP.');
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      setErrorMessage('Ukuran file logo terlalu besar. Maksimal ukuran file adalah 4MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (!dataUrl) return;

      // SVG images stay vector; ensure length fits Firestore rules (< 800,000 chars)
      if (file.type === 'image/svg+xml') {
        if (dataUrl.length > 750000) {
          setErrorMessage('Ukuran file SVG melebihi batas penyimpanan Cloud (maks. ~750KB).');
          return;
        }
        setFormData((prev) => ({ ...prev, logoUrl: dataUrl }));
        setErrorMessage(null);
        return;
      }

      // Compress/resize raster logos (PNG/JPG/WebP) to max 512px so DataURL fits Firestore safely
      const img = new Image();
      img.onload = () => {
        const maxDim = 512;
        let w = img.width || maxDim;
        let h = img.height || maxDim;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setFormData((prev) => ({ ...prev, logoUrl: dataUrl }));
          setErrorMessage(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        let compressed = canvas.toDataURL('image/png');
        if (compressed.length > 700000) {
          compressed = canvas.toDataURL('image/jpeg', 0.86);
        }
        if (compressed.length > 780000) {
          setErrorMessage('Ukuran logo masih terlalu besar untuk Cloud Firestore. Gunakan gambar dengan resolusi lebih kecil.');
          return;
        }
        setFormData((prev) => ({ ...prev, logoUrl: compressed }));
        setErrorMessage(null);
      };
      img.onerror = () => {
        setErrorMessage('Gagal membaca file gambar logo. Coba gunakan file PNG atau JPG lain.');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordErrorMsg(null);
    setPasswordSuccessMsg(null);

    if (!currentPassword) {
      setPasswordErrorMsg('Masukkan password saat ini untuk verifikasi.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setPasswordErrorMsg('Password baru minimal 8 karakter dan wajib menggabungkan huruf serta angka.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordErrorMsg('Konfirmasi password baru tidak cocok.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      await changeUserPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordSuccessMsg('Password akun berhasil diperbarui secara aman di Firebase Authentication!');
      setTimeout(() => setPasswordSuccessMsg(null), 5000);
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setPasswordErrorMsg('Password saat ini salah. Silakan periksa kembali.');
      } else if (code === 'auth/weak-password') {
        setPasswordErrorMsg('Password baru terlalu lemah. Gunakan minimal 8 karakter huruf & angka.');
      } else if (code === 'auth/too-many-requests') {
        setPasswordErrorMsg('Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.');
      } else {
        setPasswordErrorMsg(err?.message || 'Gagal memperbarui password. Silakan coba lagi.');
      }
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processLogoFile(file);
    }
    e.target.value = '';
  };

  const handleLogoDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingLogo(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processLogoFile(file);
    }
  };

  const handleRemoveLogo = () => {
    if (window.confirm('Apakah Anda yakin ingin menghapus logo kustom dan kembali ke logo standar MinSora?')) {
      setFormData((prev) => {
        const next = { ...prev };
        delete next.logoUrl;
        return next;
      });
    }
  };

  const handleDownloadLogoOnly = () => {
    if (!formData.logoUrl) {
      setErrorMessage('Belum ada logo kustom yang diunggah. Sistem sedang menggunakan inisial default.');
      return;
    }
    const safeFileName = resolvedBusinessName.replace(/[^a-zA-Z0-9_-]/g, '_');
    const a = document.createElement('a');
    a.href = formData.logoUrl;
    a.download = `Logo_${safeFileName}_${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
  };

  const handleFileRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        onImportFullBackup(content);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      {saveSuccess && (
        <div className="fixed top-20 right-6 z-50 animate-bounce p-4 rounded-2xl bg-[#087443] text-white shadow-2xl flex items-center gap-3 border border-emerald-400">
          <CheckCircle2 className="w-5 h-5 text-emerald-200 shrink-0" />
          <div>
            <div className="font-black text-xs sm:text-sm">Pengaturan Berhasil Disimpan!</div>
            <div className="text-[11px] text-emerald-100">Profil perusahaan, logo, dan SJPH telah tersimpan di sistem.</div>
          </div>
          <button
            type="button"
            onClick={() => setSaveSuccess(false)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center ml-1 text-xs font-bold text-emerald-200 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header with Quick Save Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>⚙️</span> Pengaturan Sistem &amp; Profil Usaha
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Identitas usaha {resolvedBusinessName}, logo merek, Kebijakan Halal, data Penyelia Halal, dan pencadangan data sistem.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleSave()}
          disabled={isSaving}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs shadow-sm flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50 self-start sm:self-auto"
        >
          {isSaving ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" /> Menyimpan...
            </>
          ) : (
            <>
              <Save className="w-4 h-4" /> Simpan Pengaturan
            </>
          )}
        </button>
      </div>

      {saveSuccess && (
        <div className="p-4 rounded-2xl bg-[#e9f8f0] text-[#087443] border border-[#a3e3be] flex items-center justify-between gap-3 text-xs font-bold shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-[#087443] shrink-0" />
            <span>Profil usaha, identitas legalitas, logo, dan Kebijakan Halal berhasil diperbarui dan disimpan.</span>
          </div>
          <span className="text-[10px] text-emerald-700 bg-white px-2 py-0.5 rounded-md border border-emerald-200">
            Tersinkronisasi
          </span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-2 text-xs font-bold shadow-xs">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Kustomisasi Tampilan & Desain Studio Card */}
      <div className="minsora-card p-5 sm:p-6 border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div
            style={{
              backgroundColor: 'var(--brand-soft)',
              color: 'var(--brand-on-soft)',
              borderColor: 'var(--brand-soft-border)'
            }}
            className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0"
          >
            <Palette className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
              Kustomisasi Tampilan &amp; Desain
              <span
                style={{
                  backgroundColor: 'var(--brand-soft)',
                  color: 'var(--brand-on-soft)',
                  borderColor: 'var(--brand-soft-border)'
                }}
                className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
              >
                {DESIGN_STYLE_OPTIONS.find((d) => d.id === themeSettings.designStyle)?.name}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
              <span>
                Mode: <b className="text-slate-700 dark:text-slate-200">{themeSettings.mode === 'auto' ? `Ikuti Sistem (${resolvedDark ? 'Gelap' : 'Terang'})` : resolvedDark ? 'Gelap' : 'Terang'}</b>
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                Aksen:
                <span
                  className="inline-block w-3 h-3 rounded-full border border-black/15"
                  style={{ backgroundColor: activeBrandHex }}
                />
                <b className="font-mono text-slate-700 dark:text-slate-200">{activeBrandHex.toUpperCase()}</b>
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openStudio}
          style={{
            backgroundColor: 'var(--brand-primary)',
            color: 'var(--brand-contrast)'
          }}
          className="min-h-[44px] px-5 py-2.5 rounded-xl font-bold text-xs shadow-xs flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-90 shrink-0"
        >
          <Palette className="w-4 h-4" />
          <span>Buka Studio Tampilan</span>
        </button>
      </div>

      {/* Main Settings Form */}
      <form onSubmit={handleSave} className="space-y-6 text-xs">
        {/* LOGO RESMI PERUSAHAAN */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-[#087443]" /> Logo Resmi Usaha &amp; Brand MinSora
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Logo ini ditampilkan pada Sidebar menu navigasi, Topbar, Invoice, serta dicetak resmi pada Formulir HPP (PDF).
              </p>
            </div>
            {formData.logoUrl && (
              <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                <FileCheck className="w-3.5 h-3.5" /> Logo Kustom Aktif
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            <div className="lg:col-span-5 space-y-3">
              <span className="block font-bold text-slate-700 text-xs">Pratinjau Tampilan Logo:</span>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-[#f8faf9] border border-slate-200 text-center flex flex-col items-center justify-center min-h-[140px]">
                  <div className="w-16 h-16 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center justify-center overflow-hidden p-1.5 mb-2">
                    {formData.logoUrl ? (
                      <img
                        src={formData.logoUrl}
                        alt="Preview Logo Light"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-[#087443] font-black text-xl tracking-wider">{logoInitials}</span>
                    )}
                  </div>
                  <span className="text-[10px] font-bold text-slate-600">Latar Terang (Kop PDF)</span>
                  <span className="text-[9px] text-slate-400 truncate max-w-full">{resolvedBusinessName}</span>
                </div>

                <div className="p-4 rounded-2xl bg-[#063e28] border border-[#0b5437] text-center flex flex-col items-center justify-center min-h-[140px]">
                  <div className="w-16 h-16 rounded-xl bg-white shadow-md flex items-center justify-center overflow-hidden p-1.5 mb-2">
                    {formData.logoUrl ? (
                      <img
                        src={formData.logoUrl}
                        alt="Preview Logo Dark"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-[#087443] font-black text-xl tracking-wider">{logoInitials}</span>
                    )}
                  </div>
                  <span className="text-[10px] font-bold text-emerald-100">Latar Gelap (Sidebar)</span>
                  <span className="text-[9px] text-emerald-300">MinSora Navigation</span>
                </div>
              </div>

              {formData.logoUrl && (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleDownloadLogoOnly}
                    className="min-h-[44px] flex-1 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Unduh File Logo
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    className="min-h-[44px] py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    title="Hapus logo kustom"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Hapus
                  </button>
                </div>
              )}
            </div>

            <div className="lg:col-span-7">
              <span className="block font-bold text-slate-700 text-xs mb-2">Unggah File Logo Baru:</span>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingLogo(true);
                }}
                onDragLeave={() => setIsDraggingLogo(false)}
                onDrop={handleLogoDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`p-6 border-2 border-dashed rounded-2xl text-center cursor-pointer transition-all flex flex-col items-center justify-center min-h-[150px] ${
                  isDraggingLogo
                    ? 'border-[#087443] bg-[#e9f8f0]'
                    : 'border-slate-300 hover:border-[#087443] hover:bg-[#fbfdfc] bg-[#fbfdfc]'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-[#e9f8f0] text-[#087443] flex items-center justify-center mb-3">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="font-bold text-slate-800 text-xs sm:text-sm">
                  Tarik &amp; Lepaskan file logo ke sini, atau <span className="text-[#087443] underline">Pilih File</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 max-w-sm">
                  Format didukung: <strong>PNG (disarankan transparan), JPG, JPEG, SVG, WebP</strong>. Maksimal 4MB.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png, image/jpeg, image/jpg, image/svg+xml, image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Company Profile & Legal */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-4">
          <h2 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#087443]" /> Identitas Legalitas &amp; Sertifikat Halal
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nama Perusahaan / Usaha *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nomor Induk Berusaha (NIB)</label>
              <input
                type="text"
                inputMode="numeric"
                value={formData.nib}
                onChange={(e) => handleChange('nib', e.target.value)}
                className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">NPWP Wajib Pajak (16/15 Digit)</label>
              <input
                type="text"
                inputMode="numeric"
                value={formData.npwp || ''}
                placeholder="01.234.567.8-012.000"
                onChange={(e) => handleChange('npwp', e.target.value)}
                className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Kategori Wajib Pajak (PPh Final PP 20/2026)</label>
              <select
                value={formData.taxpayerType || 'Badan'}
                onChange={(e) => handleChange('taxpayerType', e.target.value as 'Orang Pribadi' | 'Badan')}
                className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-semibold"
              >
                <option value="Badan">Wajib Pajak Badan (PT / CV / Koperasi - 0.5% dari rupiah pertama)</option>
                <option value="Orang Pribadi">Wajib Pajak Orang Pribadi (0.5% Berlaku Selamanya &amp; Bebas s/d Rp 500 Jt)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">No. Ketetapan Halal (KH MUI / BPJPH)</label>
              <input
                type="text"
                value={formData.khNumber}
                onChange={(e) => handleChange('khNumber', e.target.value)}
                className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">No. Sertifikat Halal (ID BPJPH)</label>
              <input
                type="text"
                value={formData.certNumber}
                onChange={(e) => handleChange('certNumber', e.target.value)}
                className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Masa Berlaku Sertifikat Halal</label>
              <input
                type="date"
                value={formData.validUntil}
                onChange={(e) => handleChange('validUntil', e.target.value)}
                className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nama Penyelia Halal Resmi</label>
              <input
                type="text"
                value={formData.halalSupervisor}
                onChange={(e) => handleChange('halalSupervisor', e.target.value)}
                className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Alamat Fasilitas Dapur / Kantor</label>
              <input
                type="text"
                value={formData.address}
                onChange={(e) => handleChange('address', e.target.value)}
                className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nomor Telepon / WhatsApp Resmi</label>
              <input
                type="text"
                inputMode="numeric"
                value={formData.phone || ''}
                onChange={(e) => handleChange('phone', e.target.value)}
                placeholder="(021) 5890-2345 / 0812-9876-5432"
                className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nama Bank Pembayaran (Invoice)</label>
              <input
                type="text"
                value={formData.bankName || ''}
                onChange={(e) => handleChange('bankName', e.target.value)}
                placeholder="Bank Central Asia (BCA)"
                className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443]"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nomor Rekening Bank (Invoice)</label>
              <input
                type="text"
                inputMode="numeric"
                value={formData.bankAccountNo || ''}
                onChange={(e) => handleChange('bankAccountNo', e.target.value)}
                placeholder="8830-1928-33"
                className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Kode SWIFT / BIC (Invoice)</label>
              <input
                type="text"
                value={formData.bankSwift || ''}
                onChange={(e) => handleChange('bankSwift', e.target.value)}
                placeholder="CENAIDJA"
                className="w-full min-h-[44px] bg-[#fbfdfc] border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs outline-none focus:border-[#087443] font-mono"
              />
            </div>
          </div>
        </div>

        {/* Halal Policy Statement */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-3">
          <h2 className="text-base font-extrabold text-slate-800">
            Kebijakan Halal Perusahaan (Sesuai SJPH)
          </h2>
          <p className="text-xs text-slate-500">
            Pernyataan komitmen halal yang ditandatangani pimpinan dan dipublikasikan kepada seluruh karyawan dan pelanggan.
          </p>
          <textarea
            rows={4}
            value={formData.halalPolicy}
            onChange={(e) => handleChange('halalPolicy', e.target.value)}
            className="w-full bg-[#fbfdfc] border border-slate-200 rounded-xl p-3 text-base sm:text-xs outline-none focus:border-[#087443] leading-relaxed text-slate-800"
          />
        </div>

        {/* Main Save Action Button */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            {saveSuccess ? (
              <span className="text-[#087443] font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#087443]" /> Pengaturan berhasil disimpan ke akun Cloud Anda!
              </span>
            ) : (
              <span>Pastikan semua perubahan data legalitas dan logo telah dicek sebelum disimpan.</span>
            )}
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full sm:w-auto min-h-[44px] px-8 py-3 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-black text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" /> Menyimpan...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" /> Simpan Perubahan Pengaturan
              </>
            )}
          </button>
        </div>
      </form>

      {/* FIREBASE MULTI-TENANT USER PROFILE MANAGEMENT */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#e9f8f0] text-[#087443] border border-[#cbeedc] flex items-center justify-center shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                Profil Akun Pemilik &amp; Identitas Usaha (Multi-Tenant)
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  Firebase Auth
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                Kelola Nama Pemilik dan Nama Usaha pada akun terdaftar Anda. Data akun Anda terisolasi sepenuhnya.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-mono font-bold text-xs border border-slate-200 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#087443]" /> {activeEmail}
            </span>
          </div>
        </div>

        {accountSuccessMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{accountSuccessMsg}</span>
          </div>
        )}

        {accountErrorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{accountErrorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSaveAccountProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Email Terdaftar
              </label>
              <div className="relative">
                <input
                  type="email"
                  readOnly
                  value={activeEmail}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 pr-9 text-base sm:text-xs text-slate-600 font-mono outline-none cursor-not-allowed"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
              </div>
              <span className="text-[10px] text-slate-400 mt-1 block">
                Identitas login utama Firebase Authentication
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Pemilik <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="settings-account-owner"
                  type="text"
                  value={ownerNameInput}
                  onChange={(e) => setOwnerNameInput(e.target.value)}
                  placeholder="Nama Pemilik Usaha"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 pr-9 text-base sm:text-xs text-slate-900 focus:bg-white focus:border-[#087443] focus:ring-2 focus:ring-[#087443]/15 outline-none font-medium"
                />
                <User className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
              </div>
              <span className="text-[10px] text-slate-400 mt-1 block">
                Ditampilkan pada header pengguna atas
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Usaha <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="settings-account-business"
                  type="text"
                  value={businessNameInput}
                  onChange={(e) => setBusinessNameInput(e.target.value)}
                  placeholder="Nama Usaha Anda"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 pr-9 text-base sm:text-xs text-slate-900 focus:bg-white focus:border-[#087443] focus:ring-2 focus:ring-[#087443]/15 outline-none font-bold"
                />
                <Building2 className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
              </div>
              <span className="text-[10px] text-slate-400 mt-1 block">
                Otomatis tampil di Header, Sidebar &amp; Label Cetak
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-[11px] text-slate-400">
              Profil akun disimpan di koleksi <code className="font-mono">users/{userProfile?.uid || 'uid'}</code>.
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Keluar dari akun ini dan kembali ke halaman Login?')) {
                      onLogout();
                    }
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-600" /> Keluar Akun
                </button>
              )}

              <button
                id="settings-save-account-btn"
                type="submit"
                disabled={isSavingAccount}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
              >
                {isSavingAccount ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Menyimpan...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" /> Simpan Profil Akun
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Change Password & Account Security */}
        <div className="pt-5 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#087443]" />
              <h3 className="text-sm font-extrabold text-slate-800">
                Keamanan Password Akun
              </h3>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              Dienkripsi &amp; Dikelola oleh Firebase Auth (Tidak disimpan di browser/database)
            </span>
          </div>

          {!canChangePassword ? (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              Akun ini masuk menggunakan <strong>Google Sign-In</strong>. Pengaturan password dikelola langsung melalui keamanan Akun Google Anda.
            </div>
          ) : (
            <form onSubmit={handleChangePasswordSubmit} className="space-y-3 bg-slate-50/70 p-4 rounded-xl border border-slate-200/80">
              {passwordSuccessMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{passwordSuccessMsg}</span>
                </div>
              )}
              {passwordErrorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{passwordErrorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Password Saat Ini</label>
                  <input
                    type={showPassFields ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Password lama"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Password Baru</label>
                  <input
                    type={showPassFields ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min. 8 karakter (huruf & angka)"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Konfirmasi Password Baru</label>
                  <input
                    type={showPassFields ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Ulangi password baru"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-base sm:text-xs outline-none focus:border-[#087443]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPassFields((prev) => !prev)}
                  className="min-h-[44px] px-2 text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1.5 cursor-pointer"
                >
                  {showPassFields ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  {showPassFields ? 'Sembunyikan Password' : 'Tampilkan Password'}
                </button>

                <button
                  type="submit"
                  disabled={isUpdatingPassword}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                >
                  {isUpdatingPassword ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Memperbarui...
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-3.5 h-3.5" /> Perbarui Password
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Backup & Restore Data */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-5">
        <div>
          <h2 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <span>💾</span> Cadangkan &amp; Pulihkan Data Usaha (Backup / Restore)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Simpan seluruh database usaha Anda (produk, bahan baku, batch produksi, pembelian, penjualan, HPP, profil usaha, logo, dan checklist audit) dalam file JSON aman.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#f7faf8] border border-[#cbeedc] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <span className="font-bold text-slate-800 block">Pencadangan Khusus Logo Usaha</span>
            <span className="text-slate-500 text-[11px]">
              {formData.logoUrl
                ? 'Logo kustom telah aktif dan otomatis tersimpan dalam cadangan JSON lengkap.'
                : 'Saat ini menggunakan inisial usaha bawaan MinSora.'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {formData.logoUrl && (
              <button
                type="button"
                onClick={handleDownloadLogoOnly}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Download className="w-3.5 h-3.5 text-[#087443]" /> Unduh Logo Saja
              </button>
            )}
            <button
              type="button"
              onClick={() => quickLogoInputRef.current?.click()}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#e9f8f0] border border-[#cbeedc] hover:bg-[#d8f2e4] text-[#087443] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> Restore Logo dari File
            </button>
            <input
              ref={quickLogoInputRef}
              type="file"
              accept="image/png, image/jpeg, image/jpg, image/svg+xml, image/webp"
              onChange={handleLogoUpload}
              className="hidden"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onExportFullBackup}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Download Backup Lengkap (.JSON)
          </button>

          <label className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#e9f8f0] hover:bg-[#d8f2e4] text-[#087443] font-bold text-xs border border-[#cbeedc] flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-4 h-4" /> Restore dari File JSON
            <input
              type="file"
              accept=".json"
              onChange={handleFileRestore}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={onResetFactory}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer sm:ml-auto"
          >
            <RotateCcw className="w-4 h-4" /> Reset ke Bawaan
          </button>

          {onClearAllDummyData && (
            <button
              type="button"
              onClick={onClearAllDummyData}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer border border-rose-200 transition-colors shadow-2xs"
            >
              <Trash2 className="w-4 h-4 text-rose-600" /> Kosongkan Semua Data Akun
            </button>
          )}
        </div>
      </div>

      {/* Cloud Database (Firebase Firestore) Card */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#e9f8f0] text-[#087443] border border-[#cbeedc] flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                Cloud Database Persistence
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  Google Firebase Firestore
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                Penyimpanan awan terisolasi per pengguna &amp; sinkronisasi realtime untuk {resolvedBusinessName}.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              {syncStatus !== 'offline' && syncStatus !== 'error' && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              )}
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                  syncStatus === 'offline' || syncStatus === 'error' ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
              ></span>
            </span>
            <span
              className={`text-xs font-bold ${
                syncStatus === 'offline' || syncStatus === 'error' ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {syncStatus === 'syncing'
                ? 'Menyinkronkan...'
                : syncStatus === 'offline' || syncStatus === 'error'
                ? 'Mode Offline (Cache Lokal)'
                : 'Terhubung & Aktif'}
            </span>
          </div>
        </div>

        {syncSuccessMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{syncSuccessMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <span className="text-slate-400 block font-medium">Project ID:</span>
            <span className="font-mono font-bold text-slate-800 text-[11px] break-all">
              {firebaseProjectInfo.projectId}
            </span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <span className="text-slate-400 block font-medium">Database ID:</span>
            <span className="font-mono font-bold text-slate-800 text-[11px] break-all">
              {firebaseProjectInfo.databaseId}
            </span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <span className="text-slate-400 block font-medium">Mode Sinkronisasi:</span>
            <span className="font-bold text-[#087443] block">
              Multi-Tenant Realtime Listener (userId Filtered)
            </span>
          </div>
        </div>

        {onSyncAllToCloud && (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-slate-500">
              Seluruh perubahan data master, formula, batch produksi, stok bahan, dan keuangan disimpan otomatis dengan <code className="font-mono">userId</code> akun Anda.
            </span>
            <button
              type="button"
              disabled={syncingCloud}
              onClick={async () => {
                setSyncingCloud(true);
                setSyncSuccessMsg(null);
                try {
                  await onSyncAllToCloud();
                  setSyncSuccessMsg('Seluruh data berhasil disinkronkan ke Firebase Firestore Cloud!');
                  setTimeout(() => setSyncSuccessMsg(null), 5000);
                } catch (err) {
                  console.error(err);
                } finally {
                  setSyncingCloud(false);
                }
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-xs transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingCloud ? 'animate-spin' : ''}`} />
              {syncingCloud ? 'Sedang Menyinkronkan...' : 'Sinkronkan Ulang ke Cloud Sekarang'}
            </button>
          </div>
        )}
      </div>

      {/* Super Admin Token Purchase Link & Pricing Config */}
      {isSuperAdmin && onSaveTokenConfig && (
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-amber-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-amber-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#f47b20] border border-amber-200 flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900 flex flex-wrap items-center gap-2">
                  Pengaturan Link &amp; Paket Token Berbayar
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                    Khusus Admin Pusat
                  </span>
                </h2>
                <p className="text-xs text-slate-500">
                  Link pembelian token ini otomatis dipakai pada tombol &quot;Kirim Link Token via Email&quot; dan layar Akun Terkunci user.
                </p>
              </div>
            </div>
          </div>

          {tokenConfigError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{tokenConfigError}</span>
            </div>
          )}

          {tokenConfigSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{tokenConfigSuccess}</span>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label
                htmlFor="token-purchase-link"
                className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-1.5"
              >
                <Link2 className="w-3.5 h-3.5 text-[#087443]" />
                Link Pembelian Token Berbayar (URL HTTPS/HTTP)
              </label>
              <input
                id="token-purchase-link"
                type="url"
                value={tokenForm.purchaseLink}
                onChange={(e) => setTokenForm((prev) => ({ ...prev, purchaseLink: e.target.value }))}
                placeholder="https://contoh-pembayaran.id/token-minsora"
                maxLength={500}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-base sm:text-xs text-slate-900 focus:border-[#087443] focus:ring-3 focus:ring-[#087443]/15 outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="price-30" className="text-xs font-bold text-slate-700 block mb-1.5">
                  Harga Paket +30 Hari (Rp)
                </label>
                <input
                  id="price-30"
                  type="text"
                  inputMode="numeric"
                  value={tokenForm.price30Days ?? 99000}
                  onChange={(e) =>
                    setTokenForm((prev) => ({
                      ...prev,
                      price30Days: Number(e.target.value.replace(/\D/g, '')) || 0
                    }))
                  }
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-base sm:text-xs font-bold text-slate-900 focus:border-[#087443] outline-none"
                />
              </div>

              <div>
                <label htmlFor="price-90" className="text-xs font-bold text-slate-700 block mb-1.5">
                  Harga Paket +90 Hari (Rp)
                </label>
                <input
                  id="price-90"
                  type="text"
                  inputMode="numeric"
                  value={tokenForm.price90Days ?? 249000}
                  onChange={(e) =>
                    setTokenForm((prev) => ({
                      ...prev,
                      price90Days: Number(e.target.value.replace(/\D/g, '')) || 0
                    }))
                  }
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-base sm:text-xs font-bold text-slate-900 focus:border-[#087443] outline-none"
                />
              </div>

              <div>
                <label htmlFor="price-365" className="text-xs font-bold text-slate-700 block mb-1.5">
                  Harga Paket +365 Hari (Rp)
                </label>
                <input
                  id="price-365"
                  type="text"
                  inputMode="numeric"
                  value={tokenForm.price365Days ?? 799000}
                  onChange={(e) =>
                    setTokenForm((prev) => ({
                      ...prev,
                      price365Days: Number(e.target.value.replace(/\D/g, '')) || 0
                    }))
                  }
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-base sm:text-xs font-bold text-slate-900 focus:border-[#087443] outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="token-instructions" className="text-xs font-bold text-slate-700 block mb-1.5">
                Instruksi Pembayaran &amp; Rekening Resmi
              </label>
              <textarea
                id="token-instructions"
                rows={3}
                value={tokenForm.paymentInstructions || ''}
                onChange={(e) =>
                  setTokenForm((prev) => ({ ...prev, paymentInstructions: e.target.value }))
                }
                placeholder="Cantumkan nomor rekening / QRIS / catatan konfirmasi untuk user yang terkunci..."
                maxLength={1900}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-base sm:text-xs text-slate-900 focus:border-[#087443] focus:ring-3 focus:ring-[#087443]/15 outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-[11px] text-slate-500">
                {tokenConfig?.updatedAt
                  ? `Terakhir diperbarui: ${new Date(tokenConfig.updatedAt).toLocaleString('id-ID')}`
                  : 'Menggunakan pengaturan default MinSora.'}
              </span>

              <button
                type="button"
                disabled={isSavingTokenConfig}
                onClick={async () => {
                  setTokenConfigError(null);
                  setTokenConfigSuccess(null);
                  if (!isValidHttpUrl(tokenForm.purchaseLink)) {
                    setTokenConfigError(
                      'Link pembelian token wajib menggunakan URL yang valid dan diawali https:// atau http://'
                    );
                    return;
                  }
                  setIsSavingTokenConfig(true);
                  try {
                    await onSaveTokenConfig(tokenForm);
                    setTokenConfigSuccess('Pengaturan Link & Paket Token berhasil disimpan ke Cloud!');
                    setTimeout(() => setTokenConfigSuccess(null), 5000);
                  } catch (err: any) {
                    setTokenConfigError(
                      err?.message || 'Gagal menyimpan pengaturan token. Pastikan sesi Admin Pusat terverifikasi.'
                    );
                  } finally {
                    setIsSavingTokenConfig(false);
                  }
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs flex items-center gap-2 shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingTokenConfig ? 'Menyimpan...' : 'Simpan Pengaturan Token'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
