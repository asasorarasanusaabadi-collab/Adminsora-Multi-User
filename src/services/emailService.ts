import emailjs from '@emailjs/browser';
import { UserProfile } from '../types';

export interface EmailSendResult {
  sent: boolean;
  skipped?: boolean;
  message: string;
}

const DEFAULT_PURCHASE_LINK = 'https://minsora.id/token-aktivasi';

function getEmailJSConfig() {
  const serviceId = (import.meta.env.VITE_EMAILJS_SERVICE_ID || '').trim();
  const templateWelcome = (import.meta.env.VITE_EMAILJS_TEMPLATE_WELCOME || '').trim();
  const templateStatus = (import.meta.env.VITE_EMAILJS_TEMPLATE_STATUS || '').trim();
  const publicKey = (import.meta.env.VITE_EMAILJS_PUBLIC_KEY || '').trim();

  return {
    serviceId,
    templateWelcome,
    templateStatus,
    publicKey
  };
}

export function isEmailJSConfigured(type: 'welcome' | 'status' | 'any' = 'any'): boolean {
  const cfg = getEmailJSConfig();
  if (!cfg.serviceId || !cfg.publicKey) return false;
  if (type === 'welcome') return Boolean(cfg.templateWelcome);
  if (type === 'status') return Boolean(cfg.templateStatus);
  return Boolean(cfg.templateWelcome || cfg.templateStatus);
}

function sanitizeHttpUrl(rawUrl?: string, fallback = DEFAULT_PURCHASE_LINK): string {
  if (!rawUrl || typeof rawUrl !== 'string') return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function formatEmailDateID(isoOrDate?: string): string {
  if (!isoOrDate) return '-';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });
}

function getLoginOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://minsora.id';
}

/**
 * 1. Welcome & 90-Day Trial Email (VITE_EMAILJS_TEMPLATE_WELCOME)
 */
export async function sendWelcomeTrialEmail(
  user: UserProfile,
  tokenPurchaseLink?: string
): Promise<EmailSendResult> {
  const cfg = getEmailJSConfig();
  const recipientEmail = (user.email || '').trim();

  if (!recipientEmail) {
    return {
      sent: false,
      skipped: true,
      message: 'Alamat email user kosong sehingga email sambutan dilewati.'
    };
  }

  if (!cfg.serviceId || !cfg.templateWelcome || !cfg.publicKey) {
    console.warn(
      '[EmailService] Kunci EmailJS (VITE_EMAILJS_SERVICE_ID / VITE_EMAILJS_TEMPLATE_WELCOME / VITE_EMAILJS_PUBLIC_KEY) belum dikonfigurasi. Pengiriman email selamat datang dilewati.'
    );
    return {
      sent: false,
      skipped: true,
      message: 'Konfigurasi EmailJS belum lengkap di environment variables.'
    };
  }

  const templateParams = {
    user_name: user.ownerName || 'Pemilik Usaha',
    user_email: recipientEmail,
    business_name: user.businessName || 'Usaha MinSora',
    registered_date: formatEmailDateID(user.registeredAt || user.createdAt || new Date().toISOString()),
    expired_date: formatEmailDateID(user.expiredAt),
    token_purchase_link: sanitizeHttpUrl(tokenPurchaseLink, DEFAULT_PURCHASE_LINK),
    login_link: getLoginOrigin()
  };

  try {
    await emailjs.send(cfg.serviceId, cfg.templateWelcome, templateParams, {
      publicKey: cfg.publicKey
    });
    return {
      sent: true,
      message: `Detail masa aktif gratis 3 bulan (90 hari) telah dikirim ke ${recipientEmail}.`
    };
  } catch (err: any) {
    const errText = err?.text || err?.message || 'Gagal mengirim email via EmailJS.';
    console.warn('[EmailService] sendWelcomeTrialEmail error:', errText);
    return {
      sent: false,
      message: `Gagal mengirim email sambutan: ${errText}`
    };
  }
}

/**
 * 2. Account Locked & Token Link Email (VITE_EMAILJS_TEMPLATE_STATUS)
 */
