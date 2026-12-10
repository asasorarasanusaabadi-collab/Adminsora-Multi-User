import Dexie, { Table } from 'dexie';
import {
  POSAccountTierState,
  POSBranch,
  POSBundle,
  POSCartItem,
  POSCashMovement,
  POSCustomer,
  POSHeldBill,
  POSPluginDefinition,
  POSPluginId,
  POSProduct,
  POSPromo,
  POSSettings,
  POSShift,
  POSStaffMember,
  POSStockMovement,
  POSStoreName,
  POSSyncOutboxItem,
  POSSyncQueueItem,
  POSTransaction
} from '../types/pos';

const DB_NAME = 'MinsoraPOS_V2';
const LEGACY_DB_NAME = 'MinsoraPOS_DB';
const DB_VERSION = 2;
const LS_FALLBACK_PREFIX = 'minsora_pos_ls_store_';
const MEMORY_ONLY_STORES = new Set<POSStoreName>(['transactions', 'sync_outbox', 'sync_queue']);

export const DEFAULT_TENANT_ID = 'tenant_minsora_default';
export const DEFAULT_BRANCH_ID = 'branch_pusat_01';

export const ACTIVE_SHIFT_LS_KEY = 'active_shift_id';
export const ACTIVE_CART_LS_KEY = 'active_cart';
export const ACTIVE_BRANCH_LS_KEY = 'minsora_pos_active_branch_id';
export const ACTIVE_STAFF_LS_KEY = 'minsora_pos_active_staff_id';

const ALL_STORES: POSStoreName[] = [
  'products',
  'bundles',
  'promos',
  'customers',
  'transactions',
  'shifts',
  'settings',
  'branches',
  'staff',
  'stock_movements',
  'cash_movements',
  'held_bills',
  'sync_queue',
  'sync_outbox',
  'account_tier'
];

export function generatePosUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export const POS_PLUGIN_CATALOG: POSPluginDefinition[] = [
  {
    id: 'loyalty',
    name: 'Loyalty & Tier Member',
    description: 'Kumpul & tukar poin pelanggan, tier VIP/Reseller, dan diskon otomatis member.',
    coinCost: 0,
    badge: 'Gratis Aktif'
  },
  {
    id: 'multi_unit',
    name: 'Multi-Satuan Produk',
    description: 'Jual satu produk dalam berbagai satuan (Pcs, Pack, Box, Lusin) dengan konversi stok otomatis.',
    coinCost: 150,
    badge: '150 Coin'
  },
  {
    id: 'imei_serial',
    name: 'Lacak IMEI / Serial Number',
    description: 'Catat nomor IMEI/SN unik saat transaksi produk elektronik, gadget, atau garansi.',
    coinCost: 200,
    badge: '200 Coin'
  },
  {
    id: 'split_join_bill',
    name: 'Split / Join Bill & Hold',
    description: 'Simpan sementara tagihan meja/pelanggan, gabung nota, atau bayar split beberapa metode.',
    coinCost: 250,
    badge: '250 Coin'
  },
  {
    id: 'raw_materials',
    name: 'Integrasi Bahan Baku',
    description: 'Tautkan produk kasir dengan catatan resep & stok bahan baku MinSora ERP.',
    coinCost: 300,
    badge: '300 Coin'
  },
  {
    id: 'multi_printer',
    name: 'Multi-Printer Routing',
    description: 'Pisahkan rute cetak struk Kasir, Dapur, dan Gudang secara bersamaan.',
    coinCost: 200,
    badge: '200 Coin'
  },
  {
    id: 'olshopin_subdomain',
    name: 'Subdomain Olshopin Storefront',
    description: 'Aktifkan katalog toko online instan di subdomain *.olshopin.id langsung dari stok POS.',
    coinCost: 350,
    badge: '350 Coin'
  }
];

export const DEFAULT_POS_SETTINGS: POSSettings = {
  id: `pos_config_${DEFAULT_BRANCH_ID}`,
  tenant_id: DEFAULT_TENANT_ID,
  branch_id: DEFAULT_BRANCH_ID,
  storeName: 'Kasir Minsora',
  storeAddress: '',
  storePhone: '',
  receiptHeader: 'Terima kasih telah berbelanja!',
  receiptFooter: 'Barang yang sudah dibeli dapat diretur sesuai S&K.\nPowered by MinSora ERP',
  paperWidth: '58mm',
  qrisConfig: {
    enabled: true,
    merchantName: '',
    providerName: '',
    nmid: '',
    instructionNote: 'Scan QRIS, masukkan nominal tagihan, lalu tunjukkan bukti bayar ke kasir.',
    showOnCheckout: true,
    autoOpenModalOnSelect: false
  },
  pointsEarnPerSpend: 10000,
  pointRedeemValue: 100,
  vipDiscountPct: 5,
  resellerDiscountPct: 10,
  printerRoutes: {
    cashierEnabled: true,
    kitchenEnabled: false,
    warehouseEnabled: false
  },
  updatedAt: new Date().toISOString()
};

