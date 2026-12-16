import { POSSettings, POSTransaction } from '../types/pos';
import { rupiah } from './formatters';

interface BluetoothRemoteGATTCharacteristicLike {
  properties: {
    write?: boolean;
    writeWithoutResponse?: boolean;
  };
  writeValueWithResponse?: (value: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
  writeValue?: (value: BufferSource) => Promise<void>;
}

interface BluetoothRemoteGATTServiceLike {
  getCharacteristics: () => Promise<BluetoothRemoteGATTCharacteristicLike[]>;
}

interface BluetoothRemoteGATTServerLike {
  connected: boolean;
  connect: () => Promise<BluetoothRemoteGATTServerLike>;
  disconnect: () => void;
  getPrimaryServices: () => Promise<BluetoothRemoteGATTServiceLike[]>;
}

interface BluetoothDeviceLike {
  name?: string;
  gatt?: BluetoothRemoteGATTServerLike;
  addEventListener?: (type: string, listener: () => void) => void;
}

interface NavigatorBluetoothLike {
  requestDevice: (options: {
    filters?: Array<{ services?: string[]; namePrefix?: string }>;
    optionalServices?: string[];
    acceptAllDevices?: boolean;
  }) => Promise<BluetoothDeviceLike>;
}

const PRINTER_SERVICE_UUIDS = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb'
];

let connectedDevice: BluetoothDeviceLike | null = null;
let writableCharacteristic: BluetoothRemoteGATTCharacteristicLike | null = null;

export function isWebBluetoothSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean((navigator as unknown as { bluetooth?: NavigatorBluetoothLike }).bluetooth)
  );
}

export function getConnectedPrinterName(): string | null {
  if (connectedDevice?.gatt?.connected && writableCharacteristic) {
    return connectedDevice.name || 'Printer Thermal Bluetooth';
  }
  return null;
}

export function disconnectBluetoothPrinter(): void {
  try {
    if (connectedDevice?.gatt?.connected) {
      connectedDevice.gatt.disconnect();
    }
  } catch {
    // ignore
  }
  connectedDevice = null;
  writableCharacteristic = null;
}

export async function connectBluetoothPrinter(): Promise<string> {
  const bt = (navigator as unknown as { bluetooth?: NavigatorBluetoothLike }).bluetooth;
  if (!bt) {
    throw new Error(
      'Web Bluetooth tidak didukung di browser ini. Gunakan Google Chrome di Android/Desktop atau gunakan Cetak Struk browser.'
    );
  }

  let device: BluetoothDeviceLike;
  try {
    device = await bt.requestDevice({
      acceptAllDevices: true,
      optionalServices: PRINTER_SERVICE_UUIDS
    });
  } catch (err: any) {
    if (err?.name === 'NotFoundError') {
      throw new Error('Pemilihan printer Bluetooth dibatalkan.');
    }
    throw new Error(err?.message || 'Gagal membuka pemindai Bluetooth.');
  }

  if (!device.gatt) {
    throw new Error('Perangkat Bluetooth tidak mendukung koneksi GATT thermal printer.');
  }

  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();

  let foundChar: BluetoothRemoteGATTCharacteristicLike | null = null;
  for (const svc of services) {
    try {
      const chars = await svc.getCharacteristics();
      for (const ch of chars) {
        if (ch.properties.writeWithoutResponse || ch.properties.write) {
          foundChar = ch;
          break;
        }
      }
      if (foundChar) break;
    } catch {
      // continue scanning other GATT services
    }
  }

  if (!foundChar) {
    throw new Error(
      'Karakteristik tulis ESC/POS tidak ditemukan pada perangkat Bluetooth yang dipilih.'
    );
  }

  connectedDevice = device;
  writableCharacteristic = foundChar;

  device.addEventListener?.('gattserverdisconnected', () => {
    writableCharacteristic = null;
  });

  return device.name || 'Printer Thermal Bluetooth';
}

function sanitizeAscii(text: string): string {
  return (text || '')
    .replace(/[^\x20-\x7E\n]/g, ' ')
    .replace(/\r/g, '');
}

