import React from 'react';
import { POSSettings, POSTransaction } from '../../types/pos';
import { rupiah } from '../../utils/formatters';

interface POSThermalReceiptProps {
  tx: POSTransaction;
  settings: POSSettings;
  compact?: boolean;
}

export const POSThermalReceipt: React.FC<POSThermalReceiptProps> = ({
  tx,
  settings,
  compact = false
}) => {
  const is80 = settings.paperWidth === '80mm';

  return (
    <div
      className={`no-dark-adapt mx-auto bg-white text-slate-900 font-mono text-[11px] leading-snug border border-slate-200 rounded-xl shadow-xs ${
        compact ? 'p-3' : 'p-4'
      } ${is80 ? 'max-w-[340px]' : 'max-w-[270px]'}`}
    >
      {/* Header */}
      <div className="text-center space-y-1 pb-2 border-b border-dashed border-slate-400">
        {settings.logoDataUrl && (
          <img
            src={settings.logoDataUrl}
            alt={settings.storeName}
            className="max-w-[48px] max-h-[48px] w-auto h-auto mx-auto object-contain rounded block"
          />
        )}
        <p className="font-bold text-sm tracking-tight text-slate-900 uppercase">
          {settings.storeName || 'Kasir Minsora'}
        </p>
        {settings.storeAddress && (
          <p className="text-[10px] text-slate-600 leading-tight">{settings.storeAddress}</p>
        )}
        {settings.storePhone && (
          <p className="text-[10px] text-slate-600">Telp: {settings.storePhone}</p>
        )}
        {settings.receiptHeader && (
          <p className="text-[10px] text-slate-700 italic pt-0.5">{settings.receiptHeader}</p>
        )}
      </div>

      {/* Meta */}
      <div className="py-2 border-b border-dashed border-slate-400 text-[10px] space-y-0.5 text-slate-700">
        <div className="flex justify-between gap-2">
          <span>No</span>
          <span className="font-bold text-slate-900">{tx.invoiceNo}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Tgl</span>
          <span>{new Date(tx.createdAt).toLocaleString('id-ID')}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Kasir</span>
          <span>{tx.cashierName || 'Kasir'}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Member</span>
          <span>{tx.customerName || 'Pelanggan Umum'}</span>
        </div>
        {tx.status === 'returned' && (
          <div className="text-center font-bold text-rose-700 bg-rose-50 py-0.5 rounded mt-1">
            *** RETUR TRANSAKSI ***
          </div>
        )}
      </div>

      {/* Items */}
      <div className="py-2 border-b border-dashed border-slate-400 space-y-1.5">
        {tx.items.map((item) => (
          <div key={item.key}>
            <div className="font-semibold text-slate-900 break-words">{item.name}</div>
            {item.imeiSerial && (
              <div className="text-[9px] text-slate-500 font-mono">IMEI/SN: {item.imeiSerial}</div>
            )}
            <div className="flex justify-between text-[10px] text-slate-700 tabular-nums">
              <span>
                {item.qty} {item.unitName || ''} x {rupiah(item.price)}
              </span>
              <span className="font-bold text-slate-900">{rupiah(item.price * item.qty)}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div className="py-2 border-b border-dashed border-slate-400 space-y-0.5 text-[10px] tabular-nums">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{rupiah(tx.subtotal)}</span>
        </div>
        {tx.tierDiscount > 0 && (
          <div className="flex justify-between text-emerald-700">
            <span>Diskon {tx.customerTier}</span>
            <span>-{rupiah(tx.tierDiscount)}</span>
          </div>
        )}
        {tx.promoDiscount > 0 && (
          <div className="flex justify-between text-emerald-700">
            <span>{tx.promoName || 'Promo'}</span>
            <span>-{rupiah(tx.promoDiscount)}</span>
          </div>
        )}
        {tx.pointsDiscount > 0 && (
          <div className="flex justify-between text-emerald-700">
            <span>Tukar {tx.pointsRedeemed} Poin</span>
            <span>-{rupiah(tx.pointsDiscount)}</span>
          </div>
        )}
        <div className="flex justify-between text-xs font-black text-slate-900 pt-1 border-t border-dotted border-slate-300">
          <span>TOTAL</span>
          <span>{rupiah(tx.total)}</span>
        </div>
        {tx.splitPayments && tx.splitPayments.length > 0 ? (
          tx.splitPayments.map((sp, idx) => (
            <div key={`${sp.method}-${idx}`} className="flex justify-between pt-0.5">
              <span>Split ({sp.method})</span>
              <span>{rupiah(sp.amount)}</span>
            </div>
          ))
        ) : (
          <div className="flex justify-between pt-0.5">
            <span>Bayar ({tx.paymentMethod})</span>
            <span>{rupiah(tx.cashPaid)}</span>
          </div>
        )}
        {!tx.splitPayments && tx.paymentMethod === 'Tunai' && (
          <div className="flex justify-between font-bold">
            <span>Kembali</span>
            <span>{rupiah(tx.changeAmount)}</span>
          </div>
        )}
        {tx.pointsEarned > 0 && (
          <div className="flex justify-between text-emerald-700 pt-0.5">
            <span>Poin Didapat</span>
            <span>+{tx.pointsEarned} Poin</span>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="pt-2 text-center text-[10px] text-slate-600 whitespace-pre-line">
        {settings.receiptFooter || 'Terima kasih telah berbelanja!'}
      </div>
    </div>
  );
};