export function buildDefaultBranch(
  tenantId: string,
  businessProfile?: { name?: string; address?: string; phone?: string }
): POSBranch {
  return {
    id: DEFAULT_BRANCH_ID,
    tenant_id: tenantId,
    code: 'CBG-01',
    name: businessProfile?.name?.trim() ? `${businessProfile.name.trim()} — Pusat` : 'Cabang Pusat',
    address: businessProfile?.address?.trim() || '',
    phone: businessProfile?.phone?.trim() || '',
    isDefault: true,
    isActive: true,
    updatedAt: new Date().toISOString()
  };
}

export function buildDefaultStaffList(
  tenantId: string,
  branchId: string,
  ownerName = 'Pemilik Usaha'
): POSStaffMember[] {
  const now = new Date().toISOString();
  return [
    {
      id: `staff_owner_${tenantId}`,
      tenant_id: tenantId,
      branch_id: 'ALL',
      name: ownerName.trim() || 'Pemilik Usaha',
      role: 'Owner',
      pin: '1234',
      isActive: true,
      updatedAt: now
    },
    {
      id: `staff_manager_${tenantId}`,
      tenant_id: tenantId,
      branch_id: branchId,
      name: 'Manager Cabang',
      role: 'Manager',
      pin: '2222',
      isActive: true,
      updatedAt: now
    },
    {
      id: `staff_kasir1_${tenantId}`,
      tenant_id: tenantId,
      branch_id: branchId,
      name: 'Kasir Pagi',
      role: 'Kasir',
      pin: '1111',
      isActive: true,
      updatedAt: now
    },
    {
      id: `staff_kasir2_${tenantId}`,
      tenant_id: tenantId,
      branch_id: branchId,
      name: 'Kasir Sore',
      role: 'Kasir',
      pin: '3333',
      isActive: true,
      updatedAt: now
    },
    {
      id: `staff_gudang_${tenantId}`,
      tenant_id: tenantId,
      branch_id: branchId,
      name: 'Staf Gudang & Stok',
      role: 'Gudang',
      pin: '4444',
      isActive: true,
      updatedAt: now
    }
  ];
}

export function buildDefaultAccountTier(
  tenantId: string,
  branchId: string,
  storeSlug = 'toko'
): POSAccountTierState {
  const cleanSlug =
    storeSlug
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'toko-minsora';
  const refSuffix = tenantId.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase() || 'MS01';
  const plugins: Record<POSPluginId, { unlocked: boolean; enabled: boolean }> = {
    loyalty: { unlocked: true, enabled: true },
    multi_unit: { unlocked: false, enabled: false },
    imei_serial: { unlocked: false, enabled: false },
    split_join_bill: { unlocked: false, enabled: false },
    raw_materials: { unlocked: false, enabled: false },
    multi_printer: { unlocked: false, enabled: false },
    olshopin_subdomain: { unlocked: false, enabled: false }
  };

  return {
    id: `account_tier_${tenantId}`,
    tenant_id: tenantId,
    branch_id: branchId,
    planTier: 'Starter',
    coinBalance: 500,
    referralCode: `MINSORA-${refSuffix}`,
    referredCount: 0,
    olshopinSubdomain: cleanSlug,
    plugins,
    ledger: [
      {
        id: 'coin-welcome',
        title: 'Bonus Aktivasi Kasir Minsora',
        delta: 500,
        type: 'earn',
        createdAt: new Date().toISOString()
      }
    ],
    updatedAt: new Date().toISOString()
  };
}

const BASE_DEXIE_STORES = {
  products: 'id, tenant_id, branch_id, [tenant_id+branch_id], barcode, sku',
  bundles: 'id, tenant_id, branch_id, [tenant_id+branch_id]',
  promos: 'id, tenant_id, branch_id, [tenant_id+branch_id]',
  customers: 'id, tenant_id, branch_id, [tenant_id+branch_id], phone',
  transactions: 'id, tenant_id, branch_id, [tenant_id+branch_id], createdAt, shiftId, syncedToServer',
  shifts: 'id, tenant_id, branch_id, [tenant_id+branch_id], status, openedAt',
  settings: 'id, tenant_id, branch_id, [tenant_id+branch_id]',
  branches: 'id, tenant_id, code',
  staff: 'id, tenant_id, branch_id, role',
  stock_movements: 'id, tenant_id, branch_id, [tenant_id+branch_id], productId, createdAt',
  cash_movements: 'id, tenant_id, branch_id, [tenant_id+branch_id], type, createdAt',
  held_bills: 'id, tenant_id, branch_id, [tenant_id+branch_id], createdAt',
  sync_queue: 'id, tenant_id, branch_id, status, entityType, createdAt',
  account_tier: 'id, tenant_id'
};

class MinsoraPOSDexie extends Dexie {
  products!: Table<POSProduct, string>;
  bundles!: Table<POSBundle, string>;
  promos!: Table<POSPromo, string>;
  customers!: Table<POSCustomer, string>;
  transactions!: Table<POSTransaction, string>;
  shifts!: Table<POSShift, string>;
  settings!: Table<POSSettings, string>;
  branches!: Table<POSBranch, string>;
  staff!: Table<POSStaffMember, string>;
  stock_movements!: Table<POSStockMovement, string>;
  cash_movements!: Table<POSCashMovement, string>;
  held_bills!: Table<POSHeldBill, string>;
  sync_queue!: Table<POSSyncQueueItem, string>;
  sync_outbox!: Table<POSSyncOutboxItem, string>;
  account_tier!: Table<POSAccountTierState, string>;