function padPair(left: string, right: string, cols: number): string {
  const cleanLeft = sanitizeAscii(left);
  const cleanRight = sanitizeAscii(right);
  if (cleanLeft.length + cleanRight.length + 1 <= cols) {
    return cleanLeft + ' '.repeat(cols - cleanLeft.length - cleanRight.length) + cleanRight;
  }
  const maxLeft = Math.max(4, cols - cleanRight.length - 1);
  const truncatedLeft = cleanLeft.slice(0, maxLeft);
  const spaces = Math.max(1, cols - truncatedLeft.length - cleanRight.length);
  return truncatedLeft + ' '.repeat(spaces) + cleanRight;
}

function wrapTextLines(text: string, cols: number): string[] {
  const lines: string[] = [];
  const paragraphs = sanitizeAscii(text).split('\n');
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let line = '';
    for (const w of words) {
      if (!line) {
        line = w;
      } else if (line.length + 1 + w.length <= cols) {
        line += ` ${w}`;
      } else {
        lines.push(line);
        line = w;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

function encodeEscPosReceipt(tx: POSTransaction, settings: POSSettings): Uint8Array {
  const cols = settings.paperWidth === '80mm' ? 48 : 32;
  const divider = '-'.repeat(cols);
  const bytes: number[] = [];

  const pushCmd = (...cmd: number[]) => bytes.push(...cmd);
  const pushText = (txt: string) => {
    const clean = sanitizeAscii(txt);
    for (let i = 0; i < clean.length; i++) {
      bytes.push(clean.charCodeAt(i) & 0xff);
    }
    bytes.push(0x0a);
  };

  // ESC @ (Init)
  pushCmd(0x1b, 0x40);

  // Align Center + Bold Store Name
  pushCmd(0x1b, 0x61, 0x01);
  pushCmd(0x1b, 0x45, 0x01);
  for (const l of wrapTextLines(settings.storeName || 'Kasir Minsora', cols)) {
    pushText(l);
  }
  pushCmd(0x1b, 0x45, 0x00);

  if (settings.storeAddress) {
    for (const l of wrapTextLines(settings.storeAddress, cols)) {
      pushText(l);
    }
  }
  if (settings.storePhone) {
    pushText(`Telp: ${settings.storePhone}`);
  }
  if (settings.receiptHeader) {
    for (const l of wrapTextLines(settings.receiptHeader, cols)) {
      pushText(l);
    }
  }

  // Align Left
  pushCmd(0x1b, 0x61, 0x00);
  pushText(divider);
  pushText(`No     : ${tx.invoiceNo}`);
  pushText(`Tgl    : ${new Date(tx.createdAt).toLocaleString('id-ID')}`);
  pushText(`Kasir  : ${tx.cashierName || 'Kasir'}`);
  pushText(`Member : ${tx.customerName || 'Pelanggan Umum'}`);
  if (tx.status === 'returned') {
    pushText('STATUS : RETUR / DIBATALKAN');
  }
  pushText(divider);

  for (const item of tx.items) {
    for (const nameLine of wrapTextLines(item.name, cols)) {
      pushText(nameLine);
    }
    const left = `${item.qty} x ${rupiah(item.price)}`;
    const right = rupiah(item.price * item.qty);
    pushText(padPair(left, right, cols));
  }

  pushText(divider);
  pushText(padPair('Subtotal', rupiah(tx.subtotal), cols));
  if (tx.tierDiscount > 0) {
    pushText(padPair(`Diskon ${tx.customerTier || 'Member'}`, `-${rupiah(tx.tierDiscount)}`, cols));
  }
  if (tx.promoDiscount > 0) {
    pushText(padPair('Promo', `-${rupiah(tx.promoDiscount)}`, cols));
  }
  if (tx.pointsDiscount > 0) {
    pushText(padPair(`Tukar ${tx.pointsRedeemed} Poin`, `-${rupiah(tx.pointsDiscount)}`, cols));
  }

  pushCmd(0x1b, 0x45, 0x01);
  pushText(padPair('TOTAL', rupiah(tx.total), cols));
  pushCmd(0x1b, 0x45, 0x00);

  pushText(padPair(`Bayar (${tx.paymentMethod})`, rupiah(tx.cashPaid), cols));
  if (tx.paymentMethod === 'Tunai') {
    pushText(padPair('Kembali', rupiah(tx.changeAmount), cols));
  }
  if (tx.pointsEarned > 0) {
    pushText(padPair('Poin Didapat', `+${tx.pointsEarned} Poin`, cols));
  }

  pushText(divider);
  pushCmd(0x1b, 0x61, 0x01);
  if (settings.receiptFooter) {
    for (const l of wrapTextLines(settings.receiptFooter, cols)) {
      pushText(l);
    }
  }
  pushText('');
  pushText('');
  pushText('');

  // GS V 66 0 (Partial cut if supported)
  pushCmd(0x1d, 0x56, 0x42, 0x00);

  return new Uint8Array(bytes);
}

async function writeBytesChunked(data: Uint8Array): Promise<void> {
  if (!writableCharacteristic) {
    await connectBluetoothPrinter();
  }
  const ch = writableCharacteristic;
  if (!ch) {
    throw new Error('Printer Bluetooth belum terhubung.');
  }

  const CHUNK_SIZE = 20;
  for (let offset = 0; offset < data.length; offset += CHUNK_SIZE) {
    const chunk = data.slice(offset, offset + CHUNK_SIZE);
    if (ch.properties.writeWithoutResponse && ch.writeValueWithoutResponse) {
      await ch.writeValueWithoutResponse(chunk);
    } else if (ch.writeValueWithResponse) {
      await ch.writeValueWithResponse(chunk);
    } else if (ch.writeValue) {
      await ch.writeValue(chunk);
    }
    await new Promise((r) => setTimeout(r, 15));
  }
}

export async function printReceiptViaBluetooth(
  tx: POSTransaction,
  settings: POSSettings
): Promise<string> {
  const bytes = encodeEscPosReceipt(tx, settings);
  await writeBytesChunked(bytes);
  return getConnectedPrinterName() || 'Printer Bluetooth';
}

export async function testPrintBluetooth(settings: POSSettings): Promise<string> {
  const sampleTx: POSTransaction = {
    id: 'test-print',
    tenant_id: settings.tenant_id,
    branch_id: settings.branch_id,
    invoiceNo: 'POS-TEST-001',
    createdAt: new Date().toISOString(),
    cashierName: 'Admin Kasir',
    customerName: 'Tes Printer Thermal',
    items: [
      {
        key: 'sample',
        kind: 'product',
        refId: 'sample',
        name: 'Tes Koneksi ESC/POS',
        sku: 'TEST',
        price: 15000,
        hpp: 7500,
        qty: 1
      }
    ],
    subtotal: 15000,
    tierDiscount: 0,
    promoDiscount: 0,
    pointsRedeemed: 0,
    pointsDiscount: 0,
    pointsEarned: 1,
    total: 15000,
    totalHpp: 7500,
    grossProfit: 7500,
    paymentMethod: 'Tunai',
    cashPaid: 20000,
    changeAmount: 5000,
    status: 'completed',
    syncedToServer: false
  };
  return printReceiptViaBluetooth(sampleTx, settings);
}

export interface ThermalBarcodeLabelJob {
  name: string;
  barcode: string;
  sku?: string;
  price: number;
  qty: number;
}

function isValidEan13Digits(code: string): boolean {
  if (!/^\d{13}$/.test(code)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = Number(code[i]);
    sum += i % 2 === 0 ? d : d * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(code[12]);
}

function encodeEscPosBarcodeLabels(
  jobs: ThermalBarcodeLabelJob[],
  options: {
    showStoreName?: boolean;
    storeName?: string;
    showPrice?: boolean;
    showSku?: boolean;
    paperWidth?: '58mm' | '80mm';
  }
): Uint8Array {
  const cols = options.paperWidth === '80mm' ? 48 : 32;
  const bytes: number[] = [];

  const pushCmd = (...cmd: number[]) => bytes.push(...cmd);
  const pushText = (txt: string) => {
    const clean = sanitizeAscii(txt);
    for (let i = 0; i < clean.length; i++) {
      bytes.push(clean.charCodeAt(i) & 0xff);
    }
    bytes.push(0x0a);
  };

  // ESC @ (Init)
  pushCmd(0x1b, 0x40);

  for (const job of jobs) {
    const count = Math.max(1, Math.min(200, Math.round(job.qty || 1)));
    const code = sanitizeAscii((job.barcode || job.sku || '').trim());
    if (!code) continue;

    for (let c = 0; c < count; c++) {
      // Align Center
      pushCmd(0x1b, 0x61, 0x01);

      if (options.showStoreName && options.storeName) {
        pushText(options.storeName.slice(0, cols));
      }

      // Bold Product Name
      pushCmd(0x1b, 0x45, 0x01);
      for (const l of wrapTextLines(job.name, cols).slice(0, 2)) {
        pushText(l);
      }
      pushCmd(0x1b, 0x45, 0x00);

      if (options.showPrice) {
        pushCmd(0x1b, 0x45, 0x01);
        pushText(rupiah(job.price));
        pushCmd(0x1b, 0x45, 0x00);
      }

      if (options.showSku && job.sku) {
        pushText(`SKU: ${job.sku}`);
      }

      // Barcode settings: HRI below (2), Font A (0), Height 64, Width 2
      pushCmd(0x1d, 0x48, 0x02);
      pushCmd(0x1d, 0x66, 0x00);
      pushCmd(0x1d, 0x68, 64);
      pushCmd(0x1d, 0x77, options.paperWidth === '80mm' ? 3 : 2);

      if (isValidEan13Digits(code)) {
        // GS k 67 12 <12 digits> (EAN13)
        pushCmd(0x1d, 0x6b, 67, 12);
        for (let i = 0; i < 12; i++) {
          bytes.push(code.charCodeAt(i) & 0xff);
        }
      } else {
        // GS k 73 len { B <code128>
        const safeCode = code.slice(0, 24);
        pushCmd(0x1d, 0x6b, 73, safeCode.length + 2, 0x7b, 0x42);
        for (let i = 0; i < safeCode.length; i++) {
          bytes.push(safeCode.charCodeAt(i) & 0xff);
        }
      }

      pushText('');
      pushText('--------------------------------'.slice(0, cols));
      pushText('');
    }
  }

  // Feed and partial cut
  pushText('');
  pushCmd(0x1d, 0x56, 0x42, 0x00);

  return new Uint8Array(bytes);
}

export async function printBarcodeLabelsViaBluetooth(
  jobs: ThermalBarcodeLabelJob[],
  options: {
    showStoreName?: boolean;
    storeName?: string;
    showPrice?: boolean;
    showSku?: boolean;
    paperWidth?: '58mm' | '80mm';
  }
): Promise<string> {
  const bytes = encodeEscPosBarcodeLabels(jobs, options);
  await writeBytesChunked(bytes);
  return getConnectedPrinterName() || 'Printer Thermal Bluetooth';
}

export function normalizeWhatsAppPhone(phone?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function buildWhatsAppReceiptText(
  tx: POSTransaction,
  settings: POSSettings
): string {
  const lines: string[] = [
    `*${settings.storeName || 'Kasir Minsora'}*`,
    settings.storeAddress ? settings.storeAddress : '',
    '--------------------------------',
    `No Struk : ${tx.invoiceNo}`,
    `Tanggal  : ${new Date(tx.createdAt).toLocaleString('id-ID')}`,
    `Kasir    : ${tx.cashierName || 'Kasir'}`,
    `Pelanggan: ${tx.customerName || 'Pelanggan Umum'}`,
    '--------------------------------',
    ...tx.items.map(
      (item) => `• ${item.name}\n  ${item.qty} x ${rupiah(item.price)} = *${rupiah(item.price * item.qty)}*`
    ),
    '--------------------------------',
    `Subtotal : ${rupiah(tx.subtotal)}`,
    tx.tierDiscount > 0 ? `Diskon Member : -${rupiah(tx.tierDiscount)}` : '',
    tx.promoDiscount > 0 ? `Promo (${tx.promoName || 'Diskon'}) : -${rupiah(tx.promoDiscount)}` : '',
    tx.pointsDiscount > 0 ? `Tukar ${tx.pointsRedeemed} Poin : -${rupiah(tx.pointsDiscount)}` : '',
    `*TOTAL : ${rupiah(tx.total)}*`,
    `Bayar (${tx.paymentMethod}) : ${rupiah(tx.cashPaid)}`,
    tx.paymentMethod === 'Tunai' ? `Kembalian : ${rupiah(tx.changeAmount)}` : '',
    tx.pointsEarned > 0 ? `Poin Didapat : +${tx.pointsEarned} Poin` : '',
    '--------------------------------',
    settings.receiptFooter || 'Terima kasih telah berbelanja!'
  ].filter(Boolean);

  return lines.join('\n');
}

export function buildWhatsAppReceiptUrl(
  tx: POSTransaction,
  settings: POSSettings,
  phoneOverride?: string
): string {
  const normalizedPhone = normalizeWhatsAppPhone(phoneOverride || tx.customerPhone);
  const encodedText = encodeURIComponent(buildWhatsAppReceiptText(tx, settings));
  return normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;
}
