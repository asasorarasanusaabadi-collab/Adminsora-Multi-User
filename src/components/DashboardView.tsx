import React, { useEffect, useRef } from 'react';
import { Product, Ingredient, ProductionBatch, Sale, Activity } from '../types';
import { rupiah, fmtDate, today } from '../utils/formatters';
import { UtensilsCrossed, Wheat, Factory, DollarSign, ArrowRight, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { NavPage } from './Sidebar';
import { useTheme } from '../context/ThemeContext';

interface DashboardViewProps {
  products: Product[];
  ingredients: Ingredient[];
  productions: ProductionBatch[];
  sales: Sale[];
  activities: Activity[];
  onNavigate: (page: NavPage) => void;
  userName?: string;
  businessName?: string;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  products,
  ingredients,
  productions,
  sales,
  activities,
  onNavigate,
  userName,
  businessName
}) => {
  const { activeBrandHex, resolvedDark } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Compute metrics
  const totalProducts = products.length;
  const safeIngredients = ingredients.filter((x) => x.status === 'Aman').length;
  const needDocIngredients = ingredients.filter((x) => x.status !== 'Aman').length;
  const todayProdQty = productions
    .filter((x) => x.date === today())
    .reduce((acc, curr) => acc + Number(curr.qty || 0), 0);
  const totalSalesRevenue = sales.reduce(
    (acc, curr) => acc + (Number(curr.total_penjualan ?? curr.total) || 0),
    0
  );

  // Alerts
  const alerts: { id: string; title: string; detail: string; type: 'danger' | 'warning' }[] = [];
  ingredients.forEach((ing) => {
    if (ing.status === 'Kritis' || ing.stock <= 3) {
      alerts.push({
        id: `ing-stock-${ing.id}`,
        title: 'Stok Kritis Bahan Baku',
        detail: `${ing.name}: sisa ${ing.stock} ${ing.unit}`,
        type: 'danger'
      });
    }
    if (ing.status === 'Butuh Dokumen') {
      alerts.push({
        id: `ing-doc-${ing.id}`,
        title: 'Dokumen Sertifikat Halal Perlu Tindak Lanjut',
        detail: `${ing.name} (${ing.brand}) belum memiliki sertifikat halal valid`,
        type: 'warning'
      });
    }
  });

  // Render Canvas Chart with ResizeObserver for responsiveness
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const container = canvas.parentElement;
    if (!container) return;

    const renderChart = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;

      canvas.width = rect.width * dpr;
      canvas.height = 250 * dpr;
      ctx.scale(dpr, dpr);

      const W = rect.width;
      const H = 250;
      ctx.clearRect(0, 0, W, H);

      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      const currentYear = new Date().getFullYear();
      const monthKeys = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

      // Calculate dynamic monthly aggregation from actual productions and sales
      const prodData = monthKeys.map((m) => {
        const prefix = `${currentYear}-${m}`;
        return productions
          .filter((p) => p.date && p.date.startsWith(prefix))
          .reduce((sum, p) => sum + (Number(p.qty) || 0), 0);
      });

      const salesData = monthKeys.map((m) => {
        const prefix = `${currentYear}-${m}`;
        return sales
          .filter((s) => s.date && s.date.startsWith(prefix))
          .reduce((sum, s) => sum + (Number(s.qty) || 0), 0);
      });

      const maxVal = Math.max(50, ...prodData, ...salesData);

      const left = 45;
      const bottom = 35;
      const top = 20;
      const right = 20;
      const plotW = Math.max(10, W - left - right);
      const plotH = Math.max(10, H - top - bottom);

      // Grid lines & labels
      ctx.font = '11px sans-serif';
      ctx.fillStyle = resolvedDark ? '#94a3b8' : '#75847d';
      ctx.strokeStyle = resolvedDark ? 'rgba(148, 163, 184, 0.16)' : '#e7efeb';
      ctx.lineWidth = 1;

      for (let i = 0; i < 5; i++) {
        const y = top + (plotH * i) / 4;
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(W - right, y);
        ctx.stroke();
        ctx.fillText(String(Math.round(maxVal * (1 - i / 4))), 8, y + 4);
      }

      // Line drawing helper
      const drawLine = (data: number[], color: string, drawXLabels: boolean) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();

        data.forEach((v, i) => {
          const x = left + (i * plotW) / (data.length - 1);
          const y = top + plotH - (v / maxVal) * plotH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Dots and X labels
        data.forEach((v, i) => {
          const x = left + (i * plotW) / (data.length - 1);
          const y = top + plotH - (v / maxVal) * plotH;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, Math.PI * 2);
          ctx.fill();

          if (drawXLabels) {
            ctx.fillStyle = resolvedDark ? '#94a3b8' : '#75847d';
            ctx.fillText(months[i], x - 10, H - 12);
          }
        });
      };

      drawLine(prodData, activeBrandHex, true);
      drawLine(salesData, '#f47b20', false);
    };

    renderChart();

    const resizeObserver = new ResizeObserver(() => {
      renderChart();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
    };
  }, [productions, sales, activeBrandHex, resolvedDark]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Dashboard MinSora</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Selamat datang, {userName || 'Pemilik Usaha'} ({businessName || 'Usaha Saya'}). Kelola produk, bahan, produksi, dan kepatuhan SJPH.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => onNavigate('production')}
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-contrast)'
            }}
            className="min-h-[44px] px-4 py-2.5 rounded-xl hover:opacity-90 font-bold text-xs sm:text-sm shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
          >
            ＋ Produksi Baru
          </button>
          <button
            onClick={() => onNavigate('purchases')}
            style={{
              backgroundColor: 'var(--brand-soft)',
              color: 'var(--brand-on-soft)',
              borderColor: 'var(--brand-soft-border)'
            }}
            className="min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm border transition-all cursor-pointer flex items-center gap-1.5 hover:opacity-90"
          >
            ＋ Pembelian
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1 */}
        <div
          onClick={() => onNavigate('products')}
          title="Klik untuk membuka Master Data Produk"
          className="minsora-card p-5 border relative overflow-hidden cursor-pointer hover:border-[var(--brand-primary)] transition-all hover:scale-[1.01] group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 transition-colors">
              Total Varian Produk
            </span>
            <div
              style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-on-soft)' }}
              className="w-10 h-10 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform"
            >
              <UtensilsCrossed className="w-5 h-5" />
            </div>
          </div>
          <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-3 mb-1">
            {totalProducts}
          </h3>
          <span
            style={{ color: 'var(--brand-on-soft)' }}
            className="text-xs font-bold flex items-center gap-1"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Master data aktif →
          </span>
        </div>

        {/* KPI 2 */}
        <div
          onClick={() => onNavigate('ingredients')}
          title="Klik untuk membuka Bahan Baku Halal"
          className="minsora-card p-5 border relative overflow-hidden cursor-pointer hover:border-[#f47b20] transition-all hover:scale-[1.01] group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 group-hover:text-[#f47b20] transition-colors">
              Status Bahan Baku
            </span>
            <div className="w-10 h-10 rounded-xl bg-[#fff1e7] dark:bg-amber-500/15 text-[#f47b20] flex items-center justify-center group-hover:scale-110 transition-transform">
              <Wheat className="w-5 h-5" />
            </div>
          </div>
          <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-3 mb-1">
            {safeIngredients} / {needDocIngredients}
          </h3>
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center justify-between">
            <span>Aman / Butuh dokumen</span>
            <span className="text-xs text-[#f47b20] font-bold">Cek →</span>
          </span>
        </div>

        {/* KPI 3 */}
        <div
          onClick={() => onNavigate('production')}
          title="Klik untuk membuka Rencana & Batch Produksi"
          className="minsora-card p-5 border relative overflow-hidden cursor-pointer hover:border-[var(--brand-primary)] transition-all hover:scale-[1.01] group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 transition-colors">
              Produksi Hari Ini
            </span>
            <div
              style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-on-soft)' }}
              className="w-10 h-10 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform"
            >
              <Factory className="w-5 h-5" />
            </div>
          </div>
          <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-3 mb-1">
            {todayProdQty.toLocaleString('id-ID')}
          </h3>
          <span
            style={{ color: 'var(--brand-on-soft)' }}
            className="text-xs font-bold flex items-center justify-between"
          >
            <span>Porsi tercatat</span>
            <span className="text-xs font-bold">Kelola →</span>
          </span>
        </div>

        {/* KPI 4 */}
        <div
          onClick={() => onNavigate('sales')}
          title="Klik untuk membuka Catatan Penjualan"
          className="minsora-card p-5 border relative overflow-hidden cursor-pointer hover:border-[#f47b20] transition-all hover:scale-[1.01] group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 group-hover:text-[#f47b20] transition-colors">
              Total Penjualan
            </span>
            <div className="w-10 h-10 rounded-xl bg-[#fff1e7] dark:bg-amber-500/15 text-[#f47b20] flex items-center justify-center group-hover:scale-110 transition-transform">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-3 mb-1">
            {rupiah(totalSalesRevenue)}
          </h3>
          <span
            style={{ color: 'var(--brand-on-soft)' }}
            className="text-xs font-bold flex items-center justify-between"
          >
            <span>Data faktur aplikasi</span>
            <span className="text-xs text-[#f47b20] font-bold">Rincian →</span>
          </span>
        </div>
      </div>

      {/* Row 2: Chart & Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Chart */}
        <div className="lg:col-span-8 minsora-card p-5 border">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-base font-extrabold text-slate-800 dark:text-slate-100">Tren Produksi vs Penjualan</h2>
            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 font-semibold">
              <span className="flex items-center gap-1.5">
                <span
                  style={{ backgroundColor: activeBrandHex }}
                  className="w-2.5 h-2.5 rounded-full inline-block"
                />{' '}
                Produksi
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#f47b20] inline-block" /> Penjualan
              </span>
            </div>
          </div>
          <div className="w-full overflow-hidden mt-3">
            <canvas ref={canvasRef} className="w-full h-[250px] block" />
          </div>
        </div>

        {/* Right: Halal Compliance Alerts */}
        <div className="lg:col-span-4 minsora-card p-5 border flex flex-col justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-800 dark:text-slate-100 mb-3 flex items-center gap-2">
              <span className="text-amber-500">🔔</span> Pusat Notifikasi &amp; SJPH
            </h2>
            <div className="space-y-2.5">
              {alerts.length > 0 ? (
                alerts.slice(0, 3).map((a) => (
                  <div
                    key={a.id}
                    className={`p-3 rounded-xl flex gap-3 border-l-4 ${
                      a.type === 'danger'
                        ? 'bg-rose-50/80 dark:bg-rose-950/40 border-l-rose-500'
                        : 'bg-amber-50/80 dark:bg-amber-950/40 border-l-amber-500'
                    }`}
                  >
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        a.type === 'danger' ? 'text-rose-500' : 'text-amber-500'
                      }`}
                    />
                    <div>
                      <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight">
                        {a.title}
                      </strong>
                      <small className="block text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-normal">
                        {a.detail}
                      </small>
                    </div>
                  </div>
                ))
              ) : (
                <div
                  style={{
                    backgroundColor: 'var(--brand-soft)',
                    color: 'var(--brand-on-soft)'
                  }}
                  className="p-4 rounded-xl text-xs text-center font-medium"
                >
                  ✓ Semua pemeriksaan sertifikat halal dan stok bahan terpantau aman.
                </div>
              )}
            </div>
          </div>

          <button
            onClick={() => onNavigate('alerts')}
            style={{
              backgroundColor: 'var(--brand-soft)',
              color: 'var(--brand-on-soft)',
              borderColor: 'var(--brand-soft-border)'
            }}
            className="w-full min-h-[44px] mt-4 py-2.5 px-3 rounded-xl font-bold text-xs border transition-all flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
          >
            Lihat semua notifikasi kepatuhan <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Row 3: Active Batches & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Active Batches Table */}
        <div className="lg:col-span-7 minsora-card p-5 border">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-extrabold text-slate-800 dark:text-slate-100">Batch Produksi Aktif</h2>
            <button
              onClick={() => onNavigate('production')}
              style={{ color: 'var(--brand-on-soft)' }}
              className="min-h-[44px] px-2 text-xs font-bold hover:underline cursor-pointer flex items-center"
            >
              Kelola Batch →
            </button>
          </div>
          {/* Mobile Card View */}
          <div className="md:hidden space-y-2.5">
            {productions.length > 0 ? (
              productions.slice(0, 5).map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-xl bg-[#fbfdfc] dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 dark:text-white truncate">{p.productName}</p>
                      <p style={{ color: 'var(--brand-on-soft)' }} className="font-mono text-xs font-bold mt-0.5">{p.batch}</p>
                    </div>
                    <span
                      style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-on-soft)' }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0"
                    >
                      ● Aktif
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1.5 border-t border-slate-100 dark:border-slate-700">
                    <span>Kedaluwarsa (ED)</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">{fmtDate(p.ed)}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                Belum ada batch produksi aktif tercatat.
              </div>
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-2.5 px-2">Produk</th>
                  <th className="py-2.5 px-2">Batch</th>
                  <th className="py-2.5 px-2">ED</th>
                  <th className="py-2.5 px-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {productions.length > 0 ? (
                  productions.slice(0, 5).map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-2.5 px-2 font-semibold text-slate-800 dark:text-slate-100">{p.productName}</td>
                      <td style={{ color: 'var(--brand-on-soft)' }} className="py-2.5 px-2 font-bold">{p.batch}</td>
                      <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300">{fmtDate(p.ed)}</td>
                      <td className="py-2.5 px-2">
                        <span
                          style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-on-soft)' }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
                        >
                          ● Aktif
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400">
                      Belum ada batch produksi aktif tercatat.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Activities */}
        <div className="lg:col-span-5 minsora-card p-5 border">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-extrabold text-slate-800 dark:text-slate-100">Aktivitas Terbaru</h2>
            <button
              onClick={() => onNavigate('reports')}
              style={{ color: 'var(--brand-on-soft)' }}
              className="min-h-[44px] px-2 text-xs font-bold hover:underline cursor-pointer flex items-center"
            >
              Lihat Log →
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {activities.length > 0 ? (
              activities.slice(0, 4).map((act) => (
                <div key={act.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between">
                    <b className="text-xs font-bold text-slate-800 dark:text-slate-100">{act.action}</b>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {act.time}
                    </span>
                  </div>
                  <small className="text-slate-500 dark:text-slate-400 block text-[11px] mt-0.5 line-clamp-1">
                    {act.detail}
                  </small>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                Belum ada aktivitas operasional tercatat.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
