export type POSCustomerTier = 'Umum' | 'VIP' | 'Reseller';
export type POSPaymentMethod = 'Tunai' | 'QRIS' | 'Transfer' | 'Debit';
export type POSPaperWidth = '58mm' | '80mm';

export type POSStaffRole = 'Owner' | 'Manager' | 'Kasir' | 'Gudang';

export type POSPermissionKey =
  | 'transact'
  | 'manageShift'
  | 'viewHPP'
  | 'viewProfit'
  | 'editProduct'
  | 'editStockManual'
  | 'deleteTransaction'
  | 'returnTransaction'
  | 'manageCash'
  | 'manageCustomers'
  | 'manageBranches'
  | 'manageStaff'
  | 'managePlugins'
  | 'manageSettings'
  | 'viewReports'
  | 'cloudSync';

export const ROLE_PERMISSIONS: Record<POSStaffRole, Record<POSPermissionKey, boolean>> = {
  Owner: {
    transact: true,
    manageShift: true,
    viewHPP: true,
    viewProfit: true,
    editProduct: true,
    editStockManual: true,
    deleteTransaction: true,
    returnTransaction: true,
    manageCash: true,
    manageCustomers: true,
    manageBranches: true,
    manageStaff: true,
    managePlugins: true,
    manageSettings: true,
    viewReports: true,
    cloudSync: true
  },
  Manager: {
    transact: true,
    manageShift: true,
    viewHPP: true,
    viewProfit: true,
    editProduct: true,
    editStockManual: true,
    deleteTransaction: true,
    returnTransaction: true,
    manageCash: true,
    manageCustomers: true,
    manageBranches: true,
    manageStaff: false,
    managePlugins: false,
    manageSettings: true,
    viewReports: true,
    cloudSync: true
  },
  Kasir: {
    transact: true,
    manageShift: true,
    viewHPP: false,
    viewProfit: false,
    editProduct: false,
    editStockManual: false,
    deleteTransaction: false,
    returnTransaction: false,
    manageCash: false,
    manageCustomers: true,
    manageBranches: false,
    manageStaff: false,
    managePlugins: false,
    manageSettings: false,
    viewReports: true,
    cloudSync: true
  },
  Gudang: {
    transact: false,
    manageShift: false,
    viewHPP: false,
    viewProfit: false,
    editProduct: true,
    editStockManual: true,
    deleteTransaction: false,
    returnTransaction: false,
    manageCash: false,
    manageCustomers: false,
    manageBranches: false,
    manageStaff: false,
    managePlugins: false,
    manageSettings: false,
    viewReports: false,
    cloudSync: true
  }
};

export interface POSBranch {
  id: string;
  tenant_id: string;
  code: string;
  name: string;
  address: string;
  phone: string;
  isDefault?: boolean;
  isActive: boolean;
  updatedAt: string;
}

export interface POSStaffMember {
  id: string;
  tenant_id: string;
  branch_id: string;
  name: string;
  role: POSStaffRole;
  pin: string;
  isActive: boolean;
  updatedAt: string;
}

export interface POSProductUnitOption {
  name: string;
  conversion: number;
  price: number;
}

export interface POSProduct {
  id: string;
  tenant_id: string;
  branch_id: string;
  sku: string;
  barcode: string;
  name: string;
  category: string;
  price: number;
  hpp: number;
  stock: number;
  minStock: number;
  unit: string;
  multiUnits?: POSProductUnitOption[];
  requiresImei?: boolean;
  rawMaterialNote?: string;
  imageDataUrl?: string;
  erpProductId?: number;
  erpDocId?: string;
  updatedAt: string;
}

export interface POSBundleItem {
  productId: string;
  productName: string;
  qty: number;
}

export interface POSBundle {
  id: string;
  tenant_id: string;
  branch_id: string;
  name: string;
  sku: string;
  barcode?: string;
  price: number;
  items: POSBundleItem[];
  isActive: boolean;
  updatedAt: string;
}

export interface POSPromo {
  id: string;
  tenant_id: string;
  branch_id: string;
  name: string;
  type: 'auto_min_spend' | 'voucher';
  code?: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minSpend: number;
  isActive: boolean;
  updatedAt: string;
}

export interface POSCustomer {
  id: string;
  tenant_id: string;
  branch_id: string;
  name: string;
  phone: string;
  tier: POSCustomerTier;
  points: number;
  totalSpent: number;
  visits: number;
  notes?: string;
  updatedAt: string;
}

export interface POSCartItem {
  key: string; // e.g. 'prod_<id>' or 'bundle_<id>'
  kind: 'product' | 'bundle';
  refId: string;
  name: string;
  sku: string;
  price: number;
  hpp: number;
  qty: number;
  unitName?: string;
  unitConversion?: number;
  imeiSerial?: string;
  bundleComponents?: POSBundleItem[];
}

export interface POSSplitPaymentLine {
  method: POSPaymentMethod;
  amount: number;
}

export interface POSTransaction {
  id: string;
  tenant_id: string;
  branch_id: string;
  invoiceNo: string;
  createdAt: string;
  shiftId?: string;
  staffId?: string;
  cashierName: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  customerTier?: POSCustomerTier;
  items: POSCartItem[];
  subtotal: number;
  tierDiscount: number;
  promoDiscount: number;
  promoName?: string;
  pointsRedeemed: number;
  pointsDiscount: number;
  pointsEarned: number;
  total: number;
  totalHpp: number;
  grossProfit: number;
  paymentMethod: POSPaymentMethod;
  splitPayments?: POSSplitPaymentLine[];
  billLabel?: string;
  cashPaid: number;
  changeAmount: number;
  status: 'completed' | 'returned';
  returnedAt?: string;
  returnReason?: string;
  syncedToServer: boolean;
  pos_tx_id?: string;
  return_pos_tx_id?: string;
}

