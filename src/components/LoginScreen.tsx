import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
  useReducedMotion
} from 'motion/react';
import {
  Lock,
  Mail,
  User,
  Building2,
  Eye,
  EyeOff,
  UserPlus,
  LogIn,
  RefreshCw,
  KeyRound,
  CheckCircle2,
  ArrowLeft,
  ArrowDown,
  Menu,
  X,
  Store,
  Download
} from 'lucide-react';
import {
  loginWithEmail,
  registerWithEmail,
  loginWithGoogle,
  sendPasswordReset
} from '../firebase';
import { LoginScrollShowcase } from './LoginScrollShowcase';
import { VantaHeroBackground } from './VantaHeroBackground';
import { RoughHighlight } from './RoughHighlight';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface LoginScreenProps {
  logoUrl?: string;
  onOpenOfflinePOS?: () => void;
}

function mapFirebaseAuthError(err: any): string {
  const code = err?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Format email tidak valid. Harap periksa kembali alamat email Anda.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email atau password salah. Silakan periksa kembali atau daftar akun baru.';
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan gunakan tab Masuk atau klik Lupa Password.';
    case 'auth/weak-password':
      return 'Password terlalu lemah. Gunakan minimal 8 karakter kombinasi huruf dan angka.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan login. Silakan tunggu beberapa saat sebelum mencoba lagi.';
    case 'auth/operation-not-allowed':
      return 'Metode login ini belum diaktifkan di Firebase Console (Authentication → Sign-in method).';
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      return `Domain "${host || 'aplikasi ini'}" belum didaftarkan di Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    case 'auth/popup-blocked':
      return 'Popup login Google diblokir oleh browser. Izinkan popup untuk situs ini lalu coba lagi.';
    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah. Pastikan perangkat terhubung dan coba lagi.';
    case 'auth/popup-closed-by-user':
      return 'Popup login Google ditutup sebelum selesai. Silakan coba lagi.';
    default:
      return err?.message || 'Terjadi kesalahan autentikasi. Silakan coba lagi.';
  }
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ logoUrl, onOpenOfflinePOS }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [iosTip, setIosTip] = useState(false);
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const shouldReduceMotion = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll();
  const smoothScrollProgress = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001
  });

  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start']
  });

  const heroCopyY = useTransform(
    heroScrollProgress,
    [0, 1],
    shouldReduceMotion || !isDesktop ? [0, 0] : [0, 36]
  );
  const heroCopyOpacity = useTransform(
    heroScrollProgress,
    [0, 0.85],
    shouldReduceMotion || !isDesktop ? [1, 1] : [1, 0.35]
  );

  const switchMode = (nextMode: 'login' | 'register' | 'reset') => {
    setMode(nextMode);
    setError('');
    setInfoMessage('');
    if (nextMode !== 'register') {
      setConfirmPassword('');
    }
  };

  const handleJumpToAuth = (targetMode: 'login' | 'register') => {
    setIsMobileMenuOpen(false);
    switchMode(targetMode);
    const portal = document.getElementById('auth-portal');
    if (portal) {
      portal.scrollIntoView({
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
        block: 'center'
      });
    }
    window.setTimeout(() => {
      const targetInput =
        targetMode === 'register'
          ? document.getElementById('register-owner-input')
          : document.getElementById('login-email-input');
      if (targetInput instanceof HTMLInputElement) {
        targetInput.focus({ preventScroll: true });
      }
    }, 320);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Harap masukkan alamat email Anda.');
      return;
    }

    if (mode === 'reset') {
      setIsSubmitting(true);
      try {
        await sendPasswordReset(cleanEmail);
        setInfoMessage(
          'Tautan reset password telah dikirim jika email tersebut terdaftar. Silakan periksa kotak masuk atau folder Spam Anda.'
        );
      } catch (err: any) {
        setError(mapFirebaseAuthError(err));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!password) {
      setError('Harap masukkan password Anda.');
      return;
    }

    if (mode === 'register') {
      if (!ownerName.trim()) {
        setError('Harap masukkan Nama Pemilik usaha.');
        return;
      }
      if (!businessName.trim()) {
        setError('Harap masukkan Nama Usaha Anda.');
        return;
      }
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        setError('Password baru minimal 8 karakter dan wajib menggabungkan huruf serta angka.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Konfirmasi password tidak cocok. Harap periksa kembali.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(cleanEmail, password);
      } else {
        await registerWithEmail({
          email: cleanEmail,
          password,
          ownerName: ownerName.trim(),
          businessName: businessName.trim()
        });
      }
      setPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setInfoMessage('');
    setIsSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#053522] selection:bg-[#087443] selection:text-white">
      {/* STICKY 3-ZONE TOP BAR WITH SCROLL PROGRESS */}
      <header className="sticky top-0 z-50 bg-[#053522]/92 backdrop-blur-md border-b border-white/10">
        <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 h-14 sm:h-[72px] flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Clean Brand Lockup */}
          <a
            href="#top"
            className="text-lg sm:text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 min-h-[44px] inline-flex items-center"
          >
            MinSora
          </a>

          {/* Zone 2: Single-line Anchor Navigation (Desktop) */}
          <nav
            aria-label="Navigasi Pengenalan MinSora"
            className="hidden md:flex items-center gap-7 lg:gap-10 text-sm lg:text-[15px] font-semibold text-emerald-100/85"
          >
            <a
              href="#alur-kerja"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Alur Kerja
            </a>
            <a
              href="#fitur"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Modul ERP
            </a>
            <a
              href="#keamanan"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Keamanan
            </a>
            <a
              href="#pajak"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Pajak UMKM
            </a>
          </nav>

          {/* Zone 3: Single Primary Action + Mobile Menu Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleJumpToAuth(mode === 'register' ? 'login' : 'register')}
              className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-lg bg-[#f47b20] hover:bg-[#df6b13] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {mode === 'register' ? 'Masuk Akun' : 'Mulai Usaha'}
            </button>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-expanded={isMobileMenuOpen}
              aria-label={isMobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              className="md:hidden min-h-[44px] min-w-[44px] rounded-lg border border-white/15 bg-white/10 text-white flex items-center justify-center cursor-pointer hover:bg-white/15 transition-colors"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Section Drawer */}
        {isMobileMenuOpen && (
          <nav
            aria-label="Menu Navigasi Mobile"
            className="md:hidden border-t border-white/10 bg-[#042b1b]/98 px-4 py-2.5 grid grid-cols-2 gap-1.5"
          >
            {[
              { href: '#alur-kerja', label: 'Alur Kerja' },
              { href: '#fitur', label: 'Modul ERP' },
              { href: '#keamanan', label: 'Keamanan Data' },
              { href: '#pajak', label: 'Pajak UMKM' }
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className="min-h-[44px] px-3 rounded-lg text-sm font-semibold text-emerald-100 hover:text-white hover:bg-white/10 flex items-center transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>
        )}

        {/* Continuous Scroll Progress Hairline */}
        <motion.div
          aria-hidden="true"
          className="h-[2px] w-full bg-[#f47b20] origin-left"
          style={{ scaleX: shouldReduceMotion ? 0 : smoothScrollProgress }}
        />
      </header>

      {/* ABOVE-THE-FOLD HERO + AUTH PORTAL */}
      <section
        id="top"
        ref={heroRef}
        className="relative overflow-hidden bg-[#053522] scroll-mt-16 lg:min-h-[calc(100vh-72px)] lg:flex lg:items-center"
      >
        {/* Vanta.js NET WebGL Background (Emerald/Teal, reduced density on mobile) */}
        <VantaHeroBackground className="absolute inset-0 z-0" />
        {/* Measured Contrast Scrim for WCAG AA Legibility */}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-0 pointer-events-none bg-linear-to-tr from-[#032618]/80 via-[#053522]/45 to-[#c96416]/15"
        />

        <div className="relative z-10 w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 py-6 sm:py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Column: Editorial Value Proposition */}
            <motion.div
              style={{ y: heroCopyY, opacity: heroCopyOpacity }}
              className="lg:col-span-7 text-white space-y-5 sm:space-y-6 order-2 lg:order-1"
            >
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.16em] text-[#f9a664]">
                SISTEM MANAJEMEN UMKM · MULTI-TENANT CLOUD
              </p>

              <h1
                className="font-extrabold tracking-tight leading-[1.1] text-white"
                style={{
                  fontSize: 'clamp(1.9rem, 3.8vw, 3.75rem)',
                  textWrap: 'balance'
                }}
              >
                Kendali penuh produksi,{' '}
                <RoughHighlight type="underline" color="#f47b20" strokeWidth={3} delay={250}>
                  HPP, dan keuangan
                </RoughHighlight>{' '}
                usaha Anda.
              </h1>

              <p className="text-base sm:text-lg text-emerald-100/90 leading-relaxed max-w-xl">
                Catat stok bahan baku, jalankan batch produksi beserta cetak label 10×15 cm, hitung HPP akurat, buat invoice penjualan, hingga rekap pajak PP 20/2026 dalam satu ruang kerja cloud terisolasi.
              </p>

              {/* Hairline Operational Highlights */}
              <div className="pt-4 border-t border-white/15 grid grid-cols-3 gap-3 sm:gap-6 max-w-xl">
                <div className="min-w-0">
                  <p className="font-mono-erp text-sm sm:text-xl font-extrabold text-white truncate">
                    10×15 cm
                  </p>
                  <p className="text-[11px] sm:text-xs text-emerald-100/75 mt-1 leading-snug">
                    Label produksi siap cetak
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="font-mono-erp text-sm sm:text-xl font-extrabold text-white truncate">
                    PP 20/2026
                  </p>
                  <p className="text-[11px] sm:text-xs text-emerald-100/75 mt-1 leading-snug">
                    Rekap PPh Final 0,5%
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="font-mono-erp text-sm sm:text-xl font-extrabold text-white truncate">
                    Terisolasi
                  </p>
                  <p className="text-[11px] sm:text-xs text-emerald-100/75 mt-1 leading-snug">
                    Data terpisah per usaha
                  </p>
                </div>
              </div>

              <div className="pt-1">
                <a
                  href="#alur-kerja"
                  className="min-h-[44px] inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-100 hover:text-white transition-colors"
                >
                  <span>Gulir untuk jelajahi alur kerja MinSora</span>
                  <ArrowDown className="w-4 h-4 text-[#f47b20]" />
                </a>
              </div>
            </motion.div>

            {/* Right Column: Zero-Latency Auth Portal */}
            <div
              id="auth-portal"
              className="lg:col-span-5 flex flex-col items-center lg:items-end order-1 lg:order-2 scroll-mt-20"
            >
              <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                className="w-full max-w-[460px] lg:max-w-[500px] bg-white rounded-2xl sm:rounded-[26px] p-5 sm:p-8 shadow-[0_28px_70px_rgba(0,0,0,0.38)] text-center relative border border-white/25"
              >
                {/* Logo / Badge */}
                <div className="flex justify-center mb-3.5">
                  {logoUrl ? (
                    <div className="px-6 py-3 rounded-2xl bg-white border border-slate-100 shadow-[0_4px_16px_rgba(0,0,0,0.06)] flex items-center justify-center">
                      <img
                        src={logoUrl}
                        alt="Logo Usaha"
                        className="h-11 max-w-[160px] object-contain"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  ) : (
                    <div className="px-6 py-2.5 rounded-xl bg-white border border-emerald-100 shadow-[0_4px_16px_rgba(8,116,67,0.08)] flex items-center justify-center">
                      <span className="text-[#087443] font-black tracking-wider text-base select-none">
                        MINSORA ERP
                      </span>
                    </div>
                  )}
                </div>

                {/* Title & Subtitles */}
                <h2 className="text-2xl sm:text-[26px] font-extrabold text-[#087443] tracking-tight m-0">
                  Portal Akun Usaha
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1.5 px-2 leading-relaxed font-normal">
                  {mode === 'login'
                    ? 'Masuk ke akun usaha Anda untuk mengelola produk, produksi, keuangan & pajak.'
                    : mode === 'register'
                    ? 'Daftarkan akun usaha baru. Data usaha Anda terisolasi aman di Cloud Firestore.'
                    : 'Masukkan email terdaftar Anda untuk menerima tautan reset password.'}
                </p>

                {/* Mode Switch Tabs */}
                {mode !== 'reset' ? (
                  <div className="mt-5 grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                    <button
                      type="button"
                      id="tab-login-mode"
                      onClick={() => switchMode('login')}
                      className={`min-h-[44px] py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                        mode === 'login'
                          ? 'bg-white text-[#087443] shadow-xs border border-emerald-100'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <LogIn className="w-4 h-4 shrink-0" /> Masuk
                    </button>
                    <button
                      type="button"
                      id="tab-register-mode"
                      onClick={() => switchMode('register')}
                      className={`min-h-[44px] py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                        mode === 'register'
                          ? 'bg-white text-[#087443] shadow-xs border border-emerald-100'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <UserPlus className="w-4 h-4 shrink-0" /> Daftar Akun Baru
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 flex justify-start">
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="min-h-[44px] px-2 text-xs font-bold text-[#087443] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Halaman Masuk
                    </button>
                  </div>
                )}

                {error && (
                  <div className="mt-4 p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold border border-rose-200 text-left flex items-start gap-2">
                    <span className="text-rose-500 text-sm leading-none mt-0.5">⚠️</span>
                    <span>{error}</span>
                  </div>
                )}

                {infoMessage && (
                  <div className="mt-4 p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold border border-emerald-200 text-left flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{infoMessage}</span>
                  </div>
                )}

                {/* Auth Form */}
                <form onSubmit={handleSubmit} className="mt-5 text-left space-y-3.5">
                  {mode === 'register' && (
                    <>
                      <div>
                        <label className="block text-xs sm:text-[13px] font-bold text-slate-800 mb-1">
                          Nama Pemilik <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            id="register-owner-input"
                            type="text"
                            value={ownerName}
                            onChange={(e) => {
                              setOwnerName(e.target.value);
                              if (error) setError('');
                            }}
                            placeholder="Contoh: Budi Santoso"
                            className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 pr-10 text-base sm:text-[15px] text-slate-900 focus:bg-white focus:border-[#087443] focus:ring-4 focus:ring-[#087443]/15 transition-all outline-none"
                          />
                          <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs sm:text-[13px] font-bold text-slate-800 mb-1">
                          Nama Usaha <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            id="register-business-input"
                            type="text"
                            value={businessName}
                            onChange={(e) => {
                              setBusinessName(e.target.value);
                              if (error) setError('');
                            }}
                            placeholder="Contoh: Kuliner Berkah Nusantara"
                            className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 pr-10 text-base sm:text-[15px] text-slate-900 focus:bg-white focus:border-[#087443] focus:ring-4 focus:ring-[#087443]/15 transition-all outline-none"
                          />
                          <Building2 className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
                        </div>
                      </div>
                    </>
                  )}

                  <div>
                    <label className="block text-xs sm:text-[13px] font-bold text-slate-800 mb-1">
                      Email <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="login-email-input"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (error) setError('');
                        }}
                        placeholder="nama@usahaanda.com"
                        className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 pr-10 text-base sm:text-[15px] text-slate-900 focus:bg-white focus:border-[#087443] focus:ring-4 focus:ring-[#087443]/15 transition-all outline-none"
                      />
                      <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
                    </div>
                  </div>

                  {mode !== 'reset' && (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs sm:text-[13px] font-bold text-slate-800">
                          Password <span className="text-rose-500">*</span>
                        </label>
                        {mode === 'login' && (
                          <button
                            type="button"
                            onClick={() => switchMode('reset')}
                            className="min-h-[44px] px-1 text-xs font-bold text-[#087443] hover:underline cursor-pointer flex items-center"
                          >
                            Lupa Password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          id="login-password-input"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (error) setError('');
                          }}
                          placeholder={
                            mode === 'register'
                              ? 'Min. 8 karakter (huruf & angka)'
                              : 'Masukkan password'
                          }
                          className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 pr-12 text-base sm:text-[15px] text-slate-900 focus:bg-white focus:border-[#087443] focus:ring-4 focus:ring-[#087443]/15 transition-all outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer transition-colors"
                          title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {mode === 'register' && (
                    <div>
                      <label className="block text-xs sm:text-[13px] font-bold text-slate-800 mb-1">
                        Konfirmasi Password <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="register-confirm-password-input"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (error) setError('');
                        }}
                        placeholder="Ulangi password Anda"
                        className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-base sm:text-[15px] text-slate-900 focus:bg-white focus:border-[#087443] focus:ring-4 focus:ring-[#087443]/15 transition-all outline-none"
                      />
                    </div>
                  )}

                  <button
                    id="login-submit-btn"
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[46px] mt-2 py-3 px-4 rounded-xl bg-[#087443] hover:bg-[#065e36] active:scale-[0.99] text-white font-bold text-sm sm:text-[15px] tracking-wide shadow-[0_8px_20px_rgba(8,116,67,0.3)] transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin shrink-0" /> Memproses...
                      </>
                    ) : mode === 'login' ? (
                      <>
                        <Lock className="w-4 h-4 shrink-0" /> Masuk ke Dashboard
                      </>
                    ) : mode === 'register' ? (
                      <>
                        <UserPlus className="w-4 h-4 shrink-0" /> Daftar &amp; Mulai Usaha
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-4 h-4 shrink-0" /> Kirim Tautan Reset Password
                      </>
                    )}
                  </button>
                </form>

                {/* Divider & Optional Google Sign-In */}
                {mode !== 'reset' && (
                  <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
                    <button
                      type="button"
                      id="google-login-btn"
                      disabled={isSubmitting}
                      onClick={handleGoogleLogin}
                      className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap"
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                        />
                      </svg>
                      Masuk dengan Akun Google
                    </button>

                    {(onOpenOfflinePOS || (!isInstalled && (isInstallable || isIOS))) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {onOpenOfflinePOS && (
                          <button
                            type="button"
                            onClick={onOpenOfflinePOS}
                            className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#087443] font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Store className="w-4 h-4 shrink-0" />
                            <span>Kasir Offline (POS)</span>
                          </button>
                        )}
                        {!isInstalled && (isInstallable || isIOS) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isInstallable) install();
                              else setIosTip((v) => !v);
                            }}
                            className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Download className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span>Install Aplikasi ke HP</span>
                          </button>
                        )}
                      </div>
                    )}

                    {iosTip && (
                      <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-left">
                        Di iPhone/iPad Safari: ketuk ikon <b>Share</b> di bawah lalu pilih{' '}
                        <b>Add to Home Screen</b> untuk menginstal Kasir Minsora.
                      </p>
                    )}
                  </div>
                )}
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* SCROLL CRAFT SHOWCASE BELOW THE HERO */}
      <LoginScrollShowcase onRequestAuth={handleJumpToAuth} />
    </div>
  );
};