export async function sendAccountLockedTokenEmail(
  user: UserProfile,
  tokenPurchaseLink: string
): Promise<EmailSendResult> {
  const cfg = getEmailJSConfig();
  const recipientEmail = (user.email || '').trim();

  if (!recipientEmail) {
    return {
      sent: false,
      skipped: true,
      message: 'Alamat email user tidak tersedia.'
    };
  }

  if (!cfg.serviceId || !cfg.templateStatus || !cfg.publicKey) {
    console.warn(
      '[EmailService] Kunci EmailJS (VITE_EMAILJS_SERVICE_ID / VITE_EMAILJS_TEMPLATE_STATUS / VITE_EMAILJS_PUBLIC_KEY) belum dikonfigurasi. Email penguncian dilewati.'
    );
    return {
      sent: false,
      skipped: true,
      message: 'Kunci EmailJS belum diisi (VITE_EMAILJS_TEMPLATE_STATUS / PUBLIC_KEY).'
    };
  }

  const templateParams = {
    user_name: user.ownerName || 'Pemilik Usaha',
    user_email: recipientEmail,
    business_name: user.businessName || 'Usaha MinSora',
    expired_date: formatEmailDateID(user.expiredAt),
    subject_line: 'Masa Pakai Gratis Berakhir — Perpanjang Akun MinSora',
    main_message:
      'Masa pakai gratis 3 bulan (unlimited) untuk akun usaha Anda telah berakhir sehingga akses akun saat ini terkunci.',
    account_status: 'Terkunci (Menunggu Pembelian Token)',
    next_step_title: 'Langkah Mengaktifkan Kembali Akun',
    next_step_detail:
      '1. Lakukan pembelian Token Berbayar melalui tautan di bawah. 2. Buka halaman login MinSora dan unggah bukti pembelian token untuk diverifikasi Admin.',
    action_link: sanitizeHttpUrl(tokenPurchaseLink, DEFAULT_PURCHASE_LINK)
  };

  try {
    await emailjs.send(cfg.serviceId, cfg.templateStatus, templateParams, {
      publicKey: cfg.publicKey
    });
    return {
      sent: true,
      message: `Email link pembelian token berhasil dikirim ke ${recipientEmail}.`
    };
  } catch (err: any) {
    const errText = err?.text || err?.message || 'Gagal mengirim email via EmailJS.';
    console.warn('[EmailService] sendAccountLockedTokenEmail error:', errText);
    return {
      sent: false,
      message: `Gagal mengirim email link token: ${errText}`
    };
  }
}

/**
 * 3. Token Verified & Account Reactivated Email (VITE_EMAILJS_TEMPLATE_STATUS)
 */
export async function sendTokenVerifiedEmail(
  user: UserProfile,
  tokenPackage: string,
  newExpiredDate: string
): Promise<EmailSendResult> {
  const cfg = getEmailJSConfig();
  const recipientEmail = (user.email || '').trim();

  if (!recipientEmail) {
    return {
      sent: false,
      skipped: true,
      message: 'Alamat email user tidak tersedia.'
    };
  }

  if (!cfg.serviceId || !cfg.templateStatus || !cfg.publicKey) {
    console.warn(
      '[EmailService] Kunci EmailJS (VITE_EMAILJS_SERVICE_ID / VITE_EMAILJS_TEMPLATE_STATUS / VITE_EMAILJS_PUBLIC_KEY) belum dikonfigurasi. Email verifikasi dilewati.'
    );
    return {
      sent: false,
      skipped: true,
      message: 'Kunci EmailJS belum diisi (VITE_EMAILJS_TEMPLATE_STATUS / PUBLIC_KEY).'
    };
  }

  const templateParams = {
    user_name: user.ownerName || 'Pemilik Usaha',
    user_email: recipientEmail,
    business_name: user.businessName || 'Usaha MinSora',
    expired_date: formatEmailDateID(newExpiredDate),
    subject_line: 'Verifikasi Berhasil! Akun MinSora Sudah Aktif Kembali',
    main_message:
      'Bukti pembelian token Anda telah berhasil diverifikasi oleh Admin. Kunci akun kini telah dibuka dan Anda dapat login kembali.',
    account_status: 'Aktif (Terverifikasi)',
    next_step_title: 'Informasi Akses Akun',
    next_step_detail: `Paket Token: ${tokenPackage}. Silakan masuk kembali ke aplikasi MinSora menggunakan tombol di bawah.`,
    action_link: getLoginOrigin()
  };

  try {
    await emailjs.send(cfg.serviceId, cfg.templateStatus, templateParams, {
      publicKey: cfg.publicKey
    });
    return {
      sent: true,
      message: `Email konfirmasi aktivasi akun berhasil dikirim ke ${recipientEmail}.`
    };
  } catch (err: any) {
    const errText = err?.text || err?.message || 'Gagal mengirim email via EmailJS.';
    console.warn('[EmailService] sendTokenVerifiedEmail error:', errText);
    return {
      sent: false,
      message: `Gagal mengirim email verifikasi: ${errText}`
    };
  }
}