export interface POSShift {
  id: string;
  tenant_id: string;
  branch_id: string;
  staffId?: string;
  cashierName: string;
  openedAt: string;
  closedAt?: string;
  openingCash: number;
  closingActualCash?: number;
  expectedCash?: number;
  cashSalesTotal: number;
  nonCashSalesTotal: number;
  cashRefundTotal: number;
  difference?: number;
  notes?: string;
  status: 'open' | 'closed';
}

export interface POSStockMovement {
  id: string;
  tenant_id: string;
  branch_id: string;
  productId: string;
  productName: string;
  delta: number;
  previousStock: number;
  nextStock: number;
  reason: string;
  staffName: string;
  createdAt: string;
}

export interface POSCashMovement {
  id: string;
  tenant_id: string;
  branch_id: string;
  type: 'in' | 'out';
  category: string;
  amount: number;
  notes: string;
  staffName: string;
  createdAt: string;
}

export interface POSHeldBill {
  id: string;
  tenant_id: string;
  branch_id: string;
  label: string;
  customerId?: string;
  items: POSCartItem[];
  createdAt: string;
}

export interface POSQrisConfig {
  enabled: boolean;
  merchantName: string;
  providerName?: string;
  nmid?: string;
  imageDataUrl?: string;
  instructionNote?: string;
  showOnCheckout: boolean;
  autoOpenModalOnSelect?: boolean;
}

export interface POSSettings {
  id: string;
  tenant_id: string;
  branch_id: string;
  storeName: string;
  storeAddress: string;
  storePhone: string;
  receiptHeader: string;
  receiptFooter: string;
  paperWidth: POSPaperWidth;
  logoDataUrl?: string;
  qrisConfig?: POSQrisConfig;
  pointsEarnPerSpend: number;
  pointRedeemValue: number;
  vipDiscountPct: number;
  resellerDiscountPct: number;
  customCategories?: string[];
  syncCentralStock?: boolean;
  printerRoutes?: {
    cashierEnabled: boolean;
    kitchenEnabled: boolean;
    warehouseEnabled: boolean;
  };
  updatedAt: string;
}

export type POSPluginId =
  | 'multi_unit'
  | 'imei_serial'
  | 'split_join_bill'
  | 'loyalty'
  | 'raw_materials'
  | 'multi_printer'
  | 'olshopin_subdomain';

export interface POSPluginDefinition {
  id: POSPluginId;
  name: string;
  description: string;
  coinCost: number;
  badge: string;
}

export interface POSReferralLedgerItem {
  id: string;
  title: string;
  delta: number;
  type: 'earn' | 'spend';
  createdAt: string;
}

export interface POSAccountTierState {
  id: string;
  tenant_id: string;
  branch_id: string;
  planTier: 'Starter' | 'Business Pro';
  coinBalance: number;
  referralCode: string;
  referredCount: number;
  olshopinSubdomain: string;
  plugins: Record<POSPluginId, { unlocked: boolean; enabled: boolean }>;
  ledger: POSReferralLedgerItem[];
  updatedAt: string;
}

export type POSSyncEntityType =
  | 'product'
  | 'bundle'
  | 'promo'
  | 'customer'
  | 'transaction'
  | 'shift'
  | 'stock_movement'
  | 'cash_movement'
  | 'branch'
  | 'staff'
  | 'settings'
  | 'account_tier';

export type POSSyncAction = 'create' | 'update' | 'delete';

export interface POSSyncQueueItem {
  id: string;
  tenant_id: string;
  branch_id: string;
  entityType: POSSyncEntityType;
  entityId: string;
  action: POSSyncAction;
  summary: string;
  payload?: unknown;
  status: 'pending' | 'synced' | 'error';
  retries: number;
  lastError?: string;
  createdAt: string;
  syncedAt?: string;
}

export type POSSyncIndicatorState = 'online' | 'offline' | 'pending' | 'syncing';

export type POSOutboxStatus = 'pending' | 'synced' | 'failed';
export type POSOutboxEventType = 'SALE' | 'RETURN';

export interface POSOutboxItemLine {
  product_id: string;
  erp_product_id?: number;
  erp_doc_id?: string;
  sku: string;
  name: string;
  qty: number;
  unit_price: number;
  unit_hpp: number;
  price: number;
  subtotal: number;
}

export interface POSOutboxPayload {
  pos_tx_id: string;
  origin_pos_tx_id?: string | null;
  event_type: POSOutboxEventType;
  source: 'KASIR_MINSORA';
  tenant_id: string;
  outlet_id: string;
  shift_id?: string | null;
  no_struk: string;
  tanggal_transaksi: string;
  customer_id?: string | null;
  customer_name: string;
  gross_total: number;
  discount_total: number;
  points_redeemed_rp: number;
  tax_total: number;
  net_total: number;
  total_hpp: number;
  metode_bayar: 'TUNAI' | 'QRIS' | 'TRANSFER';
  items: POSOutboxItemLine[];
}

export interface POSSyncOutboxItem {
  pos_tx_id: string;
  event_type: POSOutboxEventType;
  origin_pos_tx_id?: string | null;
  payload: POSOutboxPayload;
  sync_status: POSOutboxStatus;
  retry_count: number;
  last_error?: string | null;
  created_at: string;
  synced_at?: string | null;
  next_retry_at?: string | null;
}

export type POSStoreName =
  | 'products'
  | 'bundles'
  | 'promos'
  | 'customers'
  | 'transactions'
  | 'shifts'
  | 'settings'
  | 'branches'
  | 'staff'
  | 'stock_movements'
  | 'cash_movements'
  | 'held_bills'
  | 'sync_queue'
  | 'sync_outbox'
  | 'account_tier';
