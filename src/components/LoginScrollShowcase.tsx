import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  motion,
  useScroll,
  useTransform,
  useReducedMotion
} from 'motion/react';
import {
  Package,
  Factory,
  Printer,
  Receipt,
  TrendingUp,
  ShieldCheck,
  Database,
  WifiOff,
  FileSpreadsheet,
  ArrowUpRight,
  Check,
  Lock,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { Lottie, type LottieHandle } from 'lottie-react';
import { RoughHighlight } from './RoughHighlight';
import { businessErpLottieData } from '../assets/businessErpLottie';

gsap.registerPlugin(ScrollTrigger);

interface LoginScrollShowcaseProps {
  onRequestAuth: (mode: 'login' | 'register') => void;
}

interface WorkflowStep {
  number: string;
  id: string;
  title: string;
  subtitle: string;
  description: string;
  metrics: { label: string; value: string }[];
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    number: '01',
    id: 'master-data',
    title: 'Master Produk & Resep Bahan Baku',
    subtitle: 'Kendali SKU, satuan, dan ambang stok minimum dalam satu daftar.',
    description:
      'Catat setiap bahan baku dan produk jadi lengkap dengan komposisi resep (BOM). Setiap pembelian bahan langsung memperbarui harga rata-rata dan stok gudang Anda.',
    metrics: [
      { label: 'Struktur', value: 'SKU & Resep BOM' },
      { label: 'Pemantauan', value: 'Peringatan Stok Minimum' }
    ]
  },
  {
    number: '02',
    id: 'produksi-label',
    title: 'Batch Produksi & Cetak Label 10×15 cm',
    subtitle: 'Potong stok bahan otomatis dan cetak stiker siap tempel.',
    description:
      'Setiap kali Anda menjalankan batch produksi, MinSora menghitung pemakaian bahan baku dan menghasilkan kode batch serta pratinjau label ukuran standar 10×15 cm.',
    metrics: [
      { label: 'Ukuran Label', value: '10 × 15 cm & 2-Kolom' },
      { label: 'Pelacakan', value: 'Kode Batch & Kedaluwarsa' }
    ]
  },
  {
    number: '03',
    id: 'hpp-penjualan',
    title: 'Kalkulasi HPP & Invoice Penjualan',
    subtitle: 'Ketahui margin bersih per produk sebelum menentukan harga jual.',
    description:
      'Harga Pokok Produksi dihitung dari biaya bahan, tenaga kerja, dan overhead. Buat faktur penjualan pelanggan dengan status lunas atau piutang secara langsung.',
    metrics: [
      { label: 'Kalkulasi', value: 'HPP per Unit Akurat' },
      { label: 'Dokumen', value: 'Faktur & Surat Jalan' }
    ]
  },
  {
    number: '04',
    id: 'kas-pajak',
    title: 'Arus Kas & Rekap Pajak UMKM',
    subtitle: 'Laporan laba rugi bulanan dan estimasi PPh Final 0,5%.',
    description:
      'Semua transaksi pemasukan, pengeluaran operasional, dan omzet penjualan terakumulasi otomatis menjadi laporan arus kas serta rekap pajak PP 20/2026 siap ekspor.',
    metrics: [
      { label: 'Kepatuhan', value: 'Rekap PPh Final 0,5%' },
      { label: 'Ekspor', value: 'CSV & Cetak A4 Rapi' }
    ]
  }
];

