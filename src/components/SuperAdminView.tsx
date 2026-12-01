import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ShieldCheck,
  Building2,
  Search,
  Download,
  RefreshCw,
  Eye,
  X,
  Mail,
  Calendar,
  FileCheck2,
  Package,
  Wheat,
  Factory,
  BadgePercent,
  FileSpreadsheet,
  AlertTriangle,
  Lock,
  Unlock,
  MapPin,
  Phone,
  Landmark,
  CheckCircle2,
  Clock,
  Send,
  Settings,
  FileImage,
  Sparkles,
  Link2,
  Save,
  MoreVertical,
  SlidersHorizontal
} from 'lucide-react';
import {
  UserProfile,
  UMKMDetailSummary,
  TokenConfig,
  SubscriptionStatus
} from '../types';
import {
  SUPER_ADMIN_EMAIL,
  DEFAULT_TOKEN_CONFIG,
  subscribeAllUMKMProfiles,
  fetchUMKMDetailSummary,
  getRemainingDaysInfo,
  resolveEffectiveSubscriptionStatus,
  adminSetUserLockStatus,
  adminVerifyAndExtendUser,
  addDaysToIso,
  isValidHttpUrl,
  saveTokenConfig
} from '../firebase';
import {
  isEmailJSConfigured,
  sendAccountLockedTokenEmail,
  sendTokenVerifiedEmail
} from '../services/emailService';
import { downloadCSV } from '../utils/formatters';

interface SuperAdminViewProps {
  currentUserEmail?: string | null;
  emailVerified?: boolean;
  isSuperAdmin: boolean;
  tokenConfig?: TokenConfig;
  onSaveTokenConfig?: (config: TokenConfig) => Promise<void>;
  onNavigateSettings?: () => void;
}

type SortOption = 'newest' | 'oldest' | 'businessAsc' | 'ownerAsc' | 'expiringSoon';
type FilterTab = 'all' | 'pending_verification' | 'active_trial' | 'locked';
type BusyActionType = 'lock_and_send' | 'resend_token' | 'unlock';

interface OpenMenuState {
  uid: string;
  top: number;
  right: number;
  openUp: boolean;
}

