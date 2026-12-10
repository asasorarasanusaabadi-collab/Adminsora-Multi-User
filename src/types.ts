export type SubscriptionStatus = 'trial' | 'active' | 'pending_verification' | 'locked';

export type TokenPackageId = '30' | '90' | '365';

export interface UserProfile {
  uid: string;
  email: string;
  ownerName: string;
  businessName: string;
  role?: string;
  createdAt?: string;
  updatedAt?: string;
  registeredAt?: string;
  expiredAt?: string;
  subscriptionStatus?: SubscriptionStatus;
  tokenPackage?: TokenPackageId;
  paymentProofImage?: string;
  paymentReference?: string;
  paymentNotes?: string;
  paymentSubmittedAt?: string;
  verifiedAt?: string;
  verifiedBy?: string;
}

export interface TokenConfig {
  purchaseLink: string;
  paymentInstructions?: string;
  price30Days?: number;
  price90Days?: number;
  price365Days?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface Product {
  id: number;
  no: number;
  name: string;
  code: string;
  category: string;
  categoryCode: string;
  subCategory: string;
  unit: string;
  formula: string;
  pack: string;
  group: string;
  shelf: number; // shelf life in days
  stock?: number;
  sellingPrice?: number;
  hpp?: number;
  minStock?: number;
  userId?: string;
  _docId?: string;
}

export type HalalStatus = 'Aman' | 'Butuh Dokumen' | 'Kritis';

export interface Ingredient {
  id: number;
  name: string;
  brand: string;
  producer: string;
  stock: number;
  unit: string;
  cert: string;
  valid: string;
  status: HalalStatus;
  userId?: string;
  _docId?: string;
}

export interface ProductionBatch {
  id: number | string;
  _docId?: string;
  date: string;
  productName: string;
  productCode?: string;
  qty: number;
  batch: string;
  ed: string;
  buyer?: string;
  notes?: string;
  userId?: string;
}

export interface PurchaseReceipt {
  name: string;
  type: string;
  dataUrl: string;
  size?: number;
  uploadedAt?: string;
}

export interface Purchase {
  id: number;
  date: string;
  ingredient: string;
  qty: number;
  unit: string;
  supplier: string;
  total: number;
  receiptStatus?: string;
  receipt?: PurchaseReceipt;
  poNumber?: string;
  paymentStatus?: 'Dibayar' | 'Belum Dibayar';
  paymentMethod?: string;
  userId?: string;
  _docId?: string;
}

export interface InvoiceItem {
  id: string | number;
  name: string;
  qty: number;
  price: number;
  subtotal: number;
  product_id?: string;
  sku?: string;
  unit_price?: number;
  unit_hpp?: number;
}

export interface Sale {
  id: number;
  date: string;
  productId: number;
  productName: string;
  qty: number;
  price: number;
  total: number;
  buyer: string;
  invoiceNo?: string;
  paymentStatus?: 'Lunas' | 'Belum Lunas' | 'Retur';
  paymentMethod?: string;
  customerAddress?: string;
  dueDate?: string;
  items?: InvoiceItem[];
  notes?: string;
  bankInfo?: {
    bankName?: string;
    accountNo?: string;
    accountName?: string;
    swiftBic?: string;
    branch?: string;
  };
  external_ref?: string;
  origin_pos_tx_id?: string | null;
  event_type?: 'SALE' | 'RETURN';
  source?: string;
  tenant_id?: string;
  outlet_id?: string;
  shift_id?: string | null;
  nomor_invoice?: string;
  tanggal_transaksi?: string;
  pelanggan_id?: string | null;
  gross_total?: number;
  discount_total?: number;
  points_redeemed_rp?: number;
  tax_total?: number;
  total_penjualan?: number;
  total_hpp?: number;
  laba_kotor?: number;
  metode_bayar?: 'TUNAI' | 'QRIS' | 'TRANSFER';
  status_lunas?: 'lunas' | 'retur';
  synced_at?: unknown;
  userId?: string;
  _docId?: string;
}

export interface HPPHistoryItem {
  id: number;
  date: string;
  productId: number;
  productName: string;
  qty: number;
  total: number;
  unit: number;
  margin: number;
  selling: number;
  userId?: string;
  _docId?: string;
}

export interface Expense {
  id: number;
  date: string;
  category: string;
  description: string;
  amount: number;
  userId?: string;
  _docId?: string;
}

export type CashFlowType = 'Pemasukan' | 'Pengeluaran';
export type CashFlowSource =
  | 'Penjualan'
  | 'Pembelian Bahan'
  | 'Biaya Operasional'
  | 'Modal'
  | 'Manual'
  | 'Lainnya';

export interface CashTransaction {
  id: string | number;
  date: string;
  trxNo: string;
  type: CashFlowType;
  category: string;
  description: string;
  paymentMethod: string;
  amount: number;
  source: CashFlowSource;
  refId?: string | number;
  notes?: string;
  isAuto?: boolean;
  runningBalance?: number;
  userId?: string;
  _docId?: string;
}

export interface CashSettings {
  initialBalanceDate: string;
  initialBalanceAmount: number;
  initialBalanceNotes: string;
  userId?: string;
}

export interface Activity {
  id: string | number;
  time: string;
  action: string;
  detail: string;
}

export interface CompanyProfile {
  name: string;
  nib: string;
  npwp?: string;
  taxpayerType?: 'Orang Pribadi' | 'Badan';
  taxIdKPP?: string;
  khNumber: string;
  certNumber: string;
  validUntil: string;
  address: string;
  phone?: string;
  email?: string;
  bankName?: string;
  bankAccountNo?: string;
  bankAccountName?: string;
  bankSwift?: string;
  halalSupervisor: string;
  supervisorCert: string;
  halalPolicy: string;
  logoUrl?: string;
  userId?: string;
}

export interface AuditQuestion {
  no: number;
  question: string;
  clause?: string;
}

export interface AuditSection {
  code: string;
  title: string;
  items: AuditQuestion[];
}

export interface AuditAnswer {
  no: number;
  result: 'Ya' | 'Tidak' | 'N/A';
  evidence: string;
  remark: string;
}

export interface AuditRecord {
  id: number;
  date: string;
  auditor: string;
  auditee: string;
  unit: string;
  answers: Record<number, AuditAnswer>;
  conclusion: 'Memenuhi' | 'Dengan Catatan' | 'Tidak Memenuhi';
  findings: string;
  correctiveActions: string;
  dueDate: string;
  verificationStatus: 'Selesai' | 'Dalam Proses' | 'Belum Terverifikasi';
  userId?: string;
  _docId?: string;
}

export interface UMKMDetailSummary {
  uid: string;
  companyProfile: CompanyProfile | null;
  productsCount: number;
  ingredientsCount: number;
  ingredientsIssueCount: number;
  productionsCount: number;
  salesCount: number;
  totalRevenue: number;
  paidRevenue: number;
  auditsCount: number;
  lastSaleDate?: string;
  lastProductionDate?: string;
}

export type NavPage =
  | 'dashboard'
  | 'products'
  | 'productImport'
  | 'ingredients'
  | 'ingredientImport'
  | 'production'
  | 'purchases'
  | 'hpp'
  | 'sales'
  | 'pos'
  | 'finance'
  | 'tax'
  | 'reports'
  | 'alerts'
  | 'settings'
  | 'superAdmin';
