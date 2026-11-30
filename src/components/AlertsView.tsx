import React from 'react';
import { Ingredient, NavPage } from '../types';
import { fmtDate } from '../utils/formatters';
import { AlertTriangle, ShieldAlert, ArrowRight, ShieldCheck } from 'lucide-react';

interface AlertsViewProps {
  ingredients: Ingredient[];
  onNavigate: (page: NavPage) => void;
}

export const AlertsView: React.FC<AlertsViewProps> = ({ ingredients, onNavigate }) => {
  const stockAlerts = ingredients.filter((i) => i.stock <= 3);
  const docAlerts = ingredients.filter((i) => i.status !== 'Aman');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
          <span>🔔</span> Notifikasi Kepatuhan Halal &amp; Inventaris
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Peringatan otomatis masa berlaku sertifikat halal, kelengkapan dokumen bahan baku, dan stok kritis logistik.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Halal Document Compliance */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-500" /> Dokumen &amp; Sertifikat Halal
            </h2>
            <span className="text-xs font-bold bg-amber-50 text-amber-700 px-2.5 py-0.5 rounded-full border border-amber-200">
              {docAlerts.length} Perlu Perhatian
            </span>
          </div>

          <div className="space-y-3">
            {docAlerts.length > 0 ? (
              docAlerts.map((ing) => (
                <div
                  key={ing.id}
                  className="p-3.5 rounded-xl bg-amber-50/80 border-l-4 border-l-amber-500 flex items-start justify-between gap-3 text-xs"
                >
                  <div>
                    <strong className="block text-slate-900 font-bold">{ing.name}</strong>
                    <span className="text-slate-600 text-[11px] block mt-0.5">
                      Merek: {ing.brand} · Produsen: {ing.producer}
                    </span>
                    <span className="text-amber-800 font-mono text-[11px] block mt-1 font-semibold">
                      Status: {ing.status} ({ing.cert})
                    </span>
                  </div>
                  <button
                    onClick={() => onNavigate('ingredients')}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold text-xs hover:bg-amber-100 cursor-pointer shrink-0 inline-flex items-center justify-center"
                  >
                    Perbarui
                  </button>
                </div>
              ))
            ) : (
              <div className="p-6 rounded-xl bg-emerald-50 text-emerald-800 text-xs text-center font-bold flex items-center justify-center gap-2">
                <ShieldCheck className="w-4 h-4" /> Seluruh bahan baku memiliki sertifikat halal yang valid.
              </div>
            )}
          </div>
        </div>

        {/* Critical Stock Alerts */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-500" /> Stok Bahan Kritis (&le; 3 Unit)
            </h2>
            <span className="text-xs font-bold bg-rose-50 text-rose-700 px-2.5 py-0.5 rounded-full border border-rose-200">
              {stockAlerts.length} Kritis
            </span>
          </div>

          <div className="space-y-3">
            {stockAlerts.length > 0 ? (
              stockAlerts.map((ing) => (
                <div
                  key={ing.id}
                  className="p-3.5 rounded-xl bg-rose-50/80 border-l-4 border-l-rose-500 flex items-start justify-between gap-3 text-xs"
                >
                  <div>
                    <strong className="block text-slate-900 font-bold">{ing.name}</strong>
                    <span className="text-rose-700 font-bold text-[11px] block mt-0.5">
                      Sisa stok: {ing.stock} {ing.unit}
                    </span>
                    <span className="text-slate-500 text-[11px] block mt-0.5">
                      Masa berlaku: {fmtDate(ing.valid)}
                    </span>
                  </div>
                  <button
                    onClick={() => onNavigate('purchases')}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-700 cursor-pointer shrink-0 shadow-xs inline-flex items-center justify-center"
                  >
                    Beli Lagi
                  </button>
                </div>
              ))
            ) : (
              <div className="p-6 rounded-xl bg-emerald-50 text-emerald-800 text-xs text-center font-bold flex items-center justify-center gap-2">
                <ShieldCheck className="w-4 h-4" /> Persediaan seluruh bahan baku masih dalam batas aman.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