function formatDateTimeID(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatDateOnlyID(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function formatThousandID(val?: number): string {
  const num = Number(val || 0);
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString('id-ID');
}

export const SuperAdminView: React.FC<SuperAdminViewProps> = ({
  currentUserEmail,
  emailVerified = false,
  isSuperAdmin,
  tokenConfig,
  onSaveTokenConfig
}) => {
  const [umkmList, setUmkmList] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [refreshKey, setRefreshKey] = useState<number>(0);

  // Global Paid Token Link Settings Panel inside Admin Module (Collapsed by default)
  const [showTokenSettings, setShowTokenSettings] = useState<boolean>(false);
  const [tokenForm, setTokenForm] = useState<TokenConfig>({
    ...DEFAULT_TOKEN_CONFIG,
    ...tokenConfig
  });
  const [isSavingTokenLink, setIsSavingTokenLink] = useState<boolean>(false);

  // Per-row button loading state (never resets scroll)
  const [busyAction, setBusyAction] = useState<{ uid: string; type: BusyActionType } | null>(null);
  const [toastMsg, setToastMsg] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  // Three-dots floating menu state
  const [openMenu, setOpenMenu] = useState<OpenMenuState | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Detail modal state
  const [selectedUMKM, setSelectedUMKM] = useState<UserProfile | null>(null);
  const [detailSummary, setDetailSummary] = useState<UMKMDetailSummary | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string>('');

  // Kelola / Payment Verification & Extension Modal state
  const [verifyTarget, setVerifyTarget] = useState<UserProfile | null>(null);
  const [verifyDays, setVerifyDays] = useState<30 | 90 | 365>(90);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [verifyError, setVerifyError] = useState<string>('');

  const activeTokenConfig: TokenConfig = {
    ...DEFAULT_TOKEN_CONFIG,
    ...tokenConfig
  };

  const emailJSStatusReady = isEmailJSConfigured('status');

  useEffect(() => {
    if (tokenConfig) {
      setTokenForm({
        ...DEFAULT_TOKEN_CONFIG,
        ...tokenConfig
      });
    }
  }, [tokenConfig]);

  useEffect(() => {
    if (!isSuperAdmin) {
      setIsLoading(false);
      return;
    }

    // Only show initial spinner when list is empty so realtime snapshots never reset scroll
    if (umkmList.length === 0) {
      setIsLoading(true);
    }
    setErrorMessage('');

    const unsubscribe = subscribeAllUMKMProfiles(
      (profiles) => {
        setUmkmList(profiles);
        setIsLoading(false);
        setErrorMessage('');
      },
      (err: any) => {
        setIsLoading(false);
        const code = err?.code || '';
        if (code === 'permission-denied') {
          setErrorMessage(
            'Akses daftar UMKM ditolak oleh aturan keamanan Firestore. Pastikan Anda login menggunakan akun Google terverifikasi (' +
              SUPER_ADMIN_EMAIL +
              ').'
          );
        } else {
          setErrorMessage(err?.message || 'Gagal memuat daftar UMKM dari Cloud Firestore.');
        }
      }
    );

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuperAdmin, refreshKey]);

  // Close three-dots dropdown on outside click, Escape, or scroll
  useEffect(() => {
    if (!openMenu) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (menuRef.current && target && menuRef.current.contains(target)) {
        return;
      }
      if (target?.closest('[data-dropdown-trigger="true"]')) {
        return;
      }
      setOpenMenu(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };

    const handleScrollClose = () => setOpenMenu(null);

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollClose, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollClose, true);
    };
  }, [openMenu]);

  const showToast = (type: 'success' | 'warning' | 'error', text: string) => {
    setToastMsg({ type, text });
    window.setTimeout(() => {
      setToastMsg((curr) => (curr?.text === text ? null : curr));
    }, 6000);
  };

  const handleToggleRowMenu = (
    e: React.MouseEvent<HTMLButtonElement>,
    uid: string
  ) => {
    if (openMenu?.uid === uid) {
      setOpenMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 240 && rect.top > 240;
    setOpenMenu({
      uid,
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      right: Math.max(12, window.innerWidth - rect.right),
      openUp
    });
  };

  const handleSaveGlobalTokenSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidHttpUrl(tokenForm.purchaseLink)) {
      showToast('error', 'URL Link Pembelian Token wajib diawali https:// atau http:// yang valid.');
      return;
    }
    setIsSavingTokenLink(true);
    try {
      if (onSaveTokenConfig) {
        await onSaveTokenConfig(tokenForm);
      } else {
        await saveTokenConfig(tokenForm, currentUserEmail || SUPER_ADMIN_EMAIL);
      }
      showToast('success', 'URL Link Pembelian Token & tarif paket berhasil disimpan ke Cloud!');
    } catch (err: any) {
      showToast('error', err?.message || 'Gagal menyimpan pengaturan link token.');
    } finally {
      setIsSavingTokenLink(false);
    }
  };

  const handleOpenDetail = async (umkm: UserProfile) => {
    setOpenMenu(null);
    setSelectedUMKM(umkm);
    setDetailSummary(null);
    setDetailError('');
    setIsLoadingDetail(true);

    try {
      const summary = await fetchUMKMDetailSummary(umkm.uid);
      setDetailSummary(summary);
    } catch (err: any) {
      setDetailError(
        err?.message?.includes('permission-denied')
          ? 'Izin akses detail UMKM ditolak. Pastikan sesi akun Super Admin Anda terverifikasi.'
          : err?.message || 'Gagal memuat detail profil dan statistik UMKM.'
      );
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleCloseDetail = () => {
    setSelectedUMKM(null);
    setDetailSummary(null);
    setDetailError('');
  };

  const handleOpenVerifyModal = (umkm: UserProfile) => {
    setOpenMenu(null);
    const pkgNum = Number(umkm.tokenPackage);
    const defaultDays: 30 | 90 | 365 =
      pkgNum === 30 || pkgNum === 90 || pkgNum === 365 ? pkgNum : 90;
    setVerifyTarget(umkm);
    setVerifyDays(defaultDays);
    setVerifyError('');
  };

  const handleConfirmVerifyAndActivate = async () => {
    if (!verifyTarget) return;
    setIsVerifying(true);
    setVerifyError('');
    try {
      const newExpiredAt = await adminVerifyAndExtendUser(
        verifyTarget.uid,
        verifyDays,
        currentUserEmail || SUPER_ADMIN_EMAIL
      );
      const emailRes = await sendTokenVerifiedEmail(
        verifyTarget,
        `+${verifyDays} Hari`,
        newExpiredAt
      );

      if (emailRes.sent) {
        showToast(
          'success',
          `Akun ${verifyTarget.businessName} diaktifkan (+${verifyDays} hari) & email notifikasi berhasil dikirim ke ${verifyTarget.email}.`
        );
      } else if (emailRes.skipped) {
        showToast(
          'warning',
          `Akun ${verifyTarget.businessName} berhasil diaktifkan (+${verifyDays} hari). Email otomatis dilewati (${emailRes.message}).`
        );
      } else {
        showToast(
          'warning',
          `Akun ${verifyTarget.businessName} berhasil diaktifkan (+${verifyDays} hari), namun email gagal terkirim: ${emailRes.message}`
        );
      }
      setVerifyTarget(null);
    } catch (err: any) {
      setVerifyError(
        err?.message || 'Gagal memverifikasi akun. Pastikan aturan Firestore sudah diperbarui.'
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleLockAndSendTokenEmail = async (umkm: UserProfile) => {
    if (umkm.email?.toLowerCase() === SUPER_ADMIN_EMAIL) return;
    setOpenMenu(null);
    setBusyAction({ uid: umkm.uid, type: 'lock_and_send' });
    try {
      await adminSetUserLockStatus(
        umkm.uid,
        true,
        umkm,
        currentUserEmail || SUPER_ADMIN_EMAIL
      );
      const emailRes = await sendAccountLockedTokenEmail(
        umkm,
        activeTokenConfig.purchaseLink
      );

      if (emailRes.sent) {
        showToast(
          'success',
          `Akun ${umkm.businessName} dikunci & link token berhasil dikirim ke ${umkm.email}.`
        );
      } else if (emailRes.skipped) {
        showToast(
          'warning',
          `Akun ${umkm.businessName} berhasil dikunci. Pengiriman email otomatis dilewati (${emailRes.message}).`
        );
      } else {
        showToast(
          'error',
          `Akun ${umkm.businessName} dikunci, tetapi email gagal dikirim: ${emailRes.message}`
        );
      }
      setVerifyTarget((curr) =>
        curr?.uid === umkm.uid ? { ...curr, subscriptionStatus: 'locked' } : curr
      );
    } catch (err: any) {
      showToast('error', err?.message || 'Gagal mengunci akun & mengirim link token.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleResendTokenEmail = async (umkm: UserProfile) => {
    setOpenMenu(null);
    setBusyAction({ uid: umkm.uid, type: 'resend_token' });
    try {
      const emailRes = await sendAccountLockedTokenEmail(
        umkm,
        activeTokenConfig.purchaseLink
      );
      if (emailRes.sent) {
        showToast('success', `Link pembelian token berhasil dikirim ulang ke ${umkm.email}.`);
      } else if (emailRes.skipped) {
        showToast('warning', `Pengiriman ulang email dilewati: ${emailRes.message}`);
      } else {
        showToast('error', emailRes.message);
      }
    } catch (err: any) {
      showToast('error', err?.message || 'Gagal mengirim ulang email link token.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleManualUnlock = async (umkm: UserProfile) => {
    if (umkm.email?.toLowerCase() === SUPER_ADMIN_EMAIL) return;
    setOpenMenu(null);
    setBusyAction({ uid: umkm.uid, type: 'unlock' });
    try {
      await adminSetUserLockStatus(
        umkm.uid,
        false,
        umkm,
        currentUserEmail || SUPER_ADMIN_EMAIL
      );
      showToast('success', `Akun ${umkm.businessName} berhasil dibuka kembali.`);
      setVerifyTarget((curr) =>
        curr?.uid === umkm.uid ? { ...curr, subscriptionStatus: 'active' } : curr
      );
    } catch (err: any) {
      showToast('error', err?.message || 'Gagal membuka kunci akun.');
    } finally {
      setBusyAction(null);
    }
  };

  const enrichedList = useMemo(() => {
    return umkmList.map((u) => {
      const isTargetAdmin = u.email?.trim().toLowerCase() === SUPER_ADMIN_EMAIL;
      const effectiveStatus = resolveEffectiveSubscriptionStatus(u, isTargetAdmin);
      const daysInfo = getRemainingDaysInfo(u.expiredAt);
      return {
        profile: u,
        isTargetAdmin,
        effectiveStatus,
        daysInfo
      };
    });
  }, [umkmList]);

  const tabCounts = useMemo(() => {
    let pending = 0;
    let activeTrial = 0;
    let locked = 0;

    enrichedList.forEach((item) => {
      if (item.effectiveStatus === 'pending_verification') {
        pending += 1;
      } else if (item.effectiveStatus === 'locked') {
        locked += 1;
      } else {
        activeTrial += 1;
      }
    });

    return {
      all: enrichedList.length,
      pending,
      activeTrial,
      locked
    };
  }, [enrichedList]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = enrichedList.filter((entry) => {
      if (activeTab === 'pending_verification' && entry.effectiveStatus !== 'pending_verification') {
        return false;
      }
      if (activeTab === 'locked' && entry.effectiveStatus !== 'locked') {
        return false;
      }
      if (
        activeTab === 'active_trial' &&
        entry.effectiveStatus !== 'trial' &&
        entry.effectiveStatus !== 'active'
      ) {
        return false;
      }

      if (!q) return true;
      const item = entry.profile;
      return (
        (item.businessName || '').toLowerCase().includes(q) ||
        (item.ownerName || '').toLowerCase().includes(q) ||
        (item.email || '').toLowerCase().includes(q) ||
        (item.uid || '').toLowerCase().includes(q) ||
        (item.paymentReference || '').toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'businessAsc') {
        return (a.profile.businessName || '').localeCompare(b.profile.businessName || '', 'id');
      }
      if (sortBy === 'ownerAsc') {
        return (a.profile.ownerName || '').localeCompare(b.profile.ownerName || '', 'id');
      }
      if (sortBy === 'expiringSoon') {
        const expA = a.profile.expiredAt ? new Date(a.profile.expiredAt).getTime() : Number.MAX_SAFE_INTEGER;
        const expB = b.profile.expiredAt ? new Date(b.profile.expiredAt).getTime() : Number.MAX_SAFE_INTEGER;
        return expA - expB;
      }
      const timeA = a.profile.registeredAt || a.profile.createdAt
        ? new Date(a.profile.registeredAt || a.profile.createdAt || '').getTime()
        : 0;
      const timeB = b.profile.registeredAt || b.profile.createdAt
        ? new Date(b.profile.registeredAt || b.profile.createdAt || '').getTime()
        : 0;
      return sortBy === 'oldest' ? timeA - timeB : timeB - timeA;
    });
  }, [enrichedList, activeTab, searchQuery, sortBy]);

  const activeMenuEntry = useMemo(
    () => (openMenu ? enrichedList.find((e) => e.profile.uid === openMenu.uid) || null : null),
    [openMenu, enrichedList]
  );

  const handleExportCSV = () => {
    const headers = [
      'No',
      'Nama Usaha',
      'Nama Pemilik',
      'Email',
      'Status Langganan',
      'Sisa Hari Aktif',
      'Tanggal Daftar',
      'Expired At',
      'UID'
    ];
    const rows = filteredList.map(({ profile: u, effectiveStatus, daysInfo, isTargetAdmin }, idx) => [
      idx + 1,
      u.businessName || '-',
      u.ownerName || '-',
      u.email || '-',
      isTargetAdmin ? 'Super Admin' : effectiveStatus,
      isTargetAdmin ? 'Unlimited' : `${daysInfo.remainingDays} hari`,
      formatDateTimeID(u.registeredAt || u.createdAt),
      formatDateTimeID(u.expiredAt),
      u.uid
    ]);
    downloadCSV(
      `minsora-daftar-umkm-${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows
    );
  };

  const renderStatusBadge = (
    status: SubscriptionStatus,
    isTargetAdmin: boolean,
    remainingDays: number
  ) => {
    if (isTargetAdmin) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200/80 text-[10px] font-bold">
          <ShieldCheck className="w-3 h-3 text-emerald-600" />
          Admin Pusat
        </span>
      );
    }
    if (status === 'pending_verification') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200/80 text-[10px] font-bold">
          <Clock className="w-3 h-3 text-amber-600" />
          Menunggu Verifikasi
        </span>
      );
    }
    if (status === 'locked') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200/80 text-[10px] font-bold">
          <Lock className="w-3 h-3 text-rose-600" />
          Terkunci
        </span>
      );
    }
    if (status === 'active') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold">
          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
          Aktif ({remainingDays} hr)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200/80 text-[10px] font-bold">
        <Sparkles className="w-3 h-3 text-teal-600" />
        Trial 90 Hari ({remainingDays} hr)
      </span>
    );
  };

  if (!isSuperAdmin) {
    return (
      <div className="max-w-xl mx-auto mt-10 bg-white rounded-3xl border border-slate-200/70 p-8 text-center shadow-sm space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-black text-slate-900">Akses Admin Pusat Terbatas</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          Menu ini hanya terbuka untuk akun Admin Pusat MinSora ({SUPER_ADMIN_EMAIL}). Akun Anda saat ini ({currentUserEmail || 'tidak diketahui'}) memiliki akses tenant UMKM standar.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Non-layout-shifting floating feedback toast */}
      {toastMsg && (
        <div
          role="status"
          className={`fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:max-w-md z-50 px-4 py-3.5 rounded-2xl shadow-xl border text-xs font-bold flex items-start gap-2.5 ${
            toastMsg.type === 'success'
              ? 'bg-emerald-700 text-white border-emerald-500/40'
              : toastMsg.type === 'warning'
              ? 'bg-amber-600 text-white border-amber-400/40'
              : 'bg-rose-700 text-white border-rose-500/40'
          }`}
        >
          {toastMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="flex-1 leading-relaxed">{toastMsg.text}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label="Tutup notifikasi"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Modern SaaS Header Banner (Slate-950 + Emerald-950 with Glass Export Button) */}
      <div className="bg-linear-to-br from-slate-950 via-slate-900 to-emerald-950 rounded-3xl p-5 sm:p-7 text-white shadow-lg border border-slate-800/80">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-[11px] font-bold text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>ADMIN PUSAT • MANAJEMEN TOKEN &amp; NOTIFIKASI EMAIL</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Pemantauan UMKM &amp; Verifikasi Token
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Kelola masa pakai trial 90 hari, kunci akun &amp; kirim link token otomatis via EmailJS, serta verifikasi bukti pembayaran user.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowTokenSettings((prev) => !prev)}
              aria-expanded={showTokenSettings}
              className={`min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                showTokenSettings
                  ? 'bg-emerald-500 text-white border-emerald-400 shadow-sm'
                  : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Pengaturan Token</span>
            </button>
            <button
              type="button"
              onClick={() => setRefreshKey((k) => k + 1)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={filteredList.length === 0}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 backdrop-blur-xs text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible Global Token Link Settings Card (Collapsed by default) */}
      {showTokenSettings && (
        <form
          onSubmit={handleSaveGlobalTokenSettings}
          className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[#059669]" />
                Pengaturan Global Link Pembelian Token
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                URL ini otomatis disisipkan pada email penguncian akun dan layar Akun Terkunci user.
              </p>
            </div>
            <span
              className={`self-start sm:self-center text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                emailJSStatusReady
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {emailJSStatusReady
                ? 'EmailJS Notifikasi: Siap'
                : 'EmailJS: Atur VITE_EMAILJS_* di .env'}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="admin-global-token-url"
                className="text-xs font-bold text-slate-700 block mb-1.5"
              >
                URL Link Pembelian Token Berbayar (HTTPS/HTTP)
              </label>
              <input
                id="admin-global-token-url"
                type="url"
                value={tokenForm.purchaseLink}
                onChange={(e) => setTokenForm((p) => ({ ...p, purchaseLink: e.target.value }))}
                placeholder="https://minsora.id/beli-token"
                maxLength={500}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-base sm:text-xs text-slate-900 focus:border-[#059669] focus:ring-3 focus:ring-emerald-500/15 outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="admin-price-30" className="text-[11px] font-bold text-slate-600 block mb-1.5">
                  +30 Hari (Rp)
                </label>
                <input
                  id="admin-price-30"
                  type="text"
                  inputMode="numeric"
                  value={formatThousandID(tokenForm.price30Days ?? 99000)}
                  onChange={(e) =>
                    setTokenForm((p) => ({
                      ...p,
                      price30Days: Number(e.target.value.replace(/\D/g, '')) || 0
                    }))
                  }
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-base sm:text-xs font-bold text-slate-900 tabular-nums outline-none focus:border-[#059669]"
                />
              </div>
              <div>
                <label htmlFor="admin-price-90" className="text-[11px] font-bold text-slate-600 block mb-1.5">
                  +90 Hari (Rp)
                </label>
                <input
                  id="admin-price-90"
                  type="text"
                  inputMode="numeric"
                  value={formatThousandID(tokenForm.price90Days ?? 249000)}
                  onChange={(e) =>
                    setTokenForm((p) => ({
                      ...p,
                      price90Days: Number(e.target.value.replace(/\D/g, '')) || 0
                    }))
                  }
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-base sm:text-xs font-bold text-slate-900 tabular-nums outline-none focus:border-[#059669]"
                />
              </div>
              <div>
                <label htmlFor="admin-price-365" className="text-[11px] font-bold text-slate-600 block mb-1.5">
                  +365 Hari (Rp)
                </label>
                <input
                  id="admin-price-365"
                  type="text"
                  inputMode="numeric"
                  value={formatThousandID(tokenForm.price365Days ?? 799000)}
                  onChange={(e) =>
                    setTokenForm((p) => ({
                      ...p,
                      price365Days: Number(e.target.value.replace(/\D/g, '')) || 0
                    }))
                  }
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-base sm:text-xs font-bold text-slate-900 tabular-nums outline-none focus:border-[#059669]"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-global-token-notes"
              className="text-xs font-bold text-slate-700 block mb-1.5"
            >
              Instruksi Pembayaran / Nomor Rekening Resmi
            </label>
            <textarea
              id="admin-global-token-notes"
              rows={2}
              value={tokenForm.paymentInstructions || ''}
              onChange={(e) => setTokenForm((p) => ({ ...p, paymentInstructions: e.target.value }))}
              maxLength={1900}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-base sm:text-xs text-slate-900 focus:border-[#059669] focus:ring-3 focus:ring-emerald-500/15 outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowTokenSettings(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={isSavingTokenLink}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSavingTokenLink ? 'Menyimpan...' : 'Simpan URL Link Token'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Email Verification Notice if signed in without verified email */}
      {!emailVerified && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-start gap-3 text-slate-700 shadow-sm">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="text-xs space-y-1">
            <p className="font-bold text-slate-900">Verifikasi Email Diperlukan untuk Akses Penuh Admin Firestore</p>
            <p className="leading-relaxed text-slate-600">
              Email Anda cocok dengan Admin Pusat ({SUPER_ADMIN_EMAIL}), namun status <code className="font-mono bg-slate-100 px-1 rounded">emailVerified</code> belum aktif. Masuk menggunakan tombol <b>Masuk dengan Akun Google</b> agar verifikasi diakui server.
            </p>
          </div>
        </div>
      )}

      {/* Clean SaaS KPI Summary Cards (White cards, crisp thin border, icon-only accent colors) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className="text-left bg-white border border-slate-200/70 shadow-sm hover:border-slate-300 rounded-2xl p-4 sm:p-5 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total UMKM
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#059669] flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-black text-slate-900 tabular-nums">
            {tabCounts.all}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Semua akun terdaftar</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pending_verification')}
          className="text-left bg-white border border-slate-200/70 shadow-sm hover:border-slate-300 rounded-2xl p-4 sm:p-5 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Menunggu Verifikasi
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-black text-slate-900 tabular-nums">
            {tabCounts.pending}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Perlu cek bukti token</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('active_trial')}
          className="text-left bg-white border border-slate-200/70 shadow-sm hover:border-slate-300 rounded-2xl p-4 sm:p-5 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Trial / Aktif
            </span>
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-black text-slate-900 tabular-nums">
            {tabCounts.activeTrial}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Akses ERP berjalan normal</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('locked')}
          className="text-left bg-white border border-slate-200/70 shadow-sm hover:border-slate-300 rounded-2xl p-4 sm:p-5 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Akun Terkunci
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-black text-slate-900 tabular-nums">
            {tabCounts.locked}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Expired atau dikunci manual</p>
        </button>
      </div>

      {/* Filter Tabs + Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-sm space-y-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: `Semua User (${tabCounts.all})` },
              { id: 'pending_verification', label: `Menunggu Verifikasi (${tabCounts.pending})` },
              { id: 'active_trial', label: `Trial / Aktif (${tabCounts.activeTrial})` },
              { id: 'locked', label: `Terkunci (${tabCounts.locked})` }
            ] as { id: FilterTab; label: string }[]
          ).map((t) => {
            const selected = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#059669] text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200/80 text-slate-600'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama usaha, pemilik, email, atau nomor referensi..."
              className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-10 text-base sm:text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#059669] focus:ring-3 focus:ring-emerald-500/15 outline-none"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Bersihkan pencarian UMKM"
                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="umkm-sort" className="text-xs font-bold text-slate-600 whitespace-nowrap">
              Urutkan:
            </label>
            <select
              id="umkm-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs font-semibold text-slate-800 focus:bg-white focus:border-[#059669] outline-none cursor-pointer"
            >
              <option value="newest">Terbaru Terdaftar</option>
              <option value="oldest">Terlama Terdaftar</option>
              <option value="expiringSoon">Segera Habis Masa Aktif</option>
              <option value="businessAsc">Nama Usaha (A–Z)</option>
              <option value="ownerAsc">Nama Pemilik (A–Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Error State */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-start gap-3 text-rose-800">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-bold">Gagal Memuat Daftar UMKM</p>
            <p className="leading-relaxed">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Loading / Empty / Directory */}
      {isLoading && umkmList.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-10 text-center space-y-3">
          <RefreshCw className="w-7 h-7 text-[#059669] animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-600">Memuat daftar UMKM terdaftar dari Cloud Firestore...</p>
        </div>
      ) : filteredList.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-10 text-center space-y-2">
          <Building2 className="w-9 h-9 text-slate-300 mx-auto" />
          <p className="text-sm font-extrabold text-slate-700">
            {searchQuery
              ? 'Tidak ada UMKM yang cocok dengan pencarian'
              : activeTab === 'pending_verification'
              ? 'Belum ada pengajuan verifikasi pembayaran token'
              : activeTab === 'locked'
              ? 'Tidak ada akun UMKM yang terkunci saat ini'
              : 'Belum ada UMKM terdaftar'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Card View (<768px) - Crisp vertical cards with min-h-[44px] buttons & zero scroll reset */}
          <div className="md:hidden space-y-3">
            {filteredList.map(({ profile: umkm, effectiveStatus, daysInfo, isTargetAdmin }, idx) => {
              const isLocked = effectiveStatus === 'locked';
              const isPending = effectiveStatus === 'pending_verification';
              const isLockSendBusy =
                busyAction?.uid === umkm.uid && busyAction?.type === 'lock_and_send';
              const isResendBusy =
                busyAction?.uid === umkm.uid && busyAction?.type === 'resend_token';
              const isUnlockBusy = busyAction?.uid === umkm.uid && busyAction?.type === 'unlock';
              const anyRowBusy = busyAction?.uid === umkm.uid;

              return (
                <div
                  key={umkm.uid}
                  className="bg-white rounded-2xl border border-slate-200/70 p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 tabular-nums">
                          #{idx + 1}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 truncate">
                          {umkm.businessName || 'Usaha Tanpa Nama'}
                        </h3>
                      </div>
                      <p className="text-xs font-medium text-slate-500 mt-1">
                        Pemilik: {umkm.ownerName || '-'}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {renderStatusBadge(effectiveStatus, isTargetAdmin, daysInfo.remainingDays)}
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 bg-slate-50/80 rounded-xl p-3 border border-slate-200/60">
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate font-medium">{umkm.email || '-'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        Daftar: {formatDateOnlyID(umkm.registeredAt || umkm.createdAt)} • Exp:{' '}
                        <b className="text-slate-800">
                          {isTargetAdmin ? 'Unlimited' : formatDateOnlyID(umkm.expiredAt)}
                        </b>
                      </span>
                    </div>
                    {!isTargetAdmin && (
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>
                          Sisa Aktif:{' '}
                          <b className={daysInfo.isExpired ? 'text-rose-600' : 'text-[#059669]'}>
                            {daysInfo.isExpired
                              ? `Habis (${daysInfo.overdueDays} hari lalu)`
                              : `${daysInfo.remainingDays} hari tersisa`}
                          </b>
                        </span>
                      </div>
                    )}
                    {isPending && (
                      <div className="pt-1 border-t border-slate-200/80 text-[11px] text-amber-700 font-semibold">
                        Paket: +{umkm.tokenPackage || '90'} Hari • Ref:{' '}
                        {umkm.paymentReference || '(Lampiran gambar)'}
                      </div>
                    )}
                  </div>

                  {/* Mobile Card Actions (min-h-[44px]) */}
                  <div className="flex items-center gap-2 pt-0.5">
                    {!isTargetAdmin ? (
                      <button
                        type="button"
                        onClick={() => handleOpenVerifyModal(umkm)}
                        className={`flex-1 min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                          isPending
                            ? 'bg-[#059669] hover:bg-emerald-700 text-white shadow-xs'
                            : 'bg-emerald-50 hover:bg-emerald-100 text-[#059669] border border-emerald-200/80'
                        }`}
                      >
                        <SlidersHorizontal className="w-4 h-4 shrink-0" />
                        <span>{isPending ? 'Verifikasi & Kelola' : 'Kelola'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(umkm)}
                        className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <Eye className="w-4 h-4 shrink-0" />
                        <span>Lihat Detail</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={anyRowBusy}
                      data-dropdown-trigger="true"
                      onClick={(e) => handleToggleRowMenu(e, umkm.uid)}
                      aria-label={`Menu aksi untuk ${umkm.businessName}`}
                      aria-expanded={openMenu?.uid === umkm.uid}
                      className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-600 flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                    >
                      {isLockSendBusy || isResendBusy || isUnlockBusy ? (
                        <RefreshCw className="w-4 h-4 animate-spin text-[#059669]" />
                      ) : (
                        <MoreVertical className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View (>=768px) */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200/70 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-4 w-12">No</th>
                    <th className="py-3.5 px-4">Nama Usaha &amp; Pemilik</th>
                    <th className="py-3.5 px-4">Email Akun</th>
                    <th className="py-3.5 px-4">Status &amp; Sisa Aktif</th>
                    <th className="py-3.5 px-4">Daftar / Expired</th>
                    <th className="py-3.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredList.map(({ profile: umkm, effectiveStatus, daysInfo, isTargetAdmin }, idx) => {
                    const isPending = effectiveStatus === 'pending_verification';
                    const isLockSendBusy =
                      busyAction?.uid === umkm.uid && busyAction?.type === 'lock_and_send';
                    const isResendBusy =
                      busyAction?.uid === umkm.uid && busyAction?.type === 'resend_token';
                    const isUnlockBusy =
                      busyAction?.uid === umkm.uid && busyAction?.type === 'unlock';
                    const anyRowBusy = busyAction?.uid === umkm.uid;

                    return (
                      <tr
                        key={umkm.uid}
                        className={`transition-colors ${
                          isPending
                            ? 'bg-amber-50/30 hover:bg-amber-50/50'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-semibold text-slate-400 tabular-nums align-middle">
                          {idx + 1}
                        </td>
                        <td className="py-3.5 px-4 align-middle">
                          <span className="font-bold text-slate-900 block">
                            {umkm.businessName || 'Usaha Tanpa Nama'}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500 block">
                            {umkm.ownerName || '-'}
                          </span>
                          <span className="block text-[10px] font-mono text-slate-400 mt-0.5">
                            UID: {umkm.uid}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 font-medium align-middle">
                          <span className="break-all block">{umkm.email || '-'}</span>
                          {isPending && umkm.paymentReference && (
                            <span className="inline-block mt-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200/70 text-[10px] font-mono font-semibold">
                              Ref: {umkm.paymentReference}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-middle space-y-1">
                          <div>
                            {renderStatusBadge(
                              effectiveStatus,
                              isTargetAdmin,
                              daysInfo.remainingDays
                            )}
                          </div>
                          {!isTargetAdmin && (
                            <span
                              className={`block text-[11px] font-semibold tabular-nums ${
                                daysInfo.isExpired ? 'text-rose-600' : 'text-slate-500'
                              }`}
                            >
                              {daysInfo.isExpired
                                ? `Habis ${daysInfo.overdueDays} hari lalu`
                                : `${daysInfo.remainingDays} hari tersisa`}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap align-middle">
                          <span className="block text-[11px]">
                            Daftar: {formatDateOnlyID(umkm.registeredAt || umkm.createdAt)}
                          </span>
                          <span className="block text-[11px] font-bold text-slate-800 mt-0.5">
                            Exp: {isTargetAdmin ? 'Unlimited' : formatDateOnlyID(umkm.expiredAt)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {!isTargetAdmin ? (
                              <button
                                type="button"
                                onClick={() => handleOpenVerifyModal(umkm)}
                                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                                  isPending
                                    ? 'bg-[#059669] hover:bg-emerald-700 text-white shadow-xs'
                                    : 'bg-emerald-50 hover:bg-emerald-100 text-[#059669] border border-emerald-200/80'
                                }`}
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5" />
                                <span>Kelola</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOpenDetail(umkm)}
                                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Kelola</span>
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={anyRowBusy}
                              data-dropdown-trigger="true"
                              onClick={(e) => handleToggleRowMenu(e, umkm.uid)}
                              aria-label={`Menu aksi untuk ${umkm.businessName}`}
                              aria-expanded={openMenu?.uid === umkm.uid}
                              className="min-h-[44px] min-w-[44px] rounded-xl bg-white hover:bg-slate-100 border border-slate-200/80 text-slate-600 inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {isLockSendBusy || isResendBusy || isUnlockBusy ? (
                                <RefreshCw className="w-4 h-4 animate-spin text-[#059669]" />
                              ) : (
                                <MoreVertical className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Floating Three-Dots Action Dropdown (Rendered in viewport coordinates to prevent clipping) */}
      {openMenu && activeMenuEntry && (
        <div
          ref={menuRef}
          role="menu"
          style={{
            position: 'fixed',
            right: `${openMenu.right}px`,
            ...(openMenu.openUp
              ? { bottom: `${window.innerHeight - openMenu.top}px` }
              : { top: `${openMenu.top}px` })
          }}
          className="z-50 w-64 bg-white rounded-2xl shadow-xl border border-slate-200/90 py-1.5 text-xs text-slate-700"
        >
          <div className="px-3.5 py-2 border-b border-slate-100">
            <p className="font-bold text-slate-900 truncate">
              {activeMenuEntry.profile.businessName || 'Akun UMKM'}
            </p>
            <p className="text-[11px] text-slate-400 truncate">{activeMenuEntry.profile.email}</p>
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleOpenDetail(activeMenuEntry.profile)}
            className="w-full min-h-[44px] px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-center gap-2.5 font-semibold text-slate-700 cursor-pointer transition-colors"
          >
            <Eye className="w-4 h-4 text-slate-500 shrink-0" />
            <span>Lihat Detail &amp; Statistik</span>
          </button>

          {!activeMenuEntry.isTargetAdmin && (
            <button
              type="button"
              role="menuitem"
              onClick={() => handleOpenVerifyModal(activeMenuEntry.profile)}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-left hover:bg-emerald-50/70 flex items-center gap-2.5 font-semibold text-[#059669] cursor-pointer transition-colors"
            >
              <FileImage className="w-4 h-4 shrink-0" />
              <span>
                {activeMenuEntry.effectiveStatus === 'pending_verification'
                  ? 'Verifikasi Bukti & Aktifkan'
                  : 'Perpanjang / Kelola Token'}
              </span>
            </button>
          )}

          <button
            type="button"
            role="menuitem"
            onClick={() => handleResendTokenEmail(activeMenuEntry.profile)}
            className="w-full min-h-[44px] px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-center gap-2.5 font-semibold text-slate-700 cursor-pointer transition-colors"
          >
            <Send className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Kirim Ulang Link Token</span>
          </button>

          {!activeMenuEntry.isTargetAdmin &&
            (activeMenuEntry.effectiveStatus === 'locked' ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => handleManualUnlock(activeMenuEntry.profile)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-left hover:bg-emerald-50/70 flex items-center gap-2.5 font-semibold text-[#059669] cursor-pointer transition-colors"
              >
                <Unlock className="w-4 h-4 shrink-0" />
                <span>Buka Kunci Akun</span>
              </button>
            ) : (
              <button
                type="button"
                role="menuitem"
                onClick={() => handleLockAndSendTokenEmail(activeMenuEntry.profile)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-left hover:bg-rose-50/70 flex items-center gap-2.5 font-semibold text-rose-600 cursor-pointer transition-colors"
              >
                <Lock className="w-4 h-4 shrink-0" />
                <span>Kunci Akun &amp; Kirim Link Token</span>
              </button>
            ))}
        </div>
      )}

      {/* Kelola / Payment Verification & Extension Modal */}
      {verifyTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="verify-token-title"
        >
          <div className="bg-white w-full max-w-xl max-h-[90vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="px-5 py-4 sm:px-6 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#059669] block">
                  Kelola Akun &amp; Verifikasi Token
                </span>
                <h2 id="verify-token-title" className="text-base sm:text-lg font-black text-slate-900 truncate">
                  {verifyTarget.businessName || 'Akun UMKM'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setVerifyTarget(null)}
                aria-label="Tutup modal kelola"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 rounded-2xl p-4 border border-slate-200/80">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Pemilik &amp; Email</span>
                  <span className="font-bold text-slate-800 block">{verifyTarget.ownerName || '-'}</span>
                  <span className="text-slate-600 break-all">{verifyTarget.email || '-'}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Expired Saat Ini</span>
                  <span className="font-bold text-slate-900 block">
                    {formatDateOnlyID(verifyTarget.expiredAt)}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Status: <b>{verifyTarget.subscriptionStatus || 'trial'}</b>
                  </span>
                </div>
              </div>

              {/* Quick Lock / Unlock / Resend Actions */}
              <div className="flex flex-wrap gap-2">
                {verifyTarget.subscriptionStatus === 'locked' ? (
                  <button
                    type="button"
                    disabled={busyAction?.uid === verifyTarget.uid}
                    onClick={() => handleManualUnlock(verifyTarget)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#059669] border border-emerald-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Unlock className="w-4 h-4" />
                    <span>Buka Kunci Akun</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyAction?.uid === verifyTarget.uid}
                    onClick={() => handleLockAndSendTokenEmail(verifyTarget)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Kunci Akun &amp; Kirim Link Token</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={busyAction?.uid === verifyTarget.uid}
                  onClick={() => handleResendTokenEmail(verifyTarget)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4 text-blue-600" />
                  <span>Kirim Ulang Link Token</span>
                </button>
              </div>

              {/* Submitted Proof Preview */}
              <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-4 space-y-3">
                <h3 className="font-bold text-slate-900 flex items-center gap-2">
                  <FileImage className="w-4 h-4 text-[#059669]" />
                  Bukti Pembayaran dari User
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 block">Paket Dipilih User:</span>
                    <span className="font-bold text-slate-900">
                      {verifyTarget.tokenPackage ? `+${verifyTarget.tokenPackage} Hari` : 'Belum dipilih'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Nomor Referensi:</span>
                    <span className="font-mono font-bold text-slate-900">
                      {verifyTarget.paymentReference || '-'}
                    </span>
                  </div>
                  {verifyTarget.paymentNotes && (
                    <div className="sm:col-span-2">
                      <span className="text-slate-500 block">Catatan User:</span>
                      <span className="text-slate-800">{verifyTarget.paymentNotes}</span>
                    </div>
                  )}
                  {verifyTarget.paymentSubmittedAt && (
                    <div className="sm:col-span-2">
                      <span className="text-slate-500 block">Dikirim Pada:</span>
                      <span className="text-slate-700">
                        {formatDateTimeID(verifyTarget.paymentSubmittedAt)}
                      </span>
                    </div>
                  )}
                </div>

                {verifyTarget.paymentProofImage ? (
                  <div className="pt-1">
                    <img
                      src={verifyTarget.paymentProofImage}
                      alt="Bukti pembayaran user"
                      className="w-full max-h-72 object-contain rounded-xl border border-slate-200 bg-white p-1"
                    />
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-white border border-slate-200 text-slate-500 italic">
                    Tidak ada lampiran gambar bukti pembayaran (user hanya mengirim referensi atau diperpanjang langsung oleh Admin).
                  </div>
                )}
              </div>

              {/* Select Additional Active Duration */}
              <div className="space-y-2.5">
                <label className="font-bold text-slate-900 block">
                  Pilih Tambahan Masa Aktif (Dihitung dari Hari Ini):
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {([30, 90, 365] as const).map((days) => {
                    const selected = verifyDays === days;
                    return (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setVerifyDays(days)}
                        className={`min-h-[44px] px-3 py-3 rounded-2xl border-2 text-center font-bold transition-all cursor-pointer ${
                          selected
                            ? 'border-[#059669] bg-emerald-50 text-[#059669]'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
                        }`}
                      >
                        <span className="block text-sm font-black tabular-nums">+{days} Hari</span>
                        <span className="block text-[10px] font-semibold opacity-80">
                          {days === 30 ? '1 Bulan' : days === 90 ? '3 Bulan' : '1 Tahun'}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-600 bg-emerald-50/70 border border-emerald-100 rounded-xl px-3 py-2">
                  Masa aktif baru akan berlaku hingga:{' '}
                  <b className="text-[#059669]">
                    {formatDateOnlyID(addDaysToIso(new Date(), verifyDays))}
                  </b>{' '}
                  dan email konfirmasi aktivasi akan dikirim otomatis ke <b>{verifyTarget.email}</b>.
                </p>
              </div>

              {verifyError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                  {verifyError}
                </div>
              )}
            </div>

            <div className="px-5 py-4 sm:px-6 border-t border-slate-200 bg-slate-50 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setVerifyTarget(null)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isVerifying}
                onClick={handleConfirmVerifyAndActivate}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
              >
                {isVerifying ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Mengaktifkan &amp; Mengirim Email...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Verifikasi &amp; Aktifkan (+{verifyDays} Hari)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal for Selected UMKM */}
      {selectedUMKM && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="umkm-detail-title"
        >
          <div className="bg-white w-full max-w-3xl max-h-[90vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-4 sm:px-6 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#059669] block">
                  Detail Tenant UMKM (Mode Read-Only)
                </span>
                <h2 id="umkm-detail-title" className="text-base sm:text-lg font-black text-slate-900 truncate">
                  {selectedUMKM.businessName || 'Profil UMKM'}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCloseDetail}
                aria-label="Tutup detail UMKM"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
              {/* Account Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 rounded-2xl p-4 border border-slate-200/80 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Pemilik Akun</span>
                  <span className="font-bold text-slate-800">{selectedUMKM.ownerName || '-'}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Email Login</span>
                  <span className="font-bold text-slate-800 break-all">{selectedUMKM.email || '-'}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Terdaftar / Expired</span>
                  <span className="font-bold text-slate-800 block">
                    {formatDateOnlyID(selectedUMKM.registeredAt || selectedUMKM.createdAt)}
                  </span>
                  <span className="text-[11px] text-[#059669] font-bold">
                    Exp: {formatDateOnlyID(selectedUMKM.expiredAt)}
                  </span>
                </div>
              </div>

              {isLoadingDetail ? (
                <div className="py-10 text-center space-y-2">
                  <RefreshCw className="w-6 h-6 text-[#059669] animate-spin mx-auto" />
                  <p className="text-xs font-semibold text-slate-500">
                    Mengambil profil usaha &amp; statistik operasional...
                  </p>
                </div>
              ) : detailError ? (
                <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-800 font-medium">
                  {detailError}
                </div>
              ) : detailSummary ? (
                <>
                  {/* Operational Stats */}
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                      Ringkasan Aktivitas Operasional
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#059669]">
                          <Package className="w-3.5 h-3.5" /> Produk
                        </div>
                        <p className="text-xl font-black text-slate-900 mt-1 tabular-nums">
                          {detailSummary.productsCount}
                        </p>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-600">
                          <Wheat className="w-3.5 h-3.5" /> Bahan Baku
                        </div>
                        <p className="text-xl font-black text-slate-900 mt-1 tabular-nums">
                          {detailSummary.ingredientsCount}
                        </p>
                        {detailSummary.ingredientsIssueCount > 0 && (
                          <span className="text-[10px] font-bold text-rose-600">
                            {detailSummary.ingredientsIssueCount} perlu perhatian
                          </span>
                        )}
                      </div>

                      <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-600">
                          <Factory className="w-3.5 h-3.5" /> Batch Produksi
                        </div>
                        <p className="text-xl font-black text-slate-900 mt-1 tabular-nums">
                          {detailSummary.productionsCount}
                        </p>
                        {detailSummary.lastProductionDate && (
                          <span className="text-[10px] text-slate-500">
                            Terakhir: {detailSummary.lastProductionDate}
                          </span>
                        )}
                      </div>

                      <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs col-span-2 sm:col-span-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#059669]">
                          <BadgePercent className="w-3.5 h-3.5" /> Penjualan &amp; Omzet ({detailSummary.salesCount} transaksi)
                        </div>
                        <p className="text-xl font-black text-slate-900 mt-1 tabular-nums">
                          Rp {formatThousandID(detailSummary.totalRevenue)}
                        </p>
                        <span className="text-[10px] text-slate-500">
                          Lunas: Rp {formatThousandID(detailSummary.paidRevenue)}
                          {detailSummary.lastSaleDate ? ` • Terakhir: ${detailSummary.lastSaleDate}` : ''}
                        </span>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                          <FileSpreadsheet className="w-3.5 h-3.5" /> Audit SJPH
                        </div>
                        <p className="text-xl font-black text-slate-900 mt-1 tabular-nums">
                          {detailSummary.auditsCount}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Legal & Company Profile */}
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                      Profil Legalitas &amp; Sertifikasi Halal UMKM
                    </h3>
                    {detailSummary.companyProfile ? (
                      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 text-xs">
                        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">
                              Nama Badan Usaha / Brand
                            </span>
                            <span className="font-bold text-slate-900">
                              {detailSummary.companyProfile.name || '-'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">
                              NIB / NPWP
                            </span>
                            <span className="font-mono font-bold text-slate-800">
                              NIB: {detailSummary.companyProfile.nib || '-'} • NPWP:{' '}
                              {detailSummary.companyProfile.npwp || '-'}
                            </span>
                          </div>
                        </div>

                        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="flex items-start gap-2">
                            <FileCheck2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                            <div>
                              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                Sertifikat Halal BPJPH
                              </span>
                              <span className="font-bold text-slate-800">
                                {detailSummary.companyProfile.certNumber || '-'}
                              </span>
                              <span className="block text-[11px] text-slate-500">
                                Berlaku s/d: {detailSummary.companyProfile.validUntil || '-'}
                              </span>
                            </div>
                          </div>

                          <div>
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">
                              Penyelia Halal
                            </span>
                            <span className="font-bold text-slate-800">
                              {detailSummary.companyProfile.halalSupervisor || '-'}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              SK/Cert: {detailSummary.companyProfile.supervisorCert || '-'}
                            </span>
                          </div>
                        </div>

                        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="flex items-start gap-2">
                            <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                            <div>
                              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                Alamat Usaha
                              </span>
                              <span className="text-slate-700">
                                {detailSummary.companyProfile.address || '-'}
                              </span>
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 text-slate-700">
                              <Phone className="w-3.5 h-3.5 text-slate-400" />
                              <span>{detailSummary.companyProfile.phone || '-'}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-slate-700">
                              <Landmark className="w-3.5 h-3.5 text-slate-400" />
                              <span>
                                {detailSummary.companyProfile.bankName || '-'}{' '}
                                {detailSummary.companyProfile.bankAccountNo
                                  ? `(${detailSummary.companyProfile.bankAccountNo})`
                                  : ''}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-500">
                        UMKM ini belum melengkapi dokumen profil perusahaan di menu Pengaturan.
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 sm:px-6 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <span className="text-[11px] text-slate-500 font-medium">
                UID: <code className="font-mono">{selectedUMKM.uid}</code>
              </span>
              <button
                type="button"
                onClick={handleCloseDetail}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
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
