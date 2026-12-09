import jsPDF from 'jspdf';
import { POSSettings, POSTransaction } from '../types/pos';
import { rupiah } from './formatters';
import { printHtmlInIframe, savePdfSafely } from './pdfHelper';

function escapeHtml(value: string): string {
  return (value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildThermalReceiptHtml(
  tx: POSTransaction,
  settings: POSSettings
): string {
  const is80 = settings.paperWidth === '80mm';
  const paperWidthMm = is80 ? '80mm' : '58mm';
  const contentWidthMm = is80 ? '74mm' : '52mm';
  const baseFontSize = is80 ? '11px' : '9.5px';

  const itemsHtml = tx.items
    .map(
      (item) => `
      <div class="item-row">
        <div class="item-name">${escapeHtml(item.name)}</div>
        <div class="pair">
          <span>${item.qty} x ${escapeHtml(rupiah(item.price))}</span>
          <span class="bold">${escapeHtml(rupiah(item.price * item.qty))}</span>
        </div>
      </div>`
    )
    .join('');

  const footerHtml = escapeHtml(
    settings.receiptFooter || 'Terima kasih telah berbelanja!'
  ).replace(/\n/g, '<br/>');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Struk ${escapeHtml(tx.invoiceNo)}</title>
  <style>
    @page {
      size: ${paperWidthMm} auto;
      margin: 2mm;
    }
    * {
      box-sizing: border-box;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #000000;
      font-family: 'Courier New', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: ${baseFontSize};
      line-height: 1.3;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .receipt {
      width: ${contentWidthMm};
      max-width: 100%;
      margin: 0 auto;
      padding: 2mm 1mm 6mm 1mm;
    }
    .center {
      text-align: center;
    }
    .bold {
      font-weight: 700;
    }
    .store-logo {
      display: block;
      max-width: 36px;
      max-height: 36px;
      margin: 0 auto 4px auto;
      object-fit: contain;
    }
    .store-name {
      font-size: ${is80 ? '14px' : '12px'};
      font-weight: 700;
      text-transform: uppercase;
      margin: 0 0 2px 0;
    }
    .muted {
      font-size: ${is80 ? '10px' : '8.5px'};
    }
    .divider {
      border-top: 1px dashed #000000;
      margin: 5px 0;
    }
    .pair {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 6px;
    }
    .item-row {
      margin-bottom: 4px;
    }
    .item-name {
      font-weight: 700;
      word-break: break-word;
    }
    .total-row {
      font-size: ${is80 ? '13px' : '11px'};
      font-weight: 700;
      padding-top: 3px;
      margin-top: 3px;
      border-top: 1px dotted #000000;
    }
    .status-retur {
      margin-top: 4px;
      padding: 2px 4px;
      border: 1px solid #000000;
      font-weight: 700;
      text-align: center;
    }
    .footer {
      margin-top: 6px;
      text-align: center;
      font-size: ${is80 ? '10px' : '8.5px'};
    }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="center">
      ${
        settings.logoDataUrl
          ? `<img class="store-logo" src="${settings.logoDataUrl}" alt="${escapeHtml(
              settings.storeName
            )}" />`
          : ''
      }
      <p class="store-name">${escapeHtml(settings.storeName || 'Kasir Minsora')}</p>
      ${
        settings.storeAddress
          ? `<div class="muted">${escapeHtml(settings.storeAddress)}</div>`
          : ''
      }
      ${
        settings.storePhone
          ? `<div class="muted">Telp: ${escapeHtml(settings.storePhone)}</div>`
          : ''
      }
      ${
        settings.receiptHeader
          ? `<div class="muted" style="font-style:italic;margin-top:2px;">${escapeHtml(
              settings.receiptHeader
            )}</div>`
          : ''
      }
    </div>

    <div class="divider"></div>

    <div class="muted">
      <div class="pair"><span>No</span><span class="bold">${escapeHtml(tx.invoiceNo)}</span></div>
      <div class="pair"><span>Tgl</span><span>${escapeHtml(
        new Date(tx.createdAt).toLocaleString('id-ID')
      )}</span></div>
      <div class="pair"><span>Kasir</span><span>${escapeHtml(tx.cashierName || 'Kasir')}</span></div>
      <div class="pair"><span>Member</span><span>${escapeHtml(
        tx.customerName || 'Pelanggan Umum'
      )}</span></div>
      ${
        tx.status === 'returned'
          ? `<div class="status-retur">*** RETUR TRANSAKSI ***</div>`
          : ''
      }
    </div>

    <div class="divider"></div>

    <div>${itemsHtml}</div>

    <div class="divider"></div>

    <div class="muted">
      <div class="pair"><span>Subtotal</span><span>${escapeHtml(rupiah(tx.subtotal))}</span></div>
      ${
        tx.tierDiscount > 0
          ? `<div class="pair"><span>Diskon ${escapeHtml(
              tx.customerTier || 'Member'
            )}</span><span>-${escapeHtml(rupiah(tx.tierDiscount))}</span></div>`
          : ''
      }
      ${
        tx.promoDiscount > 0
          ? `<div class="pair"><span>${escapeHtml(
              tx.promoName || 'Promo'
            )}</span><span>-${escapeHtml(rupiah(tx.promoDiscount))}</span></div>`
          : ''
      }
      ${
        tx.pointsDiscount > 0
          ? `<div class="pair"><span>Tukar ${tx.pointsRedeemed} Poin</span><span>-${escapeHtml(
              rupiah(tx.pointsDiscount)
            )}</span></div>`
          : ''
      }
      <div class="pair total-row"><span>TOTAL</span><span>${escapeHtml(
        rupiah(tx.total)
      )}</span></div>
      <div class="pair" style="margin-top:2px;"><span>Bayar (${escapeHtml(
        tx.paymentMethod
      )})</span><span>${escapeHtml(rupiah(tx.cashPaid))}</span></div>
      ${
        tx.paymentMethod === 'Tunai'
          ? `<div class="pair bold"><span>Kembali</span><span>${escapeHtml(
              rupiah(tx.changeAmount)
            )}</span></div>`
          : ''
      }
      ${
        tx.pointsEarned > 0
          ? `<div class="pair"><span>Poin Didapat</span><span>+${tx.pointsEarned} Poin</span></div>`
          : ''
      }
    </div>

    <div class="divider"></div>

    <div class="footer">${footerHtml}</div>
  </div>
</body>
</html>`;
}

export function triggerThermalBrowserPrint(
  tx: POSTransaction,
  settings: POSSettings,
  onSyncFallbackPrint: () => void
): void {
  const isTouchMobile =
    typeof window !== 'undefined' &&
    (/android|iphone|ipad|ipod/i.test(navigator.userAgent) ||
      window.matchMedia('(pointer: coarse)').matches);

  // On mobile Chrome/Safari, synchronous window.print() inside the click handler
  // preserves user activation cleanly whereas iframe/setTimeout print may be suppressed.
  if (isTouchMobile) {
    onSyncFallbackPrint();
    return;
  }

  const html = buildThermalReceiptHtml(tx, settings);
  printHtmlInIframe(html, onSyncFallbackPrint);
}

export function exportThermalReceiptPDF(
  tx: POSTransaction,
  settings: POSSettings
): boolean {
  const is80 = settings.paperWidth === '80mm';
  const widthMm = is80 ? 80 : 58;
  const margin = 3;
  const printableW = widthMm - margin * 2;

  // Estimate height cleanly so receipt roll PDF never clips
  const footerLines = (settings.receiptFooter || 'Terima kasih!').split('\n').length;
  const estHeightMm = Math.max(
    95,
    58 + tx.items.length * 10 + footerLines * 4 + (settings.logoDataUrl ? 12 : 0)
  );

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [widthMm, estHeightMm]
  });

  let y = 5;
  const centerX = widthMm / 2;

  doc.setFont('courier', 'bold');
  doc.setFontSize(is80 ? 11 : 9.5);
  const storeTitleLines = doc.splitTextToSize(
    (settings.storeName || 'Kasir Minsora').toUpperCase(),
    printableW
  );
  doc.text(storeTitleLines, centerX, y, { align: 'center' });
  y += storeTitleLines.length * 4;

  doc.setFont('courier', 'normal');
  doc.setFontSize(is80 ? 8.5 : 7.5);
  if (settings.storeAddress) {
    const addrLines = doc.splitTextToSize(settings.storeAddress, printableW);
    doc.text(addrLines, centerX, y, { align: 'center' });
    y += addrLines.length * 3.2;
  }
  if (settings.storePhone) {
    doc.text(`Telp: ${settings.storePhone}`, centerX, y, { align: 'center' });
    y += 3.5;
  }

  const drawDash = () => {
    doc.setLineDashPattern([1, 1], 0);
    doc.line(margin, y, widthMm - margin, y);
    doc.setLineDashPattern([], 0);
    y += 3.5;
  };

  drawDash();

  const drawPair = (left: string, right: string, bold = false) => {
    doc.setFont('courier', bold ? 'bold' : 'normal');
    doc.text(left, margin, y);
    doc.text(right, widthMm - margin, y, { align: 'right' });
    y += 3.6;
  };

  drawPair('No', tx.invoiceNo, true);
  drawPair('Tgl', new Date(tx.createdAt).toLocaleString('id-ID'));
  drawPair('Kasir', tx.cashierName || 'Kasir');
  drawPair('Member', tx.customerName || 'Umum');
  y += 0.5;
  drawDash();

  for (const item of tx.items) {
    doc.setFont('courier', 'bold');
    const nameLines = doc.splitTextToSize(item.name, printableW);
    doc.text(nameLines, margin, y);
    y += nameLines.length * 3.4;
    drawPair(`${item.qty} x ${rupiah(item.price)}`, rupiah(item.price * item.qty));
  }

  y += 0.5;
  drawDash();

  drawPair('Subtotal', rupiah(tx.subtotal));
  if (tx.tierDiscount > 0) drawPair(`Diskon ${tx.customerTier || ''}`, `-${rupiah(tx.tierDiscount)}`);
  if (tx.promoDiscount > 0) drawPair('Promo', `-${rupiah(tx.promoDiscount)}`);
  if (tx.pointsDiscount > 0) drawPair(`Tukar Poin`, `-${rupiah(tx.pointsDiscount)}`);

  doc.setFontSize(is80 ? 10 : 8.5);
  drawPair('TOTAL', rupiah(tx.total), true);
  doc.setFontSize(is80 ? 8.5 : 7.5);
  drawPair(`Bayar (${tx.paymentMethod})`, rupiah(tx.cashPaid));
  if (tx.paymentMethod === 'Tunai') {
    drawPair('Kembali', rupiah(tx.changeAmount), true);
  }
  if (tx.pointsEarned > 0) {
    drawPair('Poin Didapat', `+${tx.pointsEarned} Poin`);
  }

  y += 0.5;
  drawDash();

  doc.setFont('courier', 'normal');
  const fLines = doc.splitTextToSize(
    settings.receiptFooter || 'Terima kasih telah berbelanja!',
    printableW
  );
  doc.text(fLines, centerX, y, { align: 'center' });

  return savePdfSafely(doc, `Struk_${tx.invoiceNo}_${settings.paperWidth}.pdf`);
}