  constructor() {
    super(DB_NAME);
    this.version(1).stores(BASE_DEXIE_STORES);
    this.version(DB_VERSION).stores({
      ...BASE_DEXIE_STORES,
      sync_outbox: 'pos_tx_id, sync_status, event_type, origin_pos_tx_id, created_at'
    });
  }
}

let dexieInstance: MinsoraPOSDexie | null = null;
let forceMemoryFallback = typeof indexedDB === 'undefined';
const inMemoryStoreFallback = new Map<POSStoreName, Map<string, any>>();

function getMemoryMap(storeName: POSStoreName): Map<string, any> {
  let map = inMemoryStoreFallback.get(storeName);
  if (!map) {
    map = new Map<string, any>();
    inMemoryStoreFallback.set(storeName, map);
  }
  return map;
}

function getRecordKey(storeName: POSStoreName, item: any): string {
  return storeName === 'sync_outbox' ? String(item.pos_tx_id) : String(item.id);
}

function getDexie(): MinsoraPOSDexie | null {
  if (forceMemoryFallback || typeof indexedDB === 'undefined') return null;
  if (!dexieInstance) {
    dexieInstance = new MinsoraPOSDexie();
  }
  return dexieInstance;
}

// Fallback store helpers: NEVER use localStorage for transactions, sync_outbox, or sync_queue
function readFallbackStore<T>(storeName: POSStoreName): T[] {
  if (MEMORY_ONLY_STORES.has(storeName)) {
    return Array.from(getMemoryMap(storeName).values()) as T[];
  }
  try {
    const raw = localStorage.getItem(`${LS_FALLBACK_PREFIX}${storeName}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return Array.from(getMemoryMap(storeName).values()) as T[];
  }
}

function writeFallbackStore<T>(storeName: POSStoreName, items: T[]): void {
  const mem = getMemoryMap(storeName);
  mem.clear();
  for (const item of items) {
    mem.set(getRecordKey(storeName, item), item);
  }
  if (MEMORY_ONLY_STORES.has(storeName)) return;
  try {
    localStorage.setItem(`${LS_FALLBACK_PREFIX}${storeName}`, JSON.stringify(items));
  } catch {
    // ignore quota error
  }
}

export function isUsingLocalStorageFallback(): boolean {
  return forceMemoryFallback;
}

export async function getAllFromStore<T>(storeName: POSStoreName): Promise<T[]> {
  const db = getDexie();
  if (!db) return readFallbackStore<T>(storeName);
  try {
    return (await db.table<T, string>(storeName).toArray()) || [];
  } catch {
    forceMemoryFallback = true;
    return readFallbackStore<T>(storeName);
  }
}

export async function getByIdFromStore<T>(
  storeName: POSStoreName,
  id: string
): Promise<T | undefined> {
  const db = getDexie();
  if (!db) {
    return readFallbackStore<T>(storeName).find((item) => getRecordKey(storeName, item) === id);
  }
  try {
    return await db.table<T, string>(storeName).get(id);
  } catch {
    forceMemoryFallback = true;
    return readFallbackStore<T>(storeName).find((item) => getRecordKey(storeName, item) === id);
  }
}

export async function putToStore<T>(
  storeName: POSStoreName,
  item: T
): Promise<void> {
  const key = getRecordKey(storeName, item);
  const db = getDexie();
  if (!db) {
    const list = readFallbackStore<T>(storeName);
    const exists = list.some((x) => getRecordKey(storeName, x) === key);
    writeFallbackStore(
      storeName,
      exists ? list.map((x) => (getRecordKey(storeName, x) === key ? item : x)) : [item, ...list]
    );
    return;
  }
  try {
    await db.table<T, string>(storeName).put(item);
  } catch {
    forceMemoryFallback = true;
    const list = readFallbackStore<T>(storeName);
    const exists = list.some((x) => getRecordKey(storeName, x) === key);
    writeFallbackStore(
      storeName,
      exists ? list.map((x) => (getRecordKey(storeName, x) === key ? item : x)) : [item, ...list]
    );
  }
}

export async function putManyToStore<T>(
  storeName: POSStoreName,
  items: T[]
): Promise<void> {
  if (items.length === 0) return;
  const db = getDexie();
  if (!db) {
    const map = new Map<string, T>();
    for (const existing of readFallbackStore<T>(storeName)) {
      map.set(getRecordKey(storeName, existing), existing);
    }
    for (const next of items) {
      map.set(getRecordKey(storeName, next), next);
    }
    writeFallbackStore(storeName, Array.from(map.values()));
    return;
  }
  try {
    await db.table<T, string>(storeName).bulkPut(items);
  } catch {
    forceMemoryFallback = true;
    const map = new Map<string, T>();
    for (const existing of readFallbackStore<T>(storeName)) {
      map.set(getRecordKey(storeName, existing), existing);
    }
    for (const next of items) {
      map.set(getRecordKey(storeName, next), next);
    }
    writeFallbackStore(storeName, Array.from(map.values()));
  }
}

export async function deleteFromStore(storeName: POSStoreName, id: string): Promise<void> {
  const db = getDexie();
  if (!db) {
    writeFallbackStore(
      storeName,
      readFallbackStore<any>(storeName).filter((x) => getRecordKey(storeName, x) !== id)
    );
    return;
  }
  try {
    await db.table<any, string>(storeName).delete(id);
  } catch {
    forceMemoryFallback = true;
    writeFallbackStore(
      storeName,
      readFallbackStore<any>(storeName).filter((x) => getRecordKey(storeName, x) !== id)
    );
  }
}

export async function clearStore(storeName: POSStoreName): Promise<void> {
  const db = getDexie();
  if (!db) {
    writeFallbackStore(storeName, []);
    return;
  }
  try {
    await db.table<any, string>(storeName).clear();
  } catch {
    forceMemoryFallback = true;
    writeFallbackStore(storeName, []);
  }
}

// ==================== SYNC OUTBOX STORE HELPERS ====================

export async function getAllOutboxItems(): Promise<POSSyncOutboxItem[]> {
  const rows = await getAllFromStore<POSSyncOutboxItem>('sync_outbox');
  return rows.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
}

export async function getOutboxItem(posTxId: string): Promise<POSSyncOutboxItem | undefined> {
  return getByIdFromStore<POSSyncOutboxItem>('sync_outbox', posTxId);
}

export async function isOriginTxSynced(originPosTxId?: string | null): Promise<boolean> {
  if (!originPosTxId) return true;
  const db = getDexie();
  if (!db) {
    const found = readFallbackStore<POSSyncOutboxItem>('sync_outbox').find(
      (item) => item.pos_tx_id === originPosTxId || item.payload?.pos_tx_id === originPosTxId
    );
    if (found) return found.sync_status === 'synced';
    const tx = readFallbackStore<POSTransaction>('transactions').find(
      (t) => t.pos_tx_id === originPosTxId || t.id === originPosTxId
    );
    return Boolean(tx?.syncedToServer);
  }
  const direct = await db.sync_outbox.get(originPosTxId);
  if (direct) return direct.sync_status === 'synced';
  // Legacy fallback check if origin transaction already existed before sync_outbox was introduced
  const legacyTx = await db.transactions.get(originPosTxId);
  return Boolean(legacyTx?.syncedToServer);
}

export async function getPendingAndRetryOutboxItems(
  limit = 15,
  includeFailedTargetIds?: Set<string>
): Promise<POSSyncOutboxItem[]> {
  const nowMs = Date.now();
  const db = getDexie();
  let candidates: POSSyncOutboxItem[] = [];

  if (!db) {
    candidates = readFallbackStore<POSSyncOutboxItem>('sync_outbox').filter(
      (item) => item.sync_status === 'pending' || item.sync_status === 'failed'
    );
  } else {
    try {
      const [pendingRows, failedRows] = await Promise.all([
        db.sync_outbox.where('sync_status').equals('pending').toArray(),
        db.sync_outbox.where('sync_status').equals('failed').toArray()
      ]);
      candidates = [...pendingRows, ...failedRows];
    } catch {
      candidates = (await getAllOutboxItems()).filter(
        (item) => item.sync_status === 'pending' || item.sync_status === 'failed'
      );
    }
  }

  const ready = candidates.filter((item) => {
    if (includeFailedTargetIds && includeFailedTargetIds.size > 0) {
      return includeFailedTargetIds.has(item.pos_tx_id);
    }
    if (item.sync_status === 'pending') return true;
    if (item.sync_status === 'failed') {
      if ((item.retry_count || 0) >= 8) return false;
      if (!item.next_retry_at) return true;
      const nextMs = new Date(item.next_retry_at).getTime();
      return Number.isNaN(nextMs) || nowMs >= nextMs;
    }
    return false;
  });

  // Process SALES before RETURNS so same-batch origin dependencies have best ordering
  ready.sort((a, b) => {
    if (a.event_type !== b.event_type) {
      return a.event_type === 'SALE' ? -1 : 1;
    }
    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });

  return ready.slice(0, limit);
}

export async function putOutboxItems(items: POSSyncOutboxItem[]): Promise<void> {
  if (items.length === 0) return;
  await putManyToStore('sync_outbox', items);
}

export async function commitSaleAtomic(params: {
  transaction: POSTransaction;
  outboxItem: POSSyncOutboxItem;
  changedProducts: POSProduct[];
  stockMovements: POSStockMovement[];
  updatedCustomer?: POSCustomer;
  updatedShift?: POSShift;
  cashMovement?: POSCashMovement;
}): Promise<void> {
  const db = getDexie();
  if (!db) {
    await putToStore('transactions', params.transaction);
    await putToStore('sync_outbox', params.outboxItem);
    if (params.changedProducts.length > 0) await putManyToStore('products', params.changedProducts);
    if (params.stockMovements.length > 0) await putManyToStore('stock_movements', params.stockMovements);
    if (params.updatedCustomer) await putToStore('customers', params.updatedCustomer);
    if (params.updatedShift) await putToStore('shifts', params.updatedShift);
    if (params.cashMovement) await putToStore('cash_movements', params.cashMovement);
    return;
  }

  await db.transaction(
    'rw',
    [
      db.transactions,
      db.sync_outbox,
      db.products,
      db.stock_movements,
      db.customers,
      db.shifts,
      db.cash_movements
    ],
    async () => {
      await db.transactions.put(params.transaction);
      await db.sync_outbox.put(params.outboxItem);
      if (params.changedProducts.length > 0) {
        await db.products.bulkPut(params.changedProducts);
      }
      if (params.stockMovements.length > 0) {
        await db.stock_movements.bulkPut(params.stockMovements);
      }
      if (params.updatedCustomer) {
        await db.customers.put(params.updatedCustomer);
      }
      if (params.updatedShift) {
        await db.shifts.put(params.updatedShift);
      }
      if (params.cashMovement) {
        await db.cash_movements.put(params.cashMovement);
      }
    }
  );
}

export async function commitReturnAtomic(params: {
  transaction: POSTransaction;
  outboxItem: POSSyncOutboxItem;
  changedProducts: POSProduct[];
  stockMovements: POSStockMovement[];
  updatedCustomer?: POSCustomer;
  updatedShift?: POSShift;
}): Promise<void> {
  const db = getDexie();
  if (!db) {
    await putToStore('transactions', params.transaction);
    await putToStore('sync_outbox', params.outboxItem);
    if (params.changedProducts.length > 0) await putManyToStore('products', params.changedProducts);
    if (params.stockMovements.length > 0) await putManyToStore('stock_movements', params.stockMovements);
    if (params.updatedCustomer) await putToStore('customers', params.updatedCustomer);
    if (params.updatedShift) await putToStore('shifts', params.updatedShift);
    return;
  }

  await db.transaction(
    'rw',
    [db.transactions, db.sync_outbox, db.products, db.stock_movements, db.customers, db.shifts],
    async () => {
      await db.transactions.put(params.transaction);
      await db.sync_outbox.put(params.outboxItem);
      if (params.changedProducts.length > 0) {
        await db.products.bulkPut(params.changedProducts);
      }
      if (params.stockMovements.length > 0) {
        await db.stock_movements.bulkPut(params.stockMovements);
      }
      if (params.updatedCustomer) {
        await db.customers.put(params.updatedCustomer);
      }
      if (params.updatedShift) {
        await db.shifts.put(params.updatedShift);
      }
    }
  );
}

export interface POSDatabaseSnapshot {
  dbName: string;
  version: number;
  exportedAt: string;
  stores: {
    products: POSProduct[];
    bundles: POSBundle[];
    promos: POSPromo[];
    customers: POSCustomer[];
    transactions: POSTransaction[];
    shifts: POSShift[];
    settings: POSSettings[];
    branches?: POSBranch[];
    staff?: POSStaffMember[];
    stock_movements?: POSStockMovement[];
    cash_movements?: POSCashMovement[];
    held_bills?: POSHeldBill[];
    sync_queue?: POSSyncQueueItem[];
    sync_outbox?: POSSyncOutboxItem[];
    account_tier?: POSAccountTierState[];
  };
}

export async function exportPOSDatabaseJSON(): Promise<POSDatabaseSnapshot> {
  const [
    products,
    bundles,
    promos,
    customers,
    transactions,
    shifts,
    settings,
    branches,
    staff,
    stock_movements,
    cash_movements,
    held_bills,
    sync_queue,
    sync_outbox,
    account_tier
  ] = await Promise.all([
    getAllFromStore<POSProduct>('products'),
    getAllFromStore<POSBundle>('bundles'),
    getAllFromStore<POSPromo>('promos'),
    getAllFromStore<POSCustomer>('customers'),
    getAllFromStore<POSTransaction>('transactions'),
    getAllFromStore<POSShift>('shifts'),
    getAllFromStore<POSSettings>('settings'),
    getAllFromStore<POSBranch>('branches'),
    getAllFromStore<POSStaffMember>('staff'),
    getAllFromStore<POSStockMovement>('stock_movements'),
    getAllFromStore<POSCashMovement>('cash_movements'),
    getAllFromStore<POSHeldBill>('held_bills'),
    getAllFromStore<POSSyncQueueItem>('sync_queue'),
    getAllFromStore<POSSyncOutboxItem>('sync_outbox'),
    getAllFromStore<POSAccountTierState>('account_tier')
  ]);

  return {
    dbName: DB_NAME,
    version: DB_VERSION,
    exportedAt: new Date().toISOString(),
    stores: {
      products,
      bundles,
      promos,
      customers,
      transactions,
      shifts,
      settings,
      branches,
      staff,
      stock_movements,
      cash_movements,
      held_bills,
      sync_queue,
      sync_outbox,
      account_tier
    }
  };
}

export async function restorePOSDatabaseJSON(
  snapshot: POSDatabaseSnapshot,
  fallbackTenantId = DEFAULT_TENANT_ID,
  fallbackBranchId = DEFAULT_BRANCH_ID
): Promise<void> {
  if (!snapshot || !snapshot.stores || typeof snapshot.stores !== 'object') {
    throw new Error('Format file backup JSON tidak valid.');
  }

  for (const storeName of ALL_STORES) {
    await clearStore(storeName);
    const rows = (snapshot.stores as Record<string, any[]>)[storeName];
    if (Array.isArray(rows) && rows.length > 0) {
      if (storeName === 'sync_outbox') {
        const normalizedOutbox = rows.filter((row) => row && row.pos_tx_id);
        await putManyToStore(storeName, normalizedOutbox);
      } else {
        const normalized = rows
          .filter((row) => row && row.id)
          .map((row) => ({
            ...row,
            tenant_id: row.tenant_id || fallbackTenantId,
            branch_id: row.branch_id || fallbackBranchId
          }));
        await putManyToStore(storeName, normalized);
      }
    }
  }
}

// Lightweight localStorage helpers for UI session state
export function getActiveShiftIdLS(branchId?: string): string | null {
  try {
    if (branchId) {
      return (
        localStorage.getItem(`${ACTIVE_SHIFT_LS_KEY}_${branchId}`) ||
        localStorage.getItem(ACTIVE_SHIFT_LS_KEY)
      );
    }
    return localStorage.getItem(ACTIVE_SHIFT_LS_KEY);
  } catch {
    return null;
  }
}

export function setActiveShiftIdLS(shiftId: string | null, branchId?: string): void {
  try {
    const key = branchId ? `${ACTIVE_SHIFT_LS_KEY}_${branchId}` : ACTIVE_SHIFT_LS_KEY;
    if (shiftId) localStorage.setItem(key, shiftId);
    else localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function getActiveCartLS(branchId?: string): POSCartItem[] {
  try {
    const key = branchId ? `${ACTIVE_CART_LS_KEY}_${branchId}` : ACTIVE_CART_LS_KEY;
    const raw = localStorage.getItem(key) || (branchId ? null : localStorage.getItem(ACTIVE_CART_LS_KEY));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setActiveCartLS(items: POSCartItem[], branchId?: string): void {
  try {
    const key = branchId ? `${ACTIVE_CART_LS_KEY}_${branchId}` : ACTIVE_CART_LS_KEY;
    if (items.length === 0) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(items));
    }
  } catch {
    // ignore
  }
}

export function getActiveBranchIdLS(tenantId: string): string | null {
  try {
    return localStorage.getItem(`${ACTIVE_BRANCH_LS_KEY}_${tenantId}`);
  } catch {
    return null;
  }
}

export function setActiveBranchIdLS(tenantId: string, branchId: string): void {
  try {
    localStorage.setItem(`${ACTIVE_BRANCH_LS_KEY}_${tenantId}`, branchId);
  } catch {
    // ignore
  }
}

export function getActiveStaffIdLS(tenantId: string): string | null {
  try {
    return localStorage.getItem(`${ACTIVE_STAFF_LS_KEY}_${tenantId}`);
  } catch {
    return null;
  }
}

export function setActiveStaffIdLS(tenantId: string, staffId: string): void {
  try {
    localStorage.setItem(`${ACTIVE_STAFF_LS_KEY}_${tenantId}`, staffId);
  } catch {
    // ignore
  }
}

const LEGACY_V1_MIGRATED_KEY = 'minsora_pos_v2_migrated_v1';
const DUMMY_CLEANUP_LS_KEY = 'minsora_pos_dummy_cleaned_v1';
const CLEAR_TODAY_MIGRATION_LS_KEY = 'minsora_pos_clear_today_20261208_v1';
const CLEAR_TODAY_TARGET_DATE = '2026-12-08';
const CLEAR_TODAY_CUTOFF_MS = Date.parse('2026-12-08T11:45:00.000Z');
const LEGACY_DUMMY_PRODUCT_IDS = new Set(['pos-p-1', 'pos-p-2', 'pos-p-3', 'pos-p-4']);
const LEGACY_DUMMY_BUNDLE_IDS = new Set(['pos-b-1']);
const LEGACY_DUMMY_PROMO_IDS = new Set(['pos-pr-1', 'pos-pr-2']);
const LEGACY_DUMMY_CUSTOMER_IDS = new Set(['pos-c-1', 'pos-c-2']);

export function toLocalDateKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

async function migrateLegacyV1IndexedDBIfNeeded(
  tenantId: string,
  branchId: string
): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    if (localStorage.getItem(LEGACY_V1_MIGRATED_KEY) === '1') return;
  } catch {
    // continue
  }

  try {
    const legacyRows = await new Promise<Partial<Record<POSStoreName, any[]>>>((resolve) => {
      const req = indexedDB.open(LEGACY_DB_NAME, 1);
      req.onupgradeneeded = () => {
        // Legacy DB did not exist yet; abort creation and resolve empty
        req.transaction?.abort();
      };
      req.onsuccess = async () => {
        const db = req.result;
        const legacyStores: POSStoreName[] = [
          'products',
          'bundles',
          'promos',
          'customers',
          'transactions',
          'shifts',
          'settings'
        ];
        const result: Partial<Record<POSStoreName, any[]>> = {};
        const available = legacyStores.filter((s) => db.objectStoreNames.contains(s));
        if (available.length === 0) {
          db.close();
          resolve(result);
          return;
        }
        await Promise.all(
          available.map(
            (storeName) =>
              new Promise<void>((res) => {
                const tx = db.transaction(storeName, 'readonly');
                const getAllReq = tx.objectStore(storeName).getAll();
                getAllReq.onsuccess = () => {
                  result[storeName] = getAllReq.result || [];
                  res();
                };
                getAllReq.onerror = () => res();
              })
          )
        );
        db.close();
        resolve(result);
      };
      req.onerror = () => resolve({});
    });

    for (const [storeName, rows] of Object.entries(legacyRows) as [POSStoreName, any[]][]) {
      if (!rows || rows.length === 0) continue;
      const stamped = rows.map((row) => {
        if (storeName === 'settings' && row.id === 'pos_config') {
          return {
            ...row,
            id: `pos_config_${branchId}`,
            tenant_id: tenantId,
            branch_id: branchId
          };
        }
        return {
          ...row,
          tenant_id: row.tenant_id || tenantId,
          branch_id: row.branch_id || branchId
        };
      });
      await putManyToStore(storeName, stamped);
    }
  } catch {
    // ignore migration error if no legacy DB
  }

  try {
    localStorage.setItem(LEGACY_V1_MIGRATED_KEY, '1');
  } catch {
    // ignore
  }
}

async function recalculateShiftsFromTransactions(
  affectedShiftIds: Set<string>,
  remainingTxs: POSTransaction[]
): Promise<POSShift[]> {
  if (affectedShiftIds.size === 0) return [];
  const allShifts = await getAllFromStore<POSShift>('shifts');
  const updatedShifts: POSShift[] = [];

  for (const shift of allShifts) {
    if (!affectedShiftIds.has(shift.id)) continue;
    const shiftTxs = remainingTxs.filter((t) => t.shiftId === shift.id);
    const cashSalesTotal = shiftTxs
      .filter((t) => t.paymentMethod === 'Tunai')
      .reduce((sum, t) => sum + t.total, 0);
    const nonCashSalesTotal = shiftTxs
      .filter((t) => t.paymentMethod !== 'Tunai')
      .reduce((sum, t) => sum + t.total, 0);
    const cashRefundTotal = shiftTxs
      .filter((t) => t.status === 'returned' && t.paymentMethod === 'Tunai')
      .reduce((sum, t) => sum + t.total, 0);

    const nextShift: POSShift = {
      ...shift,
      cashSalesTotal,
      nonCashSalesTotal,
      cashRefundTotal
    };

    if (nextShift.status === 'closed') {
      const expectedCash = nextShift.openingCash + cashSalesTotal - cashRefundTotal;
      nextShift.expectedCash = expectedCash;
      nextShift.difference = (nextShift.closingActualCash || 0) - expectedCash;
    }

    updatedShifts.push(nextShift);
  }

  if (updatedShifts.length > 0) {
    await putManyToStore('shifts', updatedShifts);
  }
  return updatedShifts;
}

export async function clearTodayPOSTransactions(
  tenantId?: string,
  branchId?: string
): Promise<{
  deletedTransactions: POSTransaction[];
}> {
  const todayKey = toLocalDateKey(new Date());
  const allTxs = await getAllFromStore<POSTransaction>('transactions');
  const todayTxs = allTxs.filter((tx) => {
    if (tenantId && tx.tenant_id !== tenantId) return false;
    if (branchId && tx.branch_id !== branchId) return false;
    return toLocalDateKey(tx.createdAt) === todayKey;
  });

  if (todayTxs.length === 0) {
    return { deletedTransactions: [] };
  }

  const deleteIds = new Set(todayTxs.map((t) => t.id));
  const remainingTxs = allTxs.filter((tx) => !deleteIds.has(tx.id));
  const affectedShiftIds = new Set<string>();
  for (const tx of todayTxs) {
    if (tx.shiftId) affectedShiftIds.add(tx.shiftId);
  }

  await Promise.all(todayTxs.map((tx) => deleteFromStore('transactions', tx.id)));
  await recalculateShiftsFromTransactions(affectedShiftIds, remainingTxs);

  return { deletedTransactions: todayTxs };
}

async function purgeTodayTransactionsOneTimeIfNeeded(): Promise<void> {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(CLEAR_TODAY_MIGRATION_LS_KEY) === '1') {
      return;
    }
  } catch {
    // continue
  }

  const allTxs = await getAllFromStore<POSTransaction>('transactions');
  const toDelete = allTxs.filter((tx) => {
    const ms = new Date(tx.createdAt).getTime();
    return toLocalDateKey(tx.createdAt) === CLEAR_TODAY_TARGET_DATE && ms <= CLEAR_TODAY_CUTOFF_MS;
  });

  if (toDelete.length > 0) {
    const deleteIds = new Set(toDelete.map((t) => t.id));
    const remainingTxs = allTxs.filter((t) => !deleteIds.has(t.id));
    const affectedShiftIds = new Set<string>();
    for (const tx of toDelete) {
      if (tx.shiftId) affectedShiftIds.add(tx.shiftId);
    }
    await Promise.all(toDelete.map((tx) => deleteFromStore('transactions', tx.id)));
    await recalculateShiftsFromTransactions(affectedShiftIds, remainingTxs);
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CLEAR_TODAY_MIGRATION_LS_KEY, '1');
    }
  } catch {
    // ignore
  }
}

async function purgeLegacyDummyPOSDataIfNeeded(): Promise<void> {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(DUMMY_CLEANUP_LS_KEY) === '1') {
      return;
    }
  } catch {
    // proceed
  }

  await Promise.all([
    ...Array.from(LEGACY_DUMMY_PRODUCT_IDS).map((id) => deleteFromStore('products', id).catch(() => {})),
    ...Array.from(LEGACY_DUMMY_BUNDLE_IDS).map((id) => deleteFromStore('bundles', id).catch(() => {})),
    ...Array.from(LEGACY_DUMMY_PROMO_IDS).map((id) => deleteFromStore('promos', id).catch(() => {})),
    ...Array.from(LEGACY_DUMMY_CUSTOMER_IDS).map((id) => deleteFromStore('customers', id).catch(() => {}))
  ]);

  const cart = getActiveCartLS();
  if (cart.length > 0) {
    const cleanedCart = cart.filter(
      (item) =>
        !(item.kind === 'product' && LEGACY_DUMMY_PRODUCT_IDS.has(item.refId)) &&
        !(item.kind === 'bundle' && LEGACY_DUMMY_BUNDLE_IDS.has(item.refId))
    );
    if (cleanedCart.length !== cart.length) {
      setActiveCartLS(cleanedCart);
    }
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DUMMY_CLEANUP_LS_KEY, '1');
    }
  } catch {
    // ignore
  }
}

export async function clearAllPOSData(branchId?: string): Promise<void> {
  if (branchId) {
    const filterAndDelete = async (storeName: POSStoreName) => {
      const items = await getAllFromStore<any>(storeName);
      const toDel = items.filter((item) => item.branch_id === branchId);
      await Promise.all(toDel.map((item) => deleteFromStore(storeName, item.id)));
    };
    await Promise.all([
      filterAndDelete('products'),
      filterAndDelete('bundles'),
      filterAndDelete('promos'),
      filterAndDelete('customers'),
      filterAndDelete('transactions'),
      filterAndDelete('shifts'),
      filterAndDelete('stock_movements'),
      filterAndDelete('cash_movements'),
      filterAndDelete('held_bills')
    ]);
    setActiveShiftIdLS(null, branchId);
    setActiveCartLS([], branchId);
    return;
  }

  await Promise.all([
    clearStore('products'),
    clearStore('bundles'),
    clearStore('promos'),
    clearStore('customers'),
    clearStore('transactions'),
    clearStore('shifts'),
    clearStore('stock_movements'),
    clearStore('cash_movements'),
    clearStore('held_bills'),
    clearStore('sync_queue')
  ]);
  setActiveShiftIdLS(null);
  setActiveCartLS([]);
}

export async function seedPOSDefaultsIfNeeded(
  businessProfile?: {
    name?: string;
    address?: string;
    phone?: string;
  },
  tenantId = DEFAULT_TENANT_ID,
  ownerName = 'Pemilik Usaha'
): Promise<void> {
  await migrateLegacyV1IndexedDBIfNeeded(tenantId, DEFAULT_BRANCH_ID);
  await purgeLegacyDummyPOSDataIfNeeded();
  await purgeTodayTransactionsOneTimeIfNeeded();

  // 1. Ensure default Branch exists for tenant
  const existingBranches = await getAllFromStore<POSBranch>('branches');
  let tenantBranches = existingBranches.filter((b) => b.tenant_id === tenantId);
  if (tenantBranches.length === 0) {
    const defaultBranch = buildDefaultBranch(tenantId, businessProfile);
    await putToStore('branches', defaultBranch);
    tenantBranches = [defaultBranch];
  }
  const activeBranchId = tenantBranches[0].id;

  // 2. Ensure at least 5 RBAC Staff exist for tenant
  const existingStaff = await getAllFromStore<POSStaffMember>('staff');
  const tenantStaff = existingStaff.filter((s) => s.tenant_id === tenantId);
  if (tenantStaff.length === 0) {
    await putManyToStore('staff', buildDefaultStaffList(tenantId, activeBranchId, ownerName));
  }

  // 3. Ensure Settings exists for default branch
  const settingsId = `pos_config_${activeBranchId}`;
  const existingSettings = await getByIdFromStore<POSSettings>('settings', settingsId);
  if (!existingSettings) {
    await putToStore<POSSettings>('settings', {
      ...DEFAULT_POS_SETTINGS,
      id: settingsId,
      tenant_id: tenantId,
      branch_id: activeBranchId,
      storeName: businessProfile?.name?.trim() || DEFAULT_POS_SETTINGS.storeName,
      storeAddress: businessProfile?.address?.trim() || '',
      storePhone: businessProfile?.phone?.trim() || '',
      updatedAt: new Date().toISOString()
    });
  }

  // 4. Ensure Account Tier / Plugins / Referral Coin state exists
  const tierId = `account_tier_${tenantId}`;
  const existingTier = await getByIdFromStore<POSAccountTierState>('account_tier', tierId);
  if (!existingTier) {
    await putToStore(
      'account_tier',
      buildDefaultAccountTier(tenantId, activeBranchId, businessProfile?.name || 'toko-minsora')
    );
  }
}
