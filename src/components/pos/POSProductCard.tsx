import React from 'react';
import { Minus, Package, Plus, Sparkles } from 'lucide-react';
import { rupiah } from '../../utils/formatters';

export interface POSCatalogCardItem {
  key: string;
  kind: 'product' | 'bundle';
  refId: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: number;
  minStock: number;
  unit: string;
  imageDataUrl?: string;
}

interface POSProductCardProps {
  item: POSCatalogCardItem;
  cartQty: number;
  onAdd: (item: POSCatalogCardItem) => void;
  onInc: (key: string) => void;
  onDec: (key: string) => void;
}

export const POSProductCard: React.FC<POSProductCardProps> = React.memo(
  ({ item, cartQty, onAdd, onInc, onDec }) => {
    const outOfStock = item.stock <= 0;
    const isLowStock = item.stock > 0 && item.stock <= item.minStock;

    return (
      <div
        className={`bg-white dark:bg-slate-900 rounded-2xl border transition-colors flex flex-col overflow-hidden select-none ${
          cartQty > 0
            ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-sm'
            : 'border-slate-200/80 dark:border-slate-800 shadow-2xs'
        } ${outOfStock ? 'opacity-60' : ''}`}
      >
        <button
          type="button"
          disabled={outOfStock}
          onClick={() => onAdd(item)}
          className="text-left flex-1 flex flex-col cursor-pointer disabled:cursor-not-allowed focus:outline-none"
        >
          {/* Compact Thumbnail */}
          <div className="relative h-24 sm:h-28 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center">
            {item.imageDataUrl ? (
              <img
                src={item.imageDataUrl}
                alt={item.name}
                loading="lazy"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-slate-400 dark:text-slate-500">
                {item.kind === 'bundle' ? (
                  <Sparkles className="w-7 h-7 text-amber-500" />
                ) : (
                  <Package className="w-7 h-7" />
                )}
              </div>
            )}

            {/* Category / Combo Tag */}
            <span
              className={`absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold max-w-[75%] truncate ${
                item.kind === 'bundle'
                  ? 'bg-amber-500 text-white'
                  : 'bg-slate-900/70 text-white backdrop-blur-xs'
              }`}
            >
              {item.kind === 'bundle' ? 'Combo' : item.category || 'Umum'}
            </span>

            {/* In-cart badge */}
            {cartQty > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[24px] h-6 px-1.5 rounded-full bg-[#059669] text-white text-xs font-black flex items-center justify-center shadow">
                {cartQty}
              </span>
            )}
          </div>

          {/* Info */}
          <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                {item.name}
              </h3>
              <p className="text-[10px] font-mono text-slate-400 mt-0.5 truncate">{item.sku}</p>
            </div>

            <div className="flex items-end justify-between gap-1 pt-1">
              <span className="text-xs sm:text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {rupiah(item.price)}
              </span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  outOfStock
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    : isLowStock
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {outOfStock ? 'Habis' : `${item.stock} ${item.unit}`}
              </span>
            </div>
          </div>
        </button>

        {/* Quick Tap Add / Qty Controls */}
        <div className="px-2 pb-2">
          {cartQty > 0 ? (
            <div className="flex items-center justify-between gap-1 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => onDec(item.key)}
                aria-label={`Kurangi ${item.name}`}
                className="min-h-[40px] min-w-[40px] rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shadow-2xs cursor-pointer active:scale-95"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-xs font-black text-emerald-700 dark:text-emerald-300 tabular-nums px-1">
                {cartQty}
              </span>
              <button
                type="button"
                disabled={cartQty >= item.stock}
                onClick={() => onInc(item.key)}
                aria-label={`Tambah ${item.name}`}
                className="min-h-[40px] min-w-[40px] rounded-lg bg-[#059669] text-white flex items-center justify-center shadow-2xs cursor-pointer disabled:opacity-40 active:scale-95"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onAdd(item)}
              className="w-full min-h-[40px] rounded-xl bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/40 text-slate-700 hover:text-emerald-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah
            </button>
          )}
        </div>
      </div>
    );
  }
);

POSProductCard.displayName = 'POSProductCard';
