import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Lock, Mail, User, Building2, Eye, EyeOff, UserPlus, LogIn, RefreshCw } from 'lucide-react';
import { loginWithEmail, registerWithEmail, loginWithGoogle } from '../firebase';

interface LoginScreenProps {
  logoUrl?: string;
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
      return 'Email ini sudah terdaftar. Silakan gunakan tab Masuk untuk login.';
    case 'auth/weak-password':
      return 'Password terlalu lemah. Minimal gunakan 6 karakter.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan login. Silakan tunggu beberapa saat sebelum mencoba lagi.';
    case 'auth/operation-not-allowed':
      return 'Login Email/Password belum diaktifkan di Firebase Console (Authentication → Sign-in method → Email/Password → Enable). Anda juga dapat masuk menggunakan Google di bawah.';
    case 'auth/popup-closed-by-user':
      return 'Popup login Google ditutup sebelum selesai. Silakan coba lagi.';
    default:
      return err?.message || 'Terjadi kesalahan autentikasi. Silakan coba lagi.';
  }
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ logoUrl }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Harap masukkan alamat email Anda.');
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
      if (password.length < 6) {
        setError('Password minimal terdiri dari 6 karakter.');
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
    } catch (err: any) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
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
    <div
      className="min-h-screen w-full flex items-center justify-center p-3 sm:p-4 selection:bg-[#087443] selection:text-white overflow-y-auto"
      style={{
        background: 'radial-gradient(ellipse at 85% 90%, #d87018 0%, #1c5b36 35%, #053b24 70%, #032b1a 100%)'
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="w-full max-w-[440px] bg-white rounded-2xl sm:rounded-[28px] p-6 sm:p-9 shadow-[0_25px_60px_rgba(0,0,0,0.35)] text-center relative border border-white/20 my-auto"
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
            <div className="px-7 py-3 rounded-2xl bg-white border border-emerald-100 shadow-[0_6px_20px_rgba(8,116,67,0.08)] flex items-center justify-center">
              <span className="text-[#087443] font-black tracking-wider text-base sm:text-lg select-none">
                MINSORA ERP
              </span>
            </div>
          )}
        </div>

        {/* Title & Subtitles */}
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#087443] tracking-tight m-0">
          MinSora
        </h1>
        <p className="text-xs font-semibold text-slate-500 mt-1 uppercase tracking-wide">
          Manajemen Usaha &amp; SJPH Halal
        </p>
        <p className="text-xs text-slate-500 mt-1.5 px-2 leading-relaxed font-normal">
          {mode === 'login'
            ? 'Masuk ke akun usaha Anda untuk mengelola produk, produksi, keuangan & SJPH.'
            : 'Daftarkan akun usaha baru. Data usaha Anda terisolasi aman di Cloud Firestore.'}
        </p>

        {/* Mode Switch Tabs */}
        <div className="mt-5 grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
          <button
            type="button"
            id="tab-login-mode"
            onClick={() => switchMode('login')}
            className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-[#087443] shadow-xs border border-emerald-100'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" /> Masuk
          </button>
          <button
            type="button"
            id="tab-register-mode"
            onClick={() => switchMode('register')}
            className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mode === 'register'
                ? 'bg-white text-[#087443] shadow-xs border border-emerald-100'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" /> Daftar Akun Baru
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold border border-rose-200 text-left flex items-start gap-2">
            <span className="text-rose-500 text-sm leading-none mt-0.5">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {/* Auth Form */}
        <form onSubmit={handleSubmit} className="mt-5 text-left space-y-3.5">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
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
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 pr-10 text-sm text-slate-900 focus:bg-white focus:border-[#087443] focus:ring-4 focus:ring-[#087443]/15 transition-all outline-none"
                  />
                  <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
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
                    placeholder="Contoh: PT Kuliner Berkah Nusantara"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 pr-10 text-sm text-slate-900 focus:bg-white focus:border-[#087443] focus:ring-4 focus:ring-[#087443]/15 transition-all outline-none"
                  />
                  <Building2 className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Email <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                id="login-email-input"
                type="email"
                autoComplete="email"
                autoFocus={mode === 'login'}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="nama@usahaanda.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 pr-10 text-sm text-slate-900 focus:bg-white focus:border-[#087443] focus:ring-4 focus:ring-[#087443]/15 transition-all outline-none"
              />
              <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Password <span className="text-rose-500">*</span>
            </label>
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
                placeholder={mode === 'register' ? 'Minimal 6 karakter' : 'Masukkan password'}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 pr-11 text-sm text-slate-900 focus:bg-white focus:border-[#087443] focus:ring-4 focus:ring-[#087443]/15 transition-all outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-2.5 p-1 text-slate-400 hover:text-slate-700 cursor-pointer transition-colors"
                title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            id="login-submit-btn"
            type="submit"
            disabled={isSubmitting}
            className="w-full mt-2 py-3 px-4 rounded-xl bg-[#087443] hover:bg-[#065e36] active:scale-[0.99] text-white font-bold text-sm tracking-wide shadow-[0_8px_20px_rgba(8,116,67,0.3)] transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" /> Memproses...
              </>
            ) : mode === 'login' ? (
              <>
                <Lock className="w-4 h-4" /> Masuk ke Dashboard
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" /> Daftar &amp; Mulai Usaha
              </>
            )}
          </button>
        </form>

        {/* Divider & Optional Google Sign-In */}
        <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
          <button
            type="button"
            id="google-login-btn"
            disabled={isSubmitting}
            onClick={handleGoogleLogin}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
            </svg>
            Masuk dengan Akun Google
          </button>
        </div>
      </motion.div>
    </div>
  );
};