function renderStagePreview(stepIndex: number) {
  if (stepIndex === 0) {
    return (
      <div className="space-y-3.5">
        <div className="flex items-center justify-between text-xs text-emerald-200/80">
          <span className="flex items-center gap-1.5 font-semibold">
            <Package className="w-4 h-4 text-[#f47b20]" />
            Daftar Bahan Baku &amp; Produk Jadi
          </span>
          <span className="font-mono-erp text-[11px]">UNIT: GRAM / PCS</span>
        </div>

        <div className="rounded-2xl bg-white text-slate-900 p-4 space-y-2.5 border border-emerald-900/10">
          {[
            {
              sku: 'BHN-001',
              name: 'Tepung Premix Nusantara',
              stock: '42.5 kg',
              cost: 'Rp 18.500 / kg',
              status: 'Stok Aman'
            },
            {
              sku: 'BHN-004',
              name: 'Gula Aren Organik Cair',
              stock: '8.2 ltr',
              cost: 'Rp 34.000 / ltr',
              status: 'Perlu Restock'
            },
            {
              sku: 'PRD-012',
              name: 'Kopi Susu Kemasan 250ml',
              stock: '180 pcs',
              cost: 'HPP Rp 6.850',
              status: 'Siap Jual'
            }
          ].map((row) => (
            <div
              key={row.sku}
              className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 pb-2.5 last:pb-0 border-b last:border-b-0 border-slate-100"
            >
              <div>
                <p className="font-mono-erp text-[11px] font-bold text-[#087443]">{row.sku}</p>
                <p className="text-xs sm:text-sm font-bold text-slate-900">{row.name}</p>
              </div>
              <div className="text-right">
                <p className="font-mono-erp text-xs font-bold text-slate-800">{row.stock}</p>
                <p className="text-[11px] text-slate-500">
                  {row.cost} ·{' '}
                  <span
                    className={
                      row.status === 'Perlu Restock'
                        ? 'text-[#d87018] font-bold'
                        : 'text-[#087443] font-semibold'
                    }
                  >
                    {row.status}
                  </span>
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-white/10 p-3 border border-white/10">
            <p className="text-[11px] text-emerald-200/80 uppercase tracking-wider">Potong Stok Resep</p>
            <p className="text-xs sm:text-sm font-bold mt-0.5">Otomatis per Batch</p>
          </div>
          <div className="rounded-xl bg-white/10 p-3 border border-white/10">
            <p className="text-[11px] text-emerald-200/80 uppercase tracking-wider">Pemasok Bahan</p>
            <p className="text-xs sm:text-sm font-bold mt-0.5">Riwayat Harga Terpantau</p>
          </div>
        </div>
      </div>
    );
  }

  if (stepIndex === 1) {
    return (
      <div className="space-y-3.5">
        <div className="flex items-center justify-between text-xs text-emerald-200/80">
          <span className="flex items-center gap-1.5 font-semibold">
            <Printer className="w-4 h-4 text-[#f47b20]" />
            Pratinjau Label Produksi 10 × 15 cm
          </span>
          <span className="font-mono-erp text-[11px]">SKALA PRESISI 1:1</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-center">
          <div className="sm:col-span-7 bg-white text-slate-900 rounded-xl p-4 border-2 border-dashed border-slate-300 shadow-sm">
            <div className="flex items-start justify-between border-b border-slate-200 pb-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  KULINER NUSANTARA
                </p>
                <p className="text-sm font-extrabold text-slate-900 leading-tight mt-0.5">
                  Kopi Susu Gula Aren 250ml
                </p>
              </div>
              <span className="font-mono-erp text-[11px] font-bold text-[#087443]">10×15</span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-slate-400 block">Kode Batch</span>
                <span className="font-mono-erp font-bold text-slate-900">BTH-2611-04</span>
              </div>
              <div>
                <span className="text-slate-400 block">Baik Digunakan</span>
                <span className="font-mono-erp font-bold text-slate-900">14 Des 2026</span>
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-200 flex items-center justify-between">
              <div className="flex gap-0.5 h-6 items-end" aria-hidden="true">
                {[3, 1, 2, 3, 1, 1, 3, 2, 1, 2, 3, 1, 2, 1, 3, 2].map((w, i) => (
                  <span key={i} className="bg-slate-900 h-full inline-block" style={{ width: `${w * 1.5}px` }} />
                ))}
              </div>
              <span className="font-mono-erp text-[10px] font-semibold text-slate-600">NETTO 250 ML</span>
            </div>
          </div>

          <div className="sm:col-span-5 space-y-2.5">
            <div className="rounded-xl bg-white/10 p-3.5 border border-white/10">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Factory className="w-4 h-4 text-[#f47b20]" />
                Output Batch
              </div>
              <p className="font-mono-erp text-lg font-bold mt-1">120 Botol</p>
              <p className="text-[11px] text-emerald-100/75 mt-0.5">
                Stok produk bertambah &amp; bahan terpotong otomatis.
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-3.5 border border-white/10">
              <p className="text-[11px] text-emerald-200/80 uppercase tracking-wider">Opsi Cetak</p>
              <p className="text-xs font-semibold mt-1">Portrait 10×15 cm atau 2-Kolom PDF</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (stepIndex === 2) {
    return (
      <div className="space-y-3.5">
        <div className="flex items-center justify-between text-xs text-emerald-200/80">
          <span className="flex items-center gap-1.5 font-semibold">
            <Receipt className="w-4 h-4 text-[#f47b20]" />
            Struktur HPP &amp; Margin Penjualan
          </span>
          <span className="font-mono-erp text-[11px]">INV-2026-089</span>
        </div>

        <div className="rounded-2xl bg-white text-slate-900 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <p className="text-xs text-slate-500">Pelanggan · Reseller</p>
              <p className="text-sm font-bold text-slate-900">Toko Kopi Harmoni Jakarta</p>
            </div>
            <span className="font-mono-erp text-xs font-bold text-[#087443]">LUNAS</span>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Biaya Bahan &amp; Kemasan</span>
              <span className="font-mono-erp font-semibold text-slate-900">Rp 5.100 / unit</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Tenaga Kerja &amp; Overhead</span>
              <span className="font-mono-erp font-semibold text-slate-900">Rp 1.750 / unit</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <span className="font-bold text-slate-800">Total HPP Produksi</span>
              <span className="font-mono-erp font-bold text-slate-900">Rp 6.850 / unit</span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold text-[#087443]">Harga Jual &amp; Margin Kotor</span>
              <span className="font-mono-erp font-bold text-[#087443]">Rp 14.000 (+51,1%)</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between text-xs text-emerald-200/80">
        <span className="flex items-center gap-1.5 font-semibold">
          <TrendingUp className="w-4 h-4 text-[#f47b20]" />
          Ikhtisar Keuangan &amp; PP 20/2026
        </span>
        <span className="font-mono-erp text-[11px]">TARIF FINAL 0,5%</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white text-slate-900 p-4">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Omzet Kotor Bulan Berjalan
          </p>
          <p className="font-mono-erp text-xl font-extrabold text-slate-900 mt-1">Rp 38.450.000</p>
          <p className="text-[11px] text-[#087443] font-semibold mt-1">
            Terakumulasi dari 42 faktur penjualan
          </p>
        </div>
        <div className="rounded-2xl bg-white text-slate-900 p-4">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Estimasi PPh Final (0,5%)
          </p>
          <p className="font-mono-erp text-xl font-extrabold text-[#d87018] mt-1">Rp 192.250</p>
          <p className="text-[11px] text-slate-500 mt-1">Siap salin kode billing &amp; cetak rekap</p>
        </div>
      </div>

      <div className="rounded-xl bg-white/10 p-3.5 border border-white/10 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-white">Arus Kas Masuk vs Pengeluaran Operasional</p>
          <p className="text-[11px] text-emerald-100/80 mt-0.5">
            Pembelian bahan, gaji, dan biaya utilitas tercatat rapi dalam buku kas.
          </p>
        </div>
        <FileSpreadsheet className="w-6 h-6 text-[#f47b20] shrink-0" />
      </div>
    </div>
  );
}

export const LoginScrollShowcase: React.FC<LoginScrollShowcaseProps> = ({
  onRequestAuth
}) => {
  const shouldReduceMotion = useReducedMotion();
  const pinWrapperRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const tabsTrackRef = useRef<HTMLDivElement>(null);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);
  const bentoRef = useRef<HTMLDivElement>(null);
  const featureLottieRef = useRef<LottieHandle>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  useEffect(() => {
    featureLottieRef.current?.setSpeed(0.6);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // GSAP matchMedia: Desktop (min-width: 768px) uses pinned horizontal scroll,
  // Mobile (< 768px) leaves native horizontal finger-swipe carousel untouched.
  useEffect(() => {
    const mm = gsap.matchMedia();

    mm.add('(min-width: 768px)', () => {
      const wrapper = pinWrapperRef.current;
      const track = trackRef.current;
      if (!wrapper || !track) return;

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (prefersReduced) {
        gsap.set(track, { clearProps: 'transform' });
        return;
      }

      const getScrollDistance = () => Math.max(0, track.scrollWidth - wrapper.clientWidth);

      const tween = gsap.to(track, {
        x: () => -getScrollDistance(),
        ease: 'none',
        scrollTrigger: {
          trigger: wrapper,
          pin: true,
          scrub: 1,
          start: 'top 76px',
          end: () => `+=${Math.max(getScrollDistance(), 600)}`,
          invalidateOnRefresh: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            const idx = Math.min(
              WORKFLOW_STEPS.length - 1,
              Math.max(0, Math.round(self.progress * (WORKFLOW_STEPS.length - 1)))
            );
            setActiveStep(idx);
          }
        }
      });

      scrollTriggerRef.current = tween.scrollTrigger || null;

      return () => {
        scrollTriggerRef.current = null;
        tween.scrollTrigger?.kill();
        tween.kill();
        gsap.set(track, { clearProps: 'transform' });
      };
    });

    return () => {
      mm.revert();
    };
  }, []);

  const { scrollYProgress: bentoProgress } = useScroll({
    target: bentoRef,
    offset: ['start end', 'end start']
  });

  const parallaxSlow = useTransform(
    bentoProgress,
    [0, 1],
    shouldReduceMotion || !isDesktop ? [0, 0] : [20, -20]
  );
  const parallaxCounter = useTransform(
    bentoProgress,
    [0, 1],
    shouldReduceMotion || !isDesktop ? [0, 0] : [-14, 14]
  );

  const revealProps = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 20 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.15 },
        transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const }
      };

  const handleTrackMobileScroll = () => {
    const track = trackRef.current;
    if (!track || window.innerWidth >= 768) return;
    const cards = Array.from(track.children) as HTMLElement[];
    if (cards.length === 0) return;

    const trackCenter = track.scrollLeft + track.clientWidth / 2;
    let closestIdx = 0;
    let minDistance = Infinity;
    cards.forEach((card, idx) => {
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      const dist = Math.abs(trackCenter - cardCenter);
      if (dist < minDistance) {
        minDistance = dist;
        closestIdx = idx;
      }
    });
    setActiveStep(closestIdx);
  };

  // Sync stage tab strip horizontally without shifting vertical page scroll
  useEffect(() => {
    const tabsEl = tabsTrackRef.current;
    if (!tabsEl || window.innerWidth >= 768) return;
    const activeTab = tabsEl.children[activeStep] as HTMLElement | undefined;
    if (!activeTab) return;
    const targetLeft =
      activeTab.offsetLeft - (tabsEl.clientWidth - activeTab.offsetWidth) / 2;
    tabsEl.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: shouldReduceMotion ? 'auto' : 'smooth'
    });
  }, [activeStep, shouldReduceMotion]);

  const scrollToStep = (idx: number) => {
    const bounded = Math.max(0, Math.min(WORKFLOW_STEPS.length - 1, idx));
    setActiveStep(bounded);

    if (window.innerWidth >= 768 && scrollTriggerRef.current) {
      const st = scrollTriggerRef.current;
      const targetScroll =
        st.start + (st.end - st.start) * (bounded / (WORKFLOW_STEPS.length - 1));
      window.scrollTo({
        top: targetScroll,
        behavior: shouldReduceMotion ? 'auto' : 'smooth'
      });
      return;
    }

    const track = trackRef.current;
    const el = document.getElementById(`workflow-step-${bounded}`);
    if (track && el) {
      const targetLeft = el.offsetLeft - (track.clientWidth - el.offsetWidth) / 2;
      track.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: shouldReduceMotion ? 'auto' : 'smooth'
      });
    }
  };

  return (
    <div className="bg-[#FAF9F5] text-slate-900 border-t border-slate-200/80 overflow-x-clip">
      {/* SECTION 1: GSAP PINNED HORIZONTAL SCROLL (DESKTOP) + SWIPE CAROUSEL (MOBILE) */}
      <section
        id="alur-kerja"
        className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 pt-12 sm:pt-20 lg:pt-24 pb-6 sm:pb-10 scroll-mt-16"
      >
        <motion.div {...revealProps} className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#087443]">
            01 · ALUR OPERASIONAL TERPADU
          </p>
          <h2
            className="mt-3 text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold tracking-tight text-slate-900 leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            Dari gudang bahan baku hingga{' '}
            <RoughHighlight type="highlight" color="rgba(16, 185, 129, 0.22)" padding={3}>
              rekap pajak bulanan
            </RoughHighlight>{' '}
            dalam satu alur kerja.
          </h2>
          <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-2xl">
            <span className="hidden md:inline">
              Gulir ke bawah untuk menelusuri empat tahap operasional MinSora secara horizontal dari hulu ke hilir.
            </span>
            <span className="md:hidden">
              Geser kartu ke kanan atau kiri untuk menelusuri empat tahap operasional MinSora.
            </span>
          </p>
        </motion.div>
      </section>

      {/* Pinned Viewport Wrapper on >=768px / Horizontal Swipe Container on <768px */}
      <div
        ref={pinWrapperRef}
        className="w-full overflow-x-clip pb-12 sm:pb-20"
      >
        <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14">
          {/* Interactive Stage Switcher & Progress Bar */}
          <div className="mb-4 sm:mb-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div
              ref={tabsTrackRef}
              className="flex items-center gap-2 overflow-x-auto horizontal-swipe-track -mx-4 px-4 md:mx-0 md:px-0 pb-1 md:pb-0"
            >
              {WORKFLOW_STEPS.map((step, idx) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => scrollToStep(idx)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                    activeStep === idx
                      ? 'bg-[#087443] text-white border-[#087443] shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {step.number}. {step.title.split('&')[0].trim()}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between md:justify-end gap-2 shrink-0">
              <span className="md:hidden text-xs font-medium text-slate-500">
                Geser kartu kanan/kiri
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollToStep(activeStep - 1)}
                  disabled={activeStep === 0}
                  aria-label="Tahap sebelumnya"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center cursor-pointer disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-mono-erp text-xs font-bold text-slate-600 px-1 tabular-nums">
                  {WORKFLOW_STEPS[activeStep].number} / 04
                </span>
                <button
                  type="button"
                  onClick={() => scrollToStep(activeStep + 1)}
                  disabled={activeStep === WORKFLOW_STEPS.length - 1}
                  aria-label="Tahap berikutnya"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center cursor-pointer disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Horizontal Track: mobile swipe snap carousel (<768px) -> GSAP horizontal track (>=768px) */}
          <div
            ref={trackRef}
            onScroll={handleTrackMobileScroll}
            className="flex gap-3.5 md:gap-6 overflow-x-auto md:overflow-visible horizontal-swipe-track snap-x snap-mandatory md:snap-none -mx-4 px-4 md:mx-0 md:px-0 scroll-px-4 pb-2 md:pb-0 md:will-change-transform"
          >
            {WORKFLOW_STEPS.map((step, index) => {
              const isActive = activeStep === index;
              return (
                <article
                  key={step.id}
                  id={`workflow-step-${index}`}
                  className={`w-[85vw] sm:w-[78vw] md:w-[760px] lg:w-[920px] xl:w-[1000px] shrink-0 snap-start md:snap-center rounded-2xl sm:rounded-3xl border transition-colors duration-300 overflow-hidden grid grid-cols-1 md:grid-cols-12 ${
                    isActive
                      ? 'bg-white border-[#087443]/35 shadow-[0_14px_34px_rgba(6,62,40,0.10)]'
                      : 'bg-white border-slate-200/90 shadow-xs'
                  }`}
                >
                  {/* Narrative Panel */}
                  <div className="md:col-span-5 p-4 sm:p-7 flex flex-col justify-between border-b md:border-b-0 md:border-r border-slate-100">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs font-mono-erp font-bold text-[#087443]">
                        <span>TAHAP {step.number}</span>
                        <span className="text-slate-400">0{index + 1} / 04</span>
                      </div>
                      <h3 className="mt-2 sm:mt-3 text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-snug">
                        {step.title}
                      </h3>
                      <p className="mt-1 sm:mt-1.5 text-xs font-semibold text-[#087443]">{step.subtitle}</p>
                      <p className="mt-2 sm:mt-3 text-xs sm:text-sm text-slate-600 leading-relaxed">{step.description}</p>
                    </div>

                    <div className="mt-4 sm:mt-5 pt-3 sm:pt-4 border-t border-slate-100 grid grid-cols-2 gap-3">
                      {step.metrics.map((m) => (
                        <div key={m.label}>
                          <p className="text-[10px] sm:text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                            {m.label}
                          </p>
                          <p className="text-xs font-bold text-slate-800 mt-0.5">{m.value}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Live Stage Preview Panel */}
                  <div className="md:col-span-7 bg-[#063E28] p-4 sm:p-7 text-white flex flex-col justify-between">
                    {renderStagePreview(index)}

                    <div className="mt-4 sm:mt-5 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-emerald-200/80">
                      <span>Progres Alur Operasional</span>
                      <span className="font-mono-erp font-bold text-[#f47b20] tabular-nums">
                        {Math.round(((index + 1) / WORKFLOW_STEPS.length) * 100)}%
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Mobile Swipe Helper Dots */}
          <div className="mt-3 flex md:hidden items-center justify-center gap-1">
            {WORKFLOW_STEPS.map((step, idx) => (
              <button
                key={step.id}
                type="button"
                onClick={() => scrollToStep(idx)}
                aria-label={`Geser ke tahap ${step.number}`}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
              >
                <span
                  className={`h-2 rounded-full transition-all ${
                    activeStep === idx ? 'w-7 bg-[#087443]' : 'w-2 bg-slate-300'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION 2: ASYMMETRIC BENTO CAPABILITIES */}
      <section
        id="fitur"
        ref={bentoRef}
        className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 py-12 sm:py-16 lg:py-24 border-t border-slate-200/80 scroll-mt-16"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center mb-12">
          <motion.div {...revealProps} className="lg:col-span-7 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#087443]">
              02 · KAPABILITAS MODULAR
            </p>
            <h2
              className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 leading-[1.15]"
              style={{ textWrap: 'balance' }}
            >
              Dirancang khusus untuk{' '}
              <RoughHighlight type="underline" color="#087443" strokeWidth={3}>
                ritme harian
              </RoughHighlight>{' '}
              pemilik dan tim UMKM.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed">
              Pantau pertumbuhan omzet, efisiensi produksi, dan kesehatan kas usaha Anda secara visual dalam satu sistem manajemen bisnis terpadu.
            </p>
          </motion.div>

          {/* Lottie Business/ERP Vector Illustration */}
          <motion.div
            {...revealProps}
            className="lg:col-span-5 rounded-3xl bg-white border border-slate-200/90 p-4 sm:p-5 flex flex-col items-center justify-center"
          >
            <Lottie
              lottieRef={featureLottieRef}
              src={businessErpLottieData}
              loop={true}
              autoplay={!shouldReduceMotion}
              speed={0.6}
              subscriptions={{
                ready: () => {
                  featureLottieRef.current?.setSpeed(0.6);
                }
              }}
              aria-label="Animasi ilustrasi analitik dan manajemen bisnis MinSora ERP"
              className="w-full max-w-[300px] h-[180px] sm:h-[200px]"
            />
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 font-medium">
              <span>Analitik Produksi &amp; Margin</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#087443] font-semibold">Sinkron Real-Time</span>
            </div>
          </motion.div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {/* Wide Feature Card */}
          <motion.div
            style={{ y: parallaxSlow }}
            className="md:col-span-2 rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-9 flex flex-col justify-between"
          >
            <div>
              <span className="font-mono-erp text-xs font-bold text-[#087443]">
                MODUL PRODUKSI &amp; HPP
              </span>
              <h3 className="mt-2.5 sm:mt-3 text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                Resep Bahan Baku Terhubung ke Harga Pokok Produksi
              </h3>
              <p className="mt-2.5 sm:mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                Ubah biaya pembelian satu bahan baku dan lihat dampaknya langsung terhadap HPP produk Anda. Tidak ada lagi perkiraan kasar saat memberi diskon reseller atau paket grosir.
              </p>
            </div>
            <div className="mt-6 sm:mt-8 pt-5 sm:pt-6 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
              <div>
                <p className="font-mono-erp text-base sm:text-lg font-extrabold text-slate-900">10×15 cm</p>
                <p className="text-xs text-slate-500 mt-0.5">Cetak label batch siap potong</p>
              </div>
              <div>
                <p className="font-mono-erp text-base sm:text-lg font-extrabold text-slate-900">Multi-Satuan</p>
                <p className="text-xs text-slate-500 mt-0.5">Gram, kg, ml, liter, hingga pcs</p>
              </div>
              <div>
                <p className="font-mono-erp text-base sm:text-lg font-extrabold text-slate-900">Real-Time</p>
                <p className="text-xs text-slate-500 mt-0.5">Pembaruan stok saat produksi</p>
              </div>
            </div>
          </motion.div>

          {/* Side Accent Card */}
          <motion.div
            style={{ y: parallaxCounter }}
            className="rounded-2xl sm:rounded-3xl bg-[#087443] text-white border border-[#065e36] p-5 sm:p-8 flex flex-col justify-between"
          >
            <div>
              <span className="font-mono-erp text-xs font-bold text-[#f47b20]">
                MULTI-TENANT ISOLATED
              </span>
              <h3 className="mt-2.5 sm:mt-3 text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
                Satu Akun, Ruang Kerja Bisnis Terpisah
              </h3>
              <p className="mt-2.5 sm:mt-3 text-sm text-emerald-100/90 leading-relaxed">
                Setiap UMKM yang mendaftar memiliki ruang data terpisah untuk produk, supplier, pelanggan, dan laporan keuangannya sendiri.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onRequestAuth('register')}
              className="mt-6 sm:mt-8 min-h-[44px] inline-flex items-center justify-between w-full px-4 py-3 rounded-xl bg-white text-[#063E28] font-bold text-sm hover:bg-emerald-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Daftar Usaha Baru</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" />
            </button>
          </motion.div>

          {/* Bottom Row Asymmetric Cards */}
          <motion.div
            {...revealProps}
            className="rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-7"
          >
            <span className="font-mono-erp text-xs font-bold text-slate-400">
              PENJUALAN &amp; PIUTANG
            </span>
            <h3 className="mt-2 text-lg sm:text-xl font-bold text-slate-900">
              Faktur &amp; Kontrol Pembayaran
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Catat penjualan tunai maupun tempo, pantau piutang pelanggan, dan cetak invoice profesional langsung dari browser.
            </p>
          </motion.div>

          <motion.div
            {...revealProps}
            className="md:col-span-2 rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 sm:gap-6"
          >
            <div className="max-w-xl">
              <span className="font-mono-erp text-xs font-bold text-[#d87018]">
                PAJAK UMKM PP 20/2026
              </span>
              <h3 className="mt-2 text-lg sm:text-xl font-bold text-slate-900">
                Rekap Omzet &amp; PPh Final 0,5% Siap Lapor
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Pantau akumulasi omzet bulanan terhadap batas ketentuan UMKM, hitung pajak terutang secara otomatis, dan arsipkan bukti laporan Anda dengan mudah.
              </p>
            </div>
            <div className="shrink-0 rounded-2xl bg-[#FAF9F5] border border-slate-200 px-5 py-4 text-left sm:text-right">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">Tarif Final</p>
              <p className="font-mono-erp text-3xl font-extrabold text-[#087443] mt-0.5 tabular-nums">0,5%</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Dari omzet bulanan</p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* SECTION 3: KEAMANAN & ISOLASI DATA */}
      <section
        id="keamanan"
        className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 py-12 sm:py-16 lg:py-24 border-t border-slate-200/80 scroll-mt-16"
      >
        <motion.div {...revealProps} className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-10 items-start">
          <div className="lg:col-span-4">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#087443]">
              03 · KEAMANAN &amp; ISOLASI DATA
            </p>
            <h2
              className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Privasi bisnis Anda dijaga di{' '}
              <RoughHighlight type="highlight" color="rgba(244, 123, 32, 0.22)" padding={3}>
                tingkat arsitektur
              </RoughHighlight>
              .
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Banyak pemilik usaha memakai MinSora secara bersamaan tanpa risiko data stok, resep, atau omzet saling terlihat.
            </p>
            <p className="mt-2 text-xs font-medium text-slate-500 sm:hidden">
              Geser kartu ke kanan atau kiri untuk melihat detail keamanan.
            </p>
          </div>

          <div className="lg:col-span-8 flex sm:grid sm:grid-cols-3 gap-3.5 sm:gap-4 overflow-x-auto sm:overflow-visible horizontal-swipe-track snap-x snap-mandatory sm:snap-none -mx-4 px-4 sm:mx-0 sm:px-0 scroll-px-4 pb-2 sm:pb-0">
            {[
              {
                icon: Database,
                title: 'Isolasi per Akun Usaha',
                desc: 'Seluruh koleksi produk, transaksi, dan profil usaha disimpan di bawah identitas UID terpisah dengan aturan akses Firestore.'
              },
              {
                icon: ShieldCheck,
                title: 'Autentikasi Terenkripsi',
                desc: 'Login aman via Email & Password (minimal 8 karakter huruf + angka) atau Google OAuth tanpa penyimpanan kata sandi polos.'
              },
              {
                icon: WifiOff,
                title: 'Tahan Koneksi Tidak Stabil',
                desc: 'Saat jaringan terganggu, mode sinkronisasi lokal menjaga data Anda tetap aman hingga koneksi internet pulih kembali.'
              }
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="w-[82vw] sm:w-auto shrink-0 snap-start rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#087443] flex items-center justify-center border border-emerald-100">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                    <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-1.5 text-[11px] font-bold text-[#087443]">
                    <Check className="w-3.5 h-3.5" /> Aktif Otomatis
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      </section>

      {/* SECTION 4: CLOSING CONVERSION & FOOTER */}
      <section id="pajak" className="bg-[#063E28] text-white scroll-mt-16">
        <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 py-12 sm:py-16 lg:py-20">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-7 sm:gap-8 pb-10 sm:pb-12 border-b border-white/15">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#f47b20]">
                04 · MULAI SEKARANG
              </p>
              <h2
                className="mt-3 text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Siap merapikan{' '}
                <RoughHighlight type="underline" color="#f47b20" strokeWidth={3}>
                  operasional, HPP, dan laporan pajak
                </RoughHighlight>{' '}
                usaha Anda?
              </h2>
              <p className="mt-3 text-sm sm:text-base text-emerald-100/85 leading-relaxed">
                Buat ruang kerja UMKM Anda dalam hitungan detik atau masuk ke akun yang sudah terdaftar.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0 w-full lg:w-auto">
              <button
                type="button"
                onClick={() => onRequestAuth('register')}
                className="w-full sm:w-auto min-h-[44px] px-6 py-3 rounded-xl bg-[#f47b20] hover:bg-[#df6b13] text-white font-bold text-sm transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center shrink-0"
              >
                Daftar Akun Usaha Baru
              </button>
              <button
                type="button"
                onClick={() => onRequestAuth('login')}
                className="w-full sm:w-auto min-h-[44px] px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                <Lock className="w-4 h-4" /> Masuk ke Akun
              </button>
            </div>
          </div>

          {/* Quiet Footer */}
          <footer className="pt-6 sm:pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-emerald-100/70">
            <div className="flex items-center gap-4">
              <span className="font-extrabold text-sm text-white tracking-tight">MinSora</span>
              <span>Sistem Manajemen UMKM</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              <a href="#alur-kerja" className="min-h-[44px] inline-flex items-center hover:text-white transition-colors">
                Alur Kerja
              </a>
              <a href="#fitur" className="min-h-[44px] inline-flex items-center hover:text-white transition-colors">
                Modul ERP
              </a>
              <a href="#keamanan" className="min-h-[44px] inline-flex items-center hover:text-white transition-colors">
                Keamanan
              </a>
              <span className="min-h-[44px] inline-flex items-center">© {new Date().getFullYear()} MinSora ERP</span>
            </div>
          </footer>
        </div>
      </section>
    </div>
  );
};
