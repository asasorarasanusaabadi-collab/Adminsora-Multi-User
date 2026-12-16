import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import {
  POSAccountTierState,
  POSBranch,
  POSBundle,
  POSCartItem,
  POSCashMovement,
  POSCustomer,
  POSHeldBill,
  POSOutboxItemLine,
  POSPaymentMethod,
  POSPermissionKey,
  POSPluginId,
  POSProduct,
  POSPromo,
  POSSettings,
  POSShift,
  POSSplitPaymentLine,
  POSStaffMember,
  POSStockMovement,
  POSSyncAction,
  POSSyncEntityType,
  POSSyncIndicatorState,
  POSSyncOutboxItem,
  POSSyncQueueItem,
  POSTransaction,
  ROLE_PERMISSIONS
} from '../types/pos';
import {
  DEFAULT_BRANCH_ID,
  DEFAULT_POS_SETTINGS,
  DEFAULT_TENANT_ID,
  POSDatabaseSnapshot,
  POS_PLUGIN_CATALOG,
  buildDefaultAccountTier,
  buildDefaultBranch,
  buildDefaultStaffList,
  clearAllPOSData,
  clearTodayPOSTransactions,
  commitReturnAtomic,
  commitSaleAtomic,
  deleteFromStore,
  exportPOSDatabaseJSON,
  generatePosUUID,
  getActiveBranchIdLS,
  getActiveCartLS,
  getActiveShiftIdLS,
  getActiveStaffIdLS,
  getAllFromStore,
  getAllOutboxItems,
  isUsingLocalStorageFallback,
  putManyToStore,
  putOutboxItems,
  putToStore,
  restorePOSDatabaseJSON,
  seedPOSDefaultsIfNeeded,
  setActiveBranchIdLS,
  setActiveCartLS,
  setActiveShiftIdLS,
  setActiveStaffIdLS
} from '../services/posDb';
import {
  CloudBackendKind,
  firestorePOSCloudAdapter,
  supabasePOSCloudAdapter
} from '../services/posCloudAdapter';
import {
  OutboxFlushResult,
  syncOutboxToFirestore
} from '../services/syncOutboxToFirestore';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { downloadBlobSafely } from '../utils/pdfHelper';

function mapPaymentMethodToOutbox(method: POSPaymentMethod): 'TUNAI' | 'QRIS' | 'TRANSFER' {
  if (method === 'Tunai') return 'TUNAI';
  if (method === 'QRIS') return 'QRIS';
  return 'TRANSFER';
}

function buildOutboxLinesFromCart(
  items: POSCartItem[],
  allProducts: POSProduct[],
  tenantId: string,
  branchId: string,
  isReturn: boolean
): POSOutboxItemLine[] {
  const lines: POSOutboxItemLine[] = [];
  const prodById = new Map<string, POSProduct>();
  for (const p of allProducts) {
    if (p.tenant_id === tenantId && p.branch_id === branchId) {
      prodById.set(p.id, p);
    } else if (!prodById.has(p.id)) {
      prodById.set(p.id, p);
    }
  }

  const sign = isReturn ? -1 : 1;

  for (const item of items) {
    if (item.kind === 'bundle' && item.bundleComponents && item.bundleComponents.length > 0) {
      const bundleAbsTotal = Math.round(item.price * item.qty);
      const weights = item.bundleComponents.map((comp) => {
        const compProd = prodById.get(comp.productId);
        const refUnit = compProd && compProd.price > 0 ? compProd.price : Math.max(1, compProd?.hpp || 1);
        return Math.max(1, refUnit * comp.qty);
      });
      const totalWeight = weights.reduce((s, w) => s + w, 0) || 1;
      let allocated = 0;

      item.bundleComponents.forEach((comp, idx) => {
        const compProd = prodById.get(comp.productId);
        const absQty = Math.max(1, comp.qty * item.qty);
        const unitHpp = Math.max(0, Number(compProd?.hpp ?? 0));
        const isLast = idx === item.bundleComponents!.length - 1;
        const absSub = isLast
          ? Math.max(0, bundleAbsTotal - allocated)
          : Math.round((bundleAbsTotal * weights[idx]) / totalWeight);
        allocated += absSub;
        const unitPrice = absQty > 0 ? Math.round((absSub / absQty) * 100) / 100 : 0;

        lines.push({
          product_id: comp.productId,
          erp_product_id: compProd?.erpProductId,
          erp_doc_id: compProd?.erpDocId,
          sku: compProd?.sku || item.sku,
          name: compProd?.name || comp.productName,
          qty: sign * absQty,
          unit_price: unitPrice,
          unit_hpp: unitHpp,
          price: unitPrice,
          subtotal: sign * absSub
        });
      });
    } else {
      const prod = prodById.get(item.refId);
      const mult = Math.max(1, item.unitConversion || 1);
      const absQty = Math.max(1, item.qty * mult);
      const absSub = Math.round(item.price * item.qty);
      const unitPrice = mult > 1 ? Math.round((item.price / mult) * 100) / 100 : item.price;
      const unitHpp =
        prod !== undefined
          ? Math.max(0, Number(prod.hpp) || 0)
          : Math.max(0, Number(mult > 1 ? item.hpp / mult : item.hpp) || 0);

      lines.push({
        product_id: item.refId,
        erp_product_id: prod?.erpProductId,
        erp_doc_id: prod?.erpDocId,
        sku: prod?.sku || item.sku,
        name: item.name,
        qty: sign * absQty,
        unit_price: unitPrice,
        unit_hpp: unitHpp,
        price: unitPrice,
        subtotal: sign * absSub
      });
    }
  }

  return lines;
}

interface CompleteSaleParams {
  items: POSCartItem[];
  customer: POSCustomer | null;
  tierDiscount: number;
  promoDiscount: number;
  promoName?: string;
  pointsRedeemed: number;
  pointsDiscount: number;
  pointsEarned: number;
  subtotal: number;
  total: number;
  totalHpp: number;
  paymentMethod: POSPaymentMethod;
  splitPayments?: POSSplitPaymentLine[];
  billLabel?: string;
  cashPaid: number;
  changeAmount: number;
}

interface POSContextValue {
  tenantId: string;
  isLoading: boolean;
  isOnline: boolean;
  storageMode: 'indexeddb' | 'localstorage_fallback';
  cloudBackend: CloudBackendKind;
  setCloudBackend: (backend: CloudBackendKind) => void;

  // Multi-Branch
  branches: POSBranch[];
  activeBranch: POSBranch;
  switchBranch: (branchId: string) => void;
  createBranch: (input: { name: string; code?: string; address?: string; phone?: string }) => Promise<POSBranch>;
  updateBranch: (branch: POSBranch) => Promise<void>;

  // RBAC Staff
  staffList: POSStaffMember[];
  activeStaff: POSStaffMember;
  isStaffLoggedOut: boolean;
  switchStaff: (staffId: string, pinAttempt?: string) => { ok: boolean; error?: string };
  logoutStaffSession: () => void;
  saveStaffMember: (member: POSStaffMember) => Promise<void>;
  deleteStaffMember: (staffId: string) => Promise<void>;
  can: (perm: POSPermissionKey) => boolean;

  // Branch-Scoped Entities
  products: POSProduct[];
  bundles: POSBundle[];
  promos: POSPromo[];
  customers: POSCustomer[];
  transactions: POSTransaction[];
  shifts: POSShift[];
  activeShift: POSShift | null;
  stockMovements: POSStockMovement[];
  cashMovements: POSCashMovement[];
  heldBills: POSHeldBill[];
  settings: POSSettings;
  cart: POSCartItem[];
  setCart: React.Dispatch<React.SetStateAction<POSCartItem[]>>;

  // Offline-First Sync Queue & Outbox Queue
  syncQueue: POSSyncQueueItem[];
  outboxItems: POSSyncOutboxItem[];
  pendingOutboxCount: number;
  failedOutboxCount: number;
  failedOutboxItems: POSSyncOutboxItem[];
  pendingSyncCount: number;
  syncStatus: POSSyncIndicatorState;
  isSyncing: boolean;
  syncMessage: string;
  setSyncMessage: (msg: string) => void;
  syncNow: () => Promise<void>;
  flushOutbox: (targetPosTxIds?: string[]) => Promise<OutboxFlushResult>;
  retryOutboxItem: (posTxId: string) => Promise<void>;
  retryAllFailedOutbox: () => Promise<void>;
  syncAndBackupJSON: () => Promise<void>;

  // Business Account / Plugins & Referral Coins
  accountTier: POSAccountTierState;
  isPluginEnabled: (pluginId: POSPluginId) => boolean;
  togglePlugin: (pluginId: POSPluginId) => Promise<{ ok: boolean; message: string }>;
  unlockPluginWithCoins: (pluginId: POSPluginId) => Promise<{ ok: boolean; message: string }>;
  simulateReferralReward: (friendName?: string) => Promise<void>;
  claimBonusCoins: (amount: number, title: string) => Promise<void>;
  updateOlshopinSubdomain: (subdomain: string) => Promise<void>;

  // Mutations (IndexedDB First + SyncQueue)
  openShift: (cashierName: string, openingCash: number) => Promise<void>;
  closeShift: (actualCash: number, notes: string) => Promise<void>;
  completeSale: (params: CompleteSaleParams) => Promise<POSTransaction>;
  returnTransaction: (txId: string, reason: string) => Promise<void>;
  deleteTransaction: (txId: string) => Promise<void>;
  saveProduct: (product: POSProduct) => Promise<void>;
  saveManyProducts: (items: POSProduct[]) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  adjustProductStock: (productId: string, delta: number, reason: string) => Promise<void>;
  saveBundle: (bundle: POSBundle) => Promise<void>;
  deleteBundle: (id: string) => Promise<void>;
  savePromo: (promo: POSPromo) => Promise<void>;
  deletePromo: (id: string) => Promise<void>;
  saveCustomer: (customer: POSCustomer) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  addCashMovement: (input: {
    type: 'in' | 'out';
    category: string;
    amount: number;
    notes: string;
  }) => Promise<void>;
  holdCurrentBill: (label: string, customerId?: string) => Promise<void>;
  resumeHeldBill: (billId: string, mode: 'replace' | 'join') => Promise<void>;
  deleteHeldBill: (billId: string) => Promise<void>;
  saveSettings: (next: POSSettings) => Promise<void>;
  addCustomCategory: (category: string) => Promise<void>;
  exportDatabase: () => Promise<POSDatabaseSnapshot>;
  restoreDatabase: (snapshot: POSDatabaseSnapshot) => Promise<void>;
  clearTodayTransactions: () => Promise<number>;
  clearBranchData: () => Promise<void>;
}

const POSContext = createContext<POSContextValue | null>(null);

interface POSProviderProps {
  tenantId?: string;
  authUid?: string;
  ownerDisplayName?: string;
  businessProfile?: {
    name?: string;
    address?: string;
    phone?: string;
  };
  isAuthenticated?: boolean;
  onSyncTransactionsToERP?: (unsyncedTxs: POSTransaction[]) => Promise<string[]>;
  onDeleteSyncedPOSTransactions?: (deletedTxs: POSTransaction[]) => Promise<void>;
  children: React.ReactNode;
}

export const POSProvider: React.FC<POSProviderProps> = ({
  tenantId: rawTenantId,
  authUid,
  ownerDisplayName = 'Pemilik Usaha',
  businessProfile,
  isAuthenticated = false,
  onSyncTransactionsToERP,
  onDeleteSyncedPOSTransactions,
  children
}) => {
  const tenantId = rawTenantId?.trim() || DEFAULT_TENANT_ID;
  const resolvedAuthUid = authUid || (isAuthenticated && rawTenantId ? rawTenantId : undefined);
  const isOnline = useOnlineStatus();

  const [isLoading, setIsLoading] = useState(true);
  const loadedTenantRef = useRef<string | null>(null);
  const [cloudBackend, setCloudBackend] = useState<CloudBackendKind>('firebase_firestore');

  const bizName = businessProfile?.name;
  const bizAddress = businessProfile?.address;
  const bizPhone = businessProfile?.phone;
  const hasBizProfile = Boolean(businessProfile);
  const stableBusinessProfile = useMemo(
    () =>
      hasBizProfile
        ? { name: bizName, address: bizAddress, phone: bizPhone }
        : undefined,
    [hasBizProfile, bizName, bizAddress, bizPhone]
  );

  // Raw multi-tenant records
  const [allBranches, setAllBranches] = useState<POSBranch[]>([]);
  const [allStaff, setAllStaff] = useState<POSStaffMember[]>([]);
  const [allProducts, setAllProducts] = useState<POSProduct[]>([]);
  const [allBundles, setAllBundles] = useState<POSBundle[]>([]);
  const [allPromos, setAllPromos] = useState<POSPromo[]>([]);
  const [allCustomers, setAllCustomers] = useState<POSCustomer[]>([]);
  const [allTransactions, setAllTransactions] = useState<POSTransaction[]>([]);
  const [allShifts, setAllShifts] = useState<POSShift[]>([]);
  const [allStockMovements, setAllStockMovements] = useState<POSStockMovement[]>([]);
  const [allCashMovements, setAllCashMovements] = useState<POSCashMovement[]>([]);
  const [allHeldBills, setAllHeldBills] = useState<POSHeldBill[]>([]);
  const [allSettings, setAllSettings] = useState<POSSettings[]>([]);
  const [allSyncQueue, setAllSyncQueue] = useState<POSSyncQueueItem[]>([]);
  const [allOutboxItems, setAllOutboxItems] = useState<POSSyncOutboxItem[]>([]);
  const [accountTierState, setAccountTierState] = useState<POSAccountTierState>(() =>
    buildDefaultAccountTier(tenantId, DEFAULT_BRANCH_ID, bizName)
  );

  // Active selectors
  const [activeBranchId, setActiveBranchId] = useState<string>(
    () => getActiveBranchIdLS(tenantId) || DEFAULT_BRANCH_ID
  );
  const [activeStaffId, setActiveStaffId] = useState<string>(
    () => getActiveStaffIdLS(tenantId) || `staff_owner_${tenantId}`
  );
  const [isStaffLoggedOut, setIsStaffLoggedOut] = useState(false);
  const [activeShiftId, setActiveShiftId] = useState<string | null>(() =>
    getActiveShiftIdLS(getActiveBranchIdLS(tenantId) || DEFAULT_BRANCH_ID)
  );
  const [cart, setCart] = useState<POSCartItem[]>(() =>
    getActiveCartLS(getActiveBranchIdLS(tenantId) || DEFAULT_BRANCH_ID)
  );

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');

  const loadAll = useCallback(async () => {
    const isInitialTenantLoad = loadedTenantRef.current !== tenantId;
    if (isInitialTenantLoad) {
      setIsLoading(true);
    }
    try {
      await seedPOSDefaultsIfNeeded(stableBusinessProfile, tenantId, ownerDisplayName);
      const [
        bchs,
        stfs,
        prods,
        bnds,
        prms,
        custs,
        txs,
        shfs,
        stks,
        cshs,
        hlds,
        cfgs,
        sqs,
        outboxRows,
        tiers
      ] = await Promise.all([
        getAllFromStore<POSBranch>('branches'),
        getAllFromStore<POSStaffMember>('staff'),
        getAllFromStore<POSProduct>('products'),
        getAllFromStore<POSBundle>('bundles'),
        getAllFromStore<POSPromo>('promos'),
        getAllFromStore<POSCustomer>('customers'),
        getAllFromStore<POSTransaction>('transactions'),
        getAllFromStore<POSShift>('shifts'),
        getAllFromStore<POSStockMovement>('stock_movements'),
        getAllFromStore<POSCashMovement>('cash_movements'),
        getAllFromStore<POSHeldBill>('held_bills'),
        getAllFromStore<POSSettings>('settings'),
        getAllFromStore<POSSyncQueueItem>('sync_queue'),
        getAllOutboxItems(),
        getAllFromStore<POSAccountTierState>('account_tier')
      ]);

      const stampTenant = <T extends { tenant_id?: string; branch_id?: string }>(arr: T[]) =>
        arr.map((x) => ({
          ...x,
          tenant_id: x.tenant_id || tenantId,
          branch_id: x.branch_id || DEFAULT_BRANCH_ID
        }));

      const tenantBranches = bchs
        .map((b) => ({ ...b, tenant_id: b.tenant_id || tenantId }))
        .filter((b) => b.tenant_id === tenantId);

      setAllBranches(
        tenantBranches.length > 0
          ? tenantBranches
          : [buildDefaultBranch(tenantId, stableBusinessProfile)]
      );

      const tenantStaff = stfs
        .map((s) => ({
          ...s,
          tenant_id: s.tenant_id || tenantId,
          branch_id: s.branch_id || DEFAULT_BRANCH_ID
        }))
        .filter((s) => s.tenant_id === tenantId);

      setAllStaff(
        tenantStaff.length > 0
          ? tenantStaff
          : buildDefaultStaffList(tenantId, DEFAULT_BRANCH_ID, ownerDisplayName)
      );

      setAllProducts(stampTenant(prods) as POSProduct[]);
      setAllBundles(stampTenant(bnds) as POSBundle[]);
      setAllPromos(stampTenant(prms) as POSPromo[]);
      setAllCustomers(stampTenant(custs) as POSCustomer[]);
      setAllTransactions(
        (stampTenant(txs) as POSTransaction[]).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      );
      setAllShifts(
        (stampTenant(shfs) as POSShift[]).sort(
          (a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime()
        )
      );
      setAllStockMovements(
        (stampTenant(stks) as POSStockMovement[]).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      );
      setAllCashMovements(
        (stampTenant(cshs) as POSCashMovement[]).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      );
      setAllHeldBills(
        (stampTenant(hlds) as POSHeldBill[]).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      );
      setAllSettings(stampTenant(cfgs) as POSSettings[]);
      setAllSyncQueue(
        (stampTenant(sqs) as POSSyncQueueItem[]).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      );
      setAllOutboxItems(outboxRows);

      const foundTier = tiers.find((t) => t.tenant_id === tenantId);
      if (foundTier) {
        setAccountTierState(foundTier);
      }
      loadedTenantRef.current = tenantId;
    } finally {
      setIsLoading(false);
    }
  }, [stableBusinessProfile, ownerDisplayName, tenantId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Derived active branch & active staff
  const branches = useMemo(
    () => allBranches.filter((b) => b.tenant_id === tenantId),
    [allBranches, tenantId]
  );

  const activeBranch = useMemo(() => {
    return (
      branches.find((b) => b.id === activeBranchId) ||
      branches[0] ||
      buildDefaultBranch(tenantId, stableBusinessProfile)
    );
  }, [branches, activeBranchId, tenantId, stableBusinessProfile]);

  useEffect(() => {
    if (activeBranch.id !== activeBranchId) {
      setActiveBranchId(activeBranch.id);
    }
    setActiveBranchIdLS(tenantId, activeBranch.id);
  }, [activeBranch.id, activeBranchId, tenantId]);

  const staffList = useMemo(
    () => allStaff.filter((s) => s.tenant_id === tenantId),
    [allStaff, tenantId]
  );

  const activeStaff = useMemo(() => {
    return (
      staffList.find((s) => s.id === activeStaffId && s.isActive) ||
      staffList.find((s) => s.role === 'Owner') ||
      staffList[0] ||
      buildDefaultStaffList(tenantId, activeBranch.id, ownerDisplayName)[0]
    );
  }, [staffList, activeStaffId, tenantId, activeBranch.id, ownerDisplayName]);

  useEffect(() => {
    setActiveStaffIdLS(tenantId, activeStaff.id);
  }, [tenantId, activeStaff.id]);

  // Keep cart & shift persisted in lightweight localStorage per branch
  useEffect(() => {
    setActiveCartLS(cart, activeBranch.id);
  }, [cart, activeBranch.id]);

  useEffect(() => {
    setActiveShiftIdLS(activeShiftId, activeBranch.id);
  }, [activeShiftId, activeBranch.id]);

  // Branch-scoped arrays
  const matchScope = useCallback(
    (item: { tenant_id: string; branch_id: string }) =>
      item.tenant_id === tenantId && item.branch_id === activeBranch.id,
    [tenantId, activeBranch.id]
  );

  const products = useMemo(() => allProducts.filter(matchScope), [allProducts, matchScope]);
  const bundles = useMemo(() => allBundles.filter(matchScope), [allBundles, matchScope]);
  const promos = useMemo(() => allPromos.filter(matchScope), [allPromos, matchScope]);
  const customers = useMemo(() => allCustomers.filter(matchScope), [allCustomers, matchScope]);
  const transactions = useMemo(
    () => allTransactions.filter(matchScope),
    [allTransactions, matchScope]
  );
  const shifts = useMemo(() => allShifts.filter(matchScope), [allShifts, matchScope]);
  const stockMovements = useMemo(
    () => allStockMovements.filter(matchScope),
    [allStockMovements, matchScope]
  );
  const cashMovements = useMemo(
    () => allCashMovements.filter(matchScope),
    [allCashMovements, matchScope]
  );
  const heldBills = useMemo(() => allHeldBills.filter(matchScope), [allHeldBills, matchScope]);

  const settings = useMemo<POSSettings>(() => {
    const found =
      allSettings.find((s) => s.id === `pos_config_${activeBranch.id}`) ||
      allSettings.find((s) => s.tenant_id === tenantId && s.branch_id === activeBranch.id);
    if (found) return found;
    return {
      ...DEFAULT_POS_SETTINGS,
      id: `pos_config_${activeBranch.id}`,
      tenant_id: tenantId,
      branch_id: activeBranch.id,
      storeName: activeBranch.name || DEFAULT_POS_SETTINGS.storeName,
      storeAddress: activeBranch.address || '',
      storePhone: activeBranch.phone || ''
    };
  }, [allSettings, activeBranch, tenantId]);

  const activeShift = useMemo(
    () =>
      shifts.find((s) => s.id === activeShiftId && s.status === 'open') ||
      shifts.find((s) => s.status === 'open') ||
      null,
    [shifts, activeShiftId]
  );

  useEffect(() => {
    if (activeShift && activeShift.id !== activeShiftId) {
      setActiveShiftId(activeShift.id);
    } else if (!activeShift && activeShiftId) {
      setActiveShiftId(null);
    }
  }, [activeShift, activeShiftId]);

  const can = useCallback(
    (perm: POSPermissionKey): boolean => {
      return Boolean(ROLE_PERMISSIONS[activeStaff.role]?.[perm]);
    },
    [activeStaff.role]
  );

  // Sync queue & Outbox queue tracking
  const syncQueue = useMemo(
    () => allSyncQueue.filter((q) => q.tenant_id === tenantId),
    [allSyncQueue, tenantId]
  );

  const outboxItems = useMemo(
    () => allOutboxItems.filter((item) => !item.payload?.tenant_id || item.payload.tenant_id === tenantId),
    [allOutboxItems, tenantId]
  );

  const pendingOutboxCount = useMemo(
    () => outboxItems.filter((item) => item.sync_status === 'pending').length,
    [outboxItems]
  );

  const failedOutboxItems = useMemo(
    () => outboxItems.filter((item) => item.sync_status === 'failed'),
    [outboxItems]
  );

  const failedOutboxCount = failedOutboxItems.length;

  const pendingSyncItems = useMemo(
    () => syncQueue.filter((q) => q.status !== 'synced' && q.entityType !== 'transaction'),
    [syncQueue]
  );

  const unsyncedTransactions = useMemo(
    () => allTransactions.filter((t) => t.tenant_id === tenantId && t.status === 'completed' && !t.syncedToServer),
    [allTransactions, tenantId]
  );

  const pendingSyncCount = pendingOutboxCount + failedOutboxCount + pendingSyncItems.length;

  const syncStatus: POSSyncIndicatorState = useMemo(() => {
    if (isSyncing) return 'syncing';
    if (!isOnline) return 'offline';
    if (pendingSyncCount > 0) return 'pending';
    return 'online';
  }, [isSyncing, isOnline, pendingSyncCount]);

  const enqueueSync = useCallback(
    async (
      entityType: POSSyncEntityType,
      entityId: string,
      action: POSSyncAction,
      summary: string,
      payload?: unknown,
      overrideBranchId?: string
    ) => {
      const qItem: POSSyncQueueItem = {
        id: `sq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        tenant_id: tenantId,
        branch_id: overrideBranchId || activeBranch.id,
        entityType,
        entityId,
        action,
        summary,
        payload,
        status: 'pending',
        retries: 0,
        createdAt: new Date().toISOString()
      };
      await putToStore('sync_queue', qItem);
      setAllSyncQueue((prev) => [qItem, ...prev]);
    },
    [tenantId, activeBranch.id]
  );

  // Switch Branch cleanly
  const switchBranch = useCallback(
    (branchId: string) => {
      if (branchId === activeBranch.id) return;
      setActiveBranchId(branchId);
      setActiveBranchIdLS(tenantId, branchId);
      setCart(getActiveCartLS(branchId));
      setActiveShiftId(getActiveShiftIdLS(branchId));
      const target = branches.find((b) => b.id === branchId);
      if (target) {
        setSyncMessage(`Cabang aktif diganti ke "${target.name}".`);
      }
    },
    [activeBranch.id, branches, tenantId]
  );

  const createBranch = useCallback(
    async (input: { name: string; code?: string; address?: string; phone?: string }) => {
      if (!can('manageBranches')) {
        throw new Error('Hak akses ditolak: Hanya Owner atau Manager yang dapat menambah cabang.');
      }
      const id = `branch_${Date.now()}`;
      const newBranch: POSBranch = {
        id,
        tenant_id: tenantId,
        code: input.code?.trim() || `CBG-${String(branches.length + 1).padStart(2, '0')}`,
        name: input.name.trim(),
        address: input.address?.trim() || '',
        phone: input.phone?.trim() || '',
        isDefault: false,
        isActive: true,
        updatedAt: new Date().toISOString()
      };
      const newBranchSettings: POSSettings = {
        ...DEFAULT_POS_SETTINGS,
        id: `pos_config_${id}`,
        tenant_id: tenantId,
        branch_id: id,
        storeName: newBranch.name,
        storeAddress: newBranch.address,
        storePhone: newBranch.phone,
        updatedAt: new Date().toISOString()
      };
      await putToStore('branches', newBranch);
      await putToStore('settings', newBranchSettings);
      setAllBranches((prev) => [...prev, newBranch]);
      setAllSettings((prev) => [...prev, newBranchSettings]);
      await enqueueSync('branch', newBranch.id, 'create', `Cabang baru: ${newBranch.name}`, newBranch, id);
      switchBranch(id);
      return newBranch;
    },
    [branches.length, can, enqueueSync, switchBranch, tenantId]
  );

  const updateBranch = useCallback(
    async (branch: POSBranch) => {
      if (!can('manageBranches')) {
        throw new Error('Hak akses ditolak.');
      }
      const next = { ...branch, tenant_id: tenantId, updatedAt: new Date().toISOString() };
      await putToStore('branches', next);
      setAllBranches((prev) => prev.map((b) => (b.id === next.id ? next : b)));
      await enqueueSync('branch', next.id, 'update', `Update cabang: ${next.name}`, next, next.id);
    },
    [can, enqueueSync, tenantId]
  );

  // RBAC Staff Switcher & Management
  const switchStaff = useCallback(
    (staffId: string, pinAttempt?: string): { ok: boolean; error?: string } => {
      const target = staffList.find((s) => s.id === staffId && s.isActive);
      if (!target) return { ok: false, error: 'Akun staf tidak ditemukan atau nonaktif.' };
      if (target.pin && pinAttempt !== undefined && pinAttempt !== target.pin) {
        return { ok: false, error: 'PIN staf salah. Coba lagi.' };
      }
      setActiveStaffId(target.id);
      setActiveStaffIdLS(tenantId, target.id);
      setIsStaffLoggedOut(false);
      setSyncMessage(`Akun aktif: ${target.name} (${target.role})`);
      return { ok: true };
    },
    [staffList, tenantId]
  );

  const logoutStaffSession = useCallback(() => {
    setIsStaffLoggedOut(true);
    setSyncMessage('Sesi staf dikunci. Silakan pilih akun staf untuk masuk.');
  }, []);

  const saveStaffMember = useCallback(
    async (member: POSStaffMember) => {
      if (!can('manageStaff')) {
        throw new Error('Hanya Owner yang dapat mengelola akun staf.');
      }
      const stamped: POSStaffMember = {
        ...member,
        tenant_id: tenantId,
        branch_id: member.branch_id || activeBranch.id,
        updatedAt: new Date().toISOString()
      };
      await putToStore('staff', stamped);
      setAllStaff((prev) => {
        const exists = prev.some((s) => s.id === stamped.id);
        return exists ? prev.map((s) => (s.id === stamped.id ? stamped : s)) : [...prev, stamped];
      });
      await enqueueSync('staff', stamped.id, 'update', `Staf ${stamped.name} (${stamped.role})`, stamped);
    },
    [activeBranch.id, can, enqueueSync, tenantId]
  );

  const deleteStaffMember = useCallback(
    async (staffId: string) => {
      if (!can('manageStaff')) {
        throw new Error('Hanya Owner yang dapat menghapus akun staf.');
      }
      if (staffId === activeStaff.id) {
        throw new Error('Tidak dapat menghapus akun staf yang sedang aktif.');
      }
      await deleteFromStore('staff', staffId);
      setAllStaff((prev) => prev.filter((s) => s.id !== staffId));
      await enqueueSync('staff', staffId, 'delete', `Hapus staf ${staffId}`);
    },
    [activeStaff.id, can, enqueueSync]
  );

  const refreshOutboxAndTxState = useCallback(async () => {
    const [freshOutbox, freshTxs] = await Promise.all([
      getAllOutboxItems(),
      getAllFromStore<POSTransaction>('transactions')
    ]);
    setAllOutboxItems(freshOutbox);
    setAllTransactions(
      freshTxs
        .map((x) => ({
          ...x,
          tenant_id: x.tenant_id || tenantId,
          branch_id: x.branch_id || DEFAULT_BRANCH_ID
        }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    );
  }, [tenantId]);

  const flushOutbox = useCallback(
    async (targetPosTxIds?: string[]): Promise<OutboxFlushResult> => {
      const result = await syncOutboxToFirestore({
        authUid: resolvedAuthUid,
        syncCentralStock: Boolean(settings.syncCentralStock),
        targetPosTxIds
      });

      if (!result.skipped || result.syncedIds.length > 0 || result.failedIds.length > 0) {
        await refreshOutboxAndTxState();
      }
      return result;
    },
    [refreshOutboxAndTxState, resolvedAuthUid, settings.syncCentralStock]
  );

  const retryOutboxItem = useCallback(
    async (posTxId: string) => {
      if (!isOnline) {
        setSyncMessage('Perangkat sedang Offline. Hubungkan internet lalu coba kirim ulang.');
        return;
      }
      if (!resolvedAuthUid) {
        setSyncMessage('Silakan login ke akun MinSora ERP untuk mengirim antrean ke Firestore.');
        return;
      }
      const existing = allOutboxItems.find((i) => i.pos_tx_id === posTxId);
      if (existing && existing.sync_status === 'failed') {
        await putOutboxItems([{ ...existing, sync_status: 'pending', next_retry_at: null }]);
      }
      setIsSyncing(true);
      try {
        const res = await flushOutbox([posTxId]);
        if (res.syncedIds.length > 0) {
          setSyncMessage(`Transaksi ${posTxId.slice(0, 8)} berhasil dikirim ulang ke Firestore.`);
        } else if (res.heldReturnIds.includes(posTxId)) {
          setSyncMessage('Retur ditahan sementara hingga transaksi penjualan asalnya berstatus synced.');
        } else if (res.errorMessage) {
          setSyncMessage(`Gagal kirim ulang: ${res.errorMessage}`);
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [allOutboxItems, flushOutbox, isOnline, resolvedAuthUid]
  );

  const retryAllFailedOutbox = useCallback(async () => {
    if (!isOnline) {
      setSyncMessage('Perangkat sedang Offline.');
      return;
    }
    if (!resolvedAuthUid) {
      setSyncMessage('Login ke MinSora ERP terlebih dahulu untuk menyinkronkan antrean.');
      return;
    }
    const resetRows = failedOutboxItems.map((i) => ({
      ...i,
      sync_status: 'pending' as const,
      next_retry_at: null
    }));
    if (resetRows.length > 0) {
      await putOutboxItems(resetRows);
    }
    setIsSyncing(true);
    try {
      const res = await flushOutbox(resetRows.map((i) => i.pos_tx_id));
      if (res.syncedIds.length > 0) {
        setSyncMessage(`${res.syncedIds.length} antrean gagal berhasil dikirim ke Firestore.`);
      } else if (res.errorMessage) {
        setSyncMessage(`Sebagian gagal disinkronkan: ${res.errorMessage}`);
      } else if (res.heldReturnIds.length > 0) {
        setSyncMessage(`${res.heldReturnIds.length} retur menunggu penjualan asal synced.`);
      }
    } finally {
      setIsSyncing(false);
    }
  }, [failedOutboxItems, flushOutbox, isOnline, resolvedAuthUid]);

  // Auto-flush triggers: 1) window online event, 2) app opened while online
  useEffect(() => {
    if (isLoading || !resolvedAuthUid) return;
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      void flushOutbox();
    }
  }, [isLoading, resolvedAuthUid, flushOutbox]);

  useEffect(() => {
    if (!resolvedAuthUid) return;
    const handleWindowOnline = () => {
      void flushOutbox();
    };
    window.addEventListener('online', handleWindowOnline);
    return () => window.removeEventListener('online', handleWindowOnline);
  }, [resolvedAuthUid, flushOutbox]);

  // Sync Now & Backup
  const syncNow = useCallback(async () => {
    if (!isOnline) {
      setSyncMessage('Perangkat sedang Offline. Perubahan tetap tersimpan aman di antrean lokal.');
      return;
    }

    if (
      pendingOutboxCount === 0 &&
      failedOutboxCount === 0 &&
      pendingSyncItems.length === 0
    ) {
      setSyncMessage('Semua data & transaksi sudah tersinkronisasi dengan Cloud.');
      return;
    }

    if (
      cloudBackend === 'firebase_firestore' &&
      (pendingOutboxCount > 0 || failedOutboxCount > 0) &&
      !resolvedAuthUid
    ) {
      setSyncMessage(
        'Login ke akun MinSora ERP untuk menyinkronkan transaksi POS ke koleksi Penjualan Firestore.'
      );
      if (pendingSyncItems.length === 0) return;
    }

    setIsSyncing(true);
    try {
      const messages: string[] = [];

      // 1. Flush Outbox Queue (max 15 items per batch, idempotent via pos_tx_id)
      if (resolvedAuthUid && (pendingOutboxCount > 0 || failedOutboxCount > 0)) {
        const failedIds = failedOutboxItems.map((i) => i.pos_tx_id);
        if (failedIds.length > 0) {
          await putOutboxItems(
            failedOutboxItems.map((i) => ({
              ...i,
              sync_status: 'pending' as const,
              next_retry_at: null
            }))
          );
        }
        const outboxRes = await flushOutbox();
        if (outboxRes.syncedIds.length > 0) {
          messages.push(`${outboxRes.syncedIds.length} transaksi POS tersinkron ke Penjualan ERP.`);
        }
        if (outboxRes.heldReturnIds.length > 0) {
          messages.push(`${outboxRes.heldReturnIds.length} retur menunggu penjualan asal synced.`);
        }
        if (outboxRes.errorMessage) {
          messages.push(`Outbox error: ${outboxRes.errorMessage}`);
        }
      }

      // 2. Sync non-transaction legacy queue items (do NOT pass unsyncedTransactions to avoid double sales)
      const adapter =
        cloudBackend === 'supabase_ready' && supabasePOSCloudAdapter.isConfigured()
          ? supabasePOSCloudAdapter
          : firestorePOSCloudAdapter;

      if (pendingSyncItems.length > 0) {
        const result = await adapter.pushQueue({
          tenantId,
          queueItems: pendingSyncItems,
          unsyncedTransactions: []
        });

        const nowIso = new Date().toISOString();
        const qSet = new Set(result.syncedQueueIds);
        if (qSet.size > 0) {
          const updatedQueue = allSyncQueue.map((q) =>
            qSet.has(q.id) ? { ...q, status: 'synced' as const, syncedAt: nowIso } : q
          );
          await putManyToStore(
            'sync_queue',
            updatedQueue.filter((q) => qSet.has(q.id))
          );
          setAllSyncQueue(updatedQueue);
        }
        if (messages.length === 0) {
          messages.push(result.message);
        }
      }

      // Mark any leftover legacy transaction queue entries as synced
      const txLegacyPending = syncQueue.filter(
        (q) => q.status !== 'synced' && q.entityType === 'transaction'
      );
      if (txLegacyPending.length > 0 && pendingOutboxCount === 0 && failedOutboxCount === 0) {
        const nowIso = new Date().toISOString();
        const legacyIds = new Set(txLegacyPending.map((q) => q.id));
        const nextQueue = allSyncQueue.map((q) =>
          legacyIds.has(q.id) ? { ...q, status: 'synced' as const, syncedAt: nowIso } : q
        );
        await putManyToStore(
          'sync_queue',
          nextQueue.filter((q) => legacyIds.has(q.id))
        );
        setAllSyncQueue(nextQueue);
      }

      setSyncMessage(
        messages.join(' ') || 'Semua data & transaksi sudah tersinkronisasi dengan Cloud.'
      );
    } catch (err: any) {
      setSyncMessage(err?.message || 'Sinkronisasi gagal. Antrean offline tetap aman di perangkat.');
    } finally {
      setIsSyncing(false);
    }
  }, [
    allSyncQueue,
    cloudBackend,
    failedOutboxCount,
    failedOutboxItems,
    flushOutbox,
    isOnline,
    pendingOutboxCount,
    pendingSyncItems,
    resolvedAuthUid,
    syncQueue,
    tenantId
  ]);

  const syncAndBackupJSON = useCallback(async () => {
    if (isOnline && pendingSyncCount > 0) {
      await syncNow();
    }
    const snapshot = await exportPOSDatabaseJSON();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    downloadBlobSafely(
      blob,
      `Backup_Kasir_Minsora_${activeBranch.code}_${new Date().toISOString().slice(0, 10)}.json`
    );
    setSyncMessage((prev) =>
      prev
        ? `${prev} • Backup JSON berhasil diunduh.`
        : `Backup JSON cabang ${activeBranch.name} berhasil diunduh.`
    );
  }, [activeBranch.code, activeBranch.name, isOnline, pendingSyncCount, syncNow]);

  // Business Account / Plugins & Referral Coins
  const isPluginEnabled = useCallback(
    (pluginId: POSPluginId): boolean => {
      const cfg = accountTierState.plugins?.[pluginId];
      return Boolean(cfg?.unlocked && cfg?.enabled);
    },
    [accountTierState.plugins]
  );

  const persistAccountTier = useCallback(
    async (next: POSAccountTierState, summary: string) => {
      const stamped: POSAccountTierState = {
        ...next,
        tenant_id: tenantId,
        updatedAt: new Date().toISOString()
      };
      await putToStore('account_tier', stamped);
      setAccountTierState(stamped);
      await enqueueSync('account_tier', stamped.id, 'update', summary, stamped);
    },
    [enqueueSync, tenantId]
  );

  const togglePlugin = useCallback(
    async (pluginId: POSPluginId): Promise<{ ok: boolean; message: string }> => {
      if (!can('managePlugins')) {
        return { ok: false, message: 'Hanya Owner yang dapat mengatur modul plugin bisnis.' };
      }
      const current = accountTierState.plugins[pluginId];
      if (!current?.unlocked) {
        return { ok: false, message: 'Plugin masih terkunci. Buka terlebih dahulu menggunakan Coin.' };
      }
      const def = POS_PLUGIN_CATALOG.find((p) => p.id === pluginId);
      const nextEnabled = !current.enabled;
      const next: POSAccountTierState = {
        ...accountTierState,
        plugins: {
          ...accountTierState.plugins,
          [pluginId]: { ...current, enabled: nextEnabled }
        }
      };
      await persistAccountTier(
        next,
        `${nextEnabled ? 'Aktifkan' : 'Nonaktifkan'} plugin ${def?.name || pluginId}`
      );
      return {
        ok: true,
        message: `${def?.name || pluginId} ${nextEnabled ? 'diaktifkan' : 'dinonaktifkan'}.`
      };
    },
    [accountTierState, can, persistAccountTier]
  );

  const unlockPluginWithCoins = useCallback(
    async (pluginId: POSPluginId): Promise<{ ok: boolean; message: string }> => {
      if (!can('managePlugins')) {
        return { ok: false, message: 'Hanya Owner yang dapat membuka plugin premium.' };
      }
      const def = POS_PLUGIN_CATALOG.find((p) => p.id === pluginId);
      if (!def) return { ok: false, message: 'Plugin tidak ditemukan.' };
      const current = accountTierState.plugins[pluginId];
      if (current?.unlocked) {
        return { ok: true, message: `${def.name} sudah terbuka.` };
      }
      if (accountTierState.coinBalance < def.coinCost) {
        return {
          ok: false,
          message: `Saldo Coin tidak cukup (${accountTierState.coinBalance}/${def.coinCost} Coin). Undang teman lewat Referral untuk dapat bonus Coin!`
        };
      }
      const nextBalance = accountTierState.coinBalance - def.coinCost;
      const next: POSAccountTierState = {
        ...accountTierState,
        planTier: 'Business Pro',
        coinBalance: nextBalance,
        plugins: {
          ...accountTierState.plugins,
          [pluginId]: { unlocked: true, enabled: true }
        },
        ledger: [
          {
            id: `coin-spend-${Date.now()}`,
            title: `Unlock Plugin: ${def.name}`,
            delta: -def.coinCost,
            type: 'spend',
            createdAt: new Date().toISOString()
          },
          ...accountTierState.ledger
        ]
      };
      await persistAccountTier(next, `Unlock plugin ${def.name} (-${def.coinCost} Coin)`);
      return { ok: true, message: `Berhasil membuka & mengaktifkan ${def.name}!` };
    },
    [accountTierState, can, persistAccountTier]
  );

  const simulateReferralReward = useCallback(
    async (friendName?: string) => {
      const reward = 250;
      const label = friendName?.trim()
        ? `Bonus Referral UMKM: ${friendName.trim()}`
        : `Simulasi Referral #${accountTierState.referredCount + 1}`;
      const next: POSAccountTierState = {
        ...accountTierState,
        coinBalance: accountTierState.coinBalance + reward,
        referredCount: accountTierState.referredCount + 1,
        ledger: [
          {
            id: `coin-ref-${Date.now()}`,
            title: label,
            delta: reward,
            type: 'earn',
            createdAt: new Date().toISOString()
          },
          ...accountTierState.ledger
        ]
      };
      await persistAccountTier(next, `${label} (+${reward} Coin)`);
    },
    [accountTierState, persistAccountTier]
  );

  const claimBonusCoins = useCallback(
    async (amount: number, title: string) => {
      const next: POSAccountTierState = {
        ...accountTierState,
        coinBalance: accountTierState.coinBalance + amount,
        ledger: [
          {
            id: `coin-bonus-${Date.now()}`,
            title,
            delta: amount,
            type: 'earn',
            createdAt: new Date().toISOString()
          },
          ...accountTierState.ledger
        ]
      };
      await persistAccountTier(next, `${title} (+${amount} Coin)`);
    },
    [accountTierState, persistAccountTier]
  );

  const updateOlshopinSubdomain = useCallback(
    async (subdomain: string) => {
      if (!can('managePlugins')) return;
      const clean = subdomain
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '');
      if (!clean) return;
      await persistAccountTier(
        { ...accountTierState, olshopinSubdomain: clean },
        `Set subdomain Olshopin: ${clean}.olshopin.id`
      );
    },
    [accountTierState, can, persistAccountTier]
  );

  // Shifts
  const openShift = useCallback(
    async (cashierName: string, openingCash: number) => {
      if (!can('manageShift')) {
        throw new Error('Akun staf Anda tidak memiliki izin buka shift.');
      }
      const newShift: POSShift = {
        id: `pos-shift-${Date.now()}`,
        tenant_id: tenantId,
        branch_id: activeBranch.id,
        staffId: activeStaff.id,
        cashierName: cashierName.trim() || activeStaff.name,
        openedAt: new Date().toISOString(),
        openingCash,
        cashSalesTotal: 0,
        nonCashSalesTotal: 0,
        cashRefundTotal: 0,
        status: 'open'
      };
      await putToStore('shifts', newShift);
      setAllShifts((prev) => [newShift, ...prev]);
      setActiveShiftId(newShift.id);
      await enqueueSync('shift', newShift.id, 'create', `Buka shift: ${newShift.cashierName}`, newShift);
    },
    [activeBranch.id, activeStaff.id, activeStaff.name, can, enqueueSync, tenantId]
  );

  const closeShift = useCallback(
    async (actualCash: number, notes: string) => {
      if (!activeShift) return;
      if (!can('manageShift')) {
        throw new Error('Akun staf Anda tidak memiliki izin tutup shift.');
      }
      const expectedCash =
        activeShift.openingCash + activeShift.cashSalesTotal - activeShift.cashRefundTotal;
      const closedShift: POSShift = {
        ...activeShift,
        closedAt: new Date().toISOString(),
        closingActualCash: actualCash,
        expectedCash,
        difference: actualCash - expectedCash,
        notes,
        status: 'closed'
      };
      await putToStore('shifts', closedShift);
      setAllShifts((prev) => prev.map((s) => (s.id === closedShift.id ? closedShift : s)));
      setActiveShiftId(null);
      await enqueueSync('shift', closedShift.id, 'update', `Tutup shift: ${closedShift.cashierName}`, closedShift);

      // Trigger auto-flush after Close Shift (non-blocking if offline)
      if (resolvedAuthUid && (typeof navigator === 'undefined' || navigator.onLine)) {
        void flushOutbox();
      }
    },
    [activeShift, can, enqueueSync, flushOutbox, resolvedAuthUid]
  );

  // Complete Sale (100% Offline-First, Atomic IndexedDB -> Background Firestore Outbox)
  const completeSale = useCallback(
    async (params: CompleteSaleParams): Promise<POSTransaction> => {
      if (!can('transact')) {
        throw new Error(`Peran ${activeStaff.role} tidak diizinkan melakukan transaksi kasir.`);
      }
      const nowIso = new Date().toISOString();
      const posTxId = generatePosUUID();
      const invoiceNo = `POS-${activeBranch.code}-${nowIso.slice(0, 10).replace(/-/g, '')}-${String(
        transactions.length + 1
      ).padStart(3, '0')}`;

      const outboxLines = buildOutboxLinesFromCart(
        params.items,
        allProducts,
        tenantId,
        activeBranch.id,
        false
      );
      const frozenTotalHpp =
        outboxLines.length > 0
          ? outboxLines.reduce((sum, li) => sum + Math.abs(li.qty) * li.unit_hpp, 0)
          : params.totalHpp;

      const newTx: POSTransaction = {
        id: posTxId,
        pos_tx_id: posTxId,
        tenant_id: tenantId,
        branch_id: activeBranch.id,
        invoiceNo,
        createdAt: nowIso,
        shiftId: activeShift?.id,
        staffId: activeStaff.id,
        cashierName: activeStaff.name || activeShift?.cashierName || 'Kasir',
        customerId: params.customer?.id,
        customerName: params.customer?.name || 'Pelanggan Umum',
        customerPhone: params.customer?.phone,
        customerTier: params.customer?.tier,
        items: params.items,
        subtotal: params.subtotal,
        tierDiscount: params.tierDiscount,
        promoDiscount: params.promoDiscount,
        promoName: params.promoName,
        pointsRedeemed: params.pointsRedeemed,
        pointsDiscount: params.pointsDiscount,
        pointsEarned: params.pointsEarned,
        total: params.total,
        totalHpp: frozenTotalHpp,
        grossProfit: params.total - frozenTotalHpp,
        paymentMethod: params.paymentMethod,
        splitPayments: params.splitPayments,
        billLabel: params.billLabel,
        cashPaid: params.cashPaid,
        changeAmount: params.changeAmount,
        status: 'completed',
        syncedToServer: false
      };

      const outboxItem: POSSyncOutboxItem = {
        pos_tx_id: posTxId,
        event_type: 'SALE',
        origin_pos_tx_id: null,
        payload: {
          pos_tx_id: posTxId,
          origin_pos_tx_id: null,
          event_type: 'SALE',
          source: 'KASIR_MINSORA',
          tenant_id: tenantId,
          outlet_id: activeBranch.id,
          shift_id: activeShift?.id ?? null,
          no_struk: invoiceNo,
          tanggal_transaksi: nowIso,
          customer_id: params.customer?.id ?? null,
          customer_name: params.customer?.name || 'Pelanggan Umum',
          gross_total: params.subtotal,
          discount_total: params.tierDiscount + params.promoDiscount,
          points_redeemed_rp: params.pointsDiscount,
          tax_total: 0,
          net_total: params.total,
          total_hpp: frozenTotalHpp,
          metode_bayar: mapPaymentMethodToOutbox(params.paymentMethod),
          items: outboxLines
        },
        sync_status: 'pending',
        retry_count: 0,
        last_error: null,
        created_at: nowIso,
        synced_at: null,
        next_retry_at: null
      };

      const stockDeductions = new Map<string, number>();
      for (const item of params.items) {
        const mult = Math.max(1, item.unitConversion || 1);
        if (item.kind === 'product') {
          stockDeductions.set(
            item.refId,
            (stockDeductions.get(item.refId) || 0) + item.qty * mult
          );
        } else if (item.kind === 'bundle' && item.bundleComponents) {
          for (const comp of item.bundleComponents) {
            stockDeductions.set(
              comp.productId,
              (stockDeductions.get(comp.productId) || 0) + comp.qty * item.qty
            );
          }
        }
      }

      const changedProducts: POSProduct[] = [];
      const newMovements: POSStockMovement[] = [];

      const nextAllProducts = allProducts.map((p) => {
        if (p.tenant_id !== tenantId || p.branch_id !== activeBranch.id) return p;
        const deduct = stockDeductions.get(p.id);
        if (!deduct) return p;
        const nextStock = Math.max(0, p.stock - deduct);
        const updated = { ...p, stock: nextStock, updatedAt: nowIso };
        changedProducts.push(updated);
        newMovements.push({
          id: `stk-${Date.now()}-${p.id.slice(-4)}`,
          tenant_id: tenantId,
          branch_id: activeBranch.id,
          productId: p.id,
          productName: p.name,
          delta: -deduct,
          previousStock: p.stock,
          nextStock,
          reason: `Penjualan ${invoiceNo}`,
          staffName: activeStaff.name,
          createdAt: nowIso
        });
        return updated;
      });

      const updatedCustomer: POSCustomer | undefined = params.customer
        ? {
            ...params.customer,
            points: Math.max(
              0,
              params.customer.points - params.pointsRedeemed + params.pointsEarned
            ),
            totalSpent: params.customer.totalSpent + params.total,
            visits: params.customer.visits + 1,
            updatedAt: nowIso
          }
        : undefined;

      const updatedShift: POSShift | undefined = activeShift
        ? {
            ...activeShift,
            cashSalesTotal:
              activeShift.cashSalesTotal + (params.paymentMethod === 'Tunai' ? params.total : 0),
            nonCashSalesTotal:
              activeShift.nonCashSalesTotal + (params.paymentMethod !== 'Tunai' ? params.total : 0)
          }
        : undefined;

      const cashEntry: POSCashMovement = {
        id: `cash-${newTx.id}`,
        tenant_id: tenantId,
        branch_id: activeBranch.id,
        type: 'in',
        category: 'Penjualan POS',
        amount: params.total,
        notes: `${invoiceNo} (${params.paymentMethod})`,
        staffName: activeStaff.name,
        createdAt: nowIso
      };

      // SINGLE ATOMIC INDEXEDDB TRANSACTION (transactions + sync_outbox + stock + shift + customer + cash)
      await commitSaleAtomic({
        transaction: newTx,
        outboxItem,
        changedProducts,
        stockMovements: newMovements,
        updatedCustomer,
        updatedShift,
        cashMovement: cashEntry
      });

      setAllTransactions((prev) => [newTx, ...prev]);
      setAllOutboxItems((prev) => [...prev, outboxItem]);
      setAllProducts(nextAllProducts);
      if (newMovements.length > 0) {
        setAllStockMovements((prev) => [...newMovements, ...prev]);
      }
      if (updatedCustomer) {
        setAllCustomers((prev) =>
          prev.map((c) => (c.id === updatedCustomer.id ? updatedCustomer : c))
        );
      }
      if (updatedShift) {
        setAllShifts((prev) => prev.map((s) => (s.id === updatedShift.id ? updatedShift : s)));
      }
      setAllCashMovements((prev) => [cashEntry, ...prev]);

      setCart([]);

      // Non-blocking background flush to Firestore (checkout never waits for Firestore!)
      if (resolvedAuthUid && (typeof navigator === 'undefined' || navigator.onLine)) {
        void flushOutbox();
      }

      return newTx;
    },
    [
      activeBranch.code,
      activeBranch.id,
      activeShift,
      activeStaff.id,
      activeStaff.name,
      activeStaff.role,
      allProducts,
      can,
      flushOutbox,
      resolvedAuthUid,
      tenantId,
      transactions.length
    ]
  );

  const returnTransaction = useCallback(
    async (txId: string, reason: string) => {
      if (!can('returnTransaction')) {
        throw new Error('Hak akses ditolak: Kasir tidak dapat melakukan retur transaksi.');
      }
      const target = allTransactions.find((t) => t.id === txId);
      if (!target || target.status === 'returned') return;
      const nowIso = new Date().toISOString();
      const returnPosTxId = generatePosUUID();
      const originPosTxId = target.pos_tx_id || target.id;

      const updatedTx: POSTransaction = {
        ...target,
        status: 'returned',
        returnedAt: nowIso,
        returnReason: reason,
        return_pos_tx_id: returnPosTxId
      };

      const returnLines = buildOutboxLinesFromCart(
        target.items,
        allProducts,
        tenantId,
        target.branch_id,
        true
      );
      const frozenNegHpp = -Math.abs(
        target.totalHpp > 0
          ? target.totalHpp
          : returnLines.reduce((sum, li) => sum + Math.abs(li.qty) * li.unit_hpp, 0)
      );

      const returnOutboxItem: POSSyncOutboxItem = {
        pos_tx_id: returnPosTxId,
        event_type: 'RETURN',
        origin_pos_tx_id: originPosTxId,
        payload: {
          pos_tx_id: returnPosTxId,
          origin_pos_tx_id: originPosTxId,
          event_type: 'RETURN',
          source: 'KASIR_MINSORA',
          tenant_id: tenantId,
          outlet_id: target.branch_id,
          shift_id: activeShift?.id ?? target.shiftId ?? null,
          no_struk: `${target.invoiceNo}-RET`,
          tanggal_transaksi: nowIso,
          customer_id: target.customerId ?? null,
          customer_name: target.customerName || 'Pelanggan Umum',
          gross_total: -Math.abs(target.subtotal),
          discount_total: -Math.abs((target.tierDiscount || 0) + (target.promoDiscount || 0)),
          points_redeemed_rp: -Math.abs(target.pointsDiscount || 0),
          tax_total: 0,
          net_total: -Math.abs(target.total),
          total_hpp: frozenNegHpp,
          metode_bayar: mapPaymentMethodToOutbox(target.paymentMethod),
          items: returnLines
        },
        sync_status: 'pending',
        retry_count: 0,
        last_error: null,
        created_at: nowIso,
        synced_at: null,
        next_retry_at: null
      };

      const stockRestores = new Map<string, number>();
      for (const item of target.items) {
        const mult = Math.max(1, item.unitConversion || 1);
        if (item.kind === 'product') {
          stockRestores.set(item.refId, (stockRestores.get(item.refId) || 0) + item.qty * mult);
        } else if (item.kind === 'bundle' && item.bundleComponents) {
          for (const comp of item.bundleComponents) {
            stockRestores.set(
              comp.productId,
              (stockRestores.get(comp.productId) || 0) + comp.qty * item.qty
            );
          }
        }
      }

      const changedProducts: POSProduct[] = [];
      const restoreMoves: POSStockMovement[] = [];
      const nextProducts = allProducts.map((p) => {
        if (p.tenant_id !== tenantId || p.branch_id !== target.branch_id) return p;
        const add = stockRestores.get(p.id);
        if (!add) return p;
        const nextStock = p.stock + add;
        const updated = { ...p, stock: nextStock, updatedAt: nowIso };
        changedProducts.push(updated);
        restoreMoves.push({
          id: `stk-ret-${Date.now()}-${p.id.slice(-4)}`,
          tenant_id: tenantId,
          branch_id: target.branch_id,
          productId: p.id,
          productName: p.name,
          delta: add,
          previousStock: p.stock,
          nextStock,
          reason: `Retur ${target.invoiceNo}`,
          staffName: activeStaff.name,
          createdAt: nowIso
        });
        return updated;
      });

      const targetCustomer = target.customerId
        ? allCustomers.find((c) => c.id === target.customerId)
        : undefined;
      const updatedCustomer: POSCustomer | undefined = targetCustomer
        ? {
            ...targetCustomer,
            points: Math.max(
              0,
              targetCustomer.points - target.pointsEarned + target.pointsRedeemed
            ),
            totalSpent: Math.max(0, targetCustomer.totalSpent - target.total),
            updatedAt: nowIso
          }
        : undefined;

      const updatedShift: POSShift | undefined =
        activeShift && target.paymentMethod === 'Tunai'
          ? {
              ...activeShift,
              cashRefundTotal: activeShift.cashRefundTotal + target.total
            }
          : undefined;

      // SINGLE ATOMIC INDEXEDDB TRANSACTION (transactions + sync_outbox + stock + customer + shift)
      await commitReturnAtomic({
        transaction: updatedTx,
        outboxItem: returnOutboxItem,
        changedProducts,
        stockMovements: restoreMoves,
        updatedCustomer,
        updatedShift
      });

      setAllTransactions((prev) => prev.map((t) => (t.id === updatedTx.id ? updatedTx : t)));
      setAllOutboxItems((prev) => [...prev, returnOutboxItem]);
      setAllProducts(nextProducts);
      if (restoreMoves.length > 0) {
        setAllStockMovements((prev) => [...restoreMoves, ...prev]);
      }
      if (updatedCustomer) {
        setAllCustomers((prev) =>
          prev.map((c) => (c.id === updatedCustomer.id ? updatedCustomer : c))
        );
      }
      if (updatedShift) {
        setAllShifts((prev) => prev.map((s) => (s.id === updatedShift.id ? updatedShift : s)));
      }

      if (resolvedAuthUid && (typeof navigator === 'undefined' || navigator.onLine)) {
        void flushOutbox();
      }
    },
    [
      activeShift,
      activeStaff.name,
      allCustomers,
      allProducts,
      allTransactions,
      can,
      flushOutbox,
      resolvedAuthUid,
      tenantId
    ]
  );

  const deleteTransaction = useCallback(
    async (txId: string) => {
      if (!can('deleteTransaction')) {
        throw new Error('Hak akses ditolak: Hanya Owner/Manager yang dapat menghapus transaksi.');
      }
      const target = allTransactions.find((t) => t.id === txId);
      if (!target) return;
      await deleteFromStore('transactions', txId);
      setAllTransactions((prev) => prev.filter((t) => t.id !== txId));
      if (isAuthenticated && onDeleteSyncedPOSTransactions) {
        await onDeleteSyncedPOSTransactions([target]).catch(() => {});
      }
      await enqueueSync('transaction', txId, 'delete', `Hapus transaksi ${target.invoiceNo}`);
    },
    [allTransactions, can, enqueueSync, isAuthenticated, onDeleteSyncedPOSTransactions]
  );

  // Products & Manual Stock Adjustments (RBAC Guarded)
  const saveProduct = useCallback(
    async (p: POSProduct) => {
      if (!can('editProduct')) {
        throw new Error('Hak akses ditolak: Peran Anda tidak boleh mengubah master produk.');
      }
      const existing = allProducts.find((x) => x.id === p.id);
      // Enforce Kasir/non-editStockManual cannot bypass stock
      const resolvedStock = !can('editStockManual') && existing ? existing.stock : p.stock;
      const resolvedHpp = !can('viewHPP') && existing ? existing.hpp : p.hpp;

      const stamped: POSProduct = {
        ...p,
        tenant_id: tenantId,
        branch_id: p.branch_id || activeBranch.id,
        stock: resolvedStock,
        hpp: resolvedHpp,
        updatedAt: new Date().toISOString()
      };

      await putToStore('products', stamped);
      setAllProducts((prev) => {
        const has = prev.some((x) => x.id === stamped.id);
        return has ? prev.map((x) => (x.id === stamped.id ? stamped : x)) : [stamped, ...prev];
      });

      if (existing && existing.stock !== stamped.stock) {
        const move: POSStockMovement = {
          id: `stk-adj-${Date.now()}`,
          tenant_id: tenantId,
          branch_id: activeBranch.id,
          productId: stamped.id,
          productName: stamped.name,
          delta: stamped.stock - existing.stock,
          previousStock: existing.stock,
          nextStock: stamped.stock,
          reason: 'Edit Produk Manual',
          staffName: activeStaff.name,
          createdAt: new Date().toISOString()
        };
        await putToStore('stock_movements', move);
        setAllStockMovements((prev) => [move, ...prev]);
      }

      await enqueueSync(
        'product',
        stamped.id,
        existing ? 'update' : 'create',
        `${existing ? 'Update' : 'Tambah'} produk ${stamped.name}`,
        stamped
      );
    },
    [activeBranch.id, activeStaff.name, allProducts, can, enqueueSync, tenantId]
  );

  const saveManyProducts = useCallback(
    async (items: POSProduct[]) => {
      if (!can('editProduct')) {
        throw new Error('Hak akses ditolak.');
      }
      const stamped = items.map((p) => ({
        ...p,
        tenant_id: tenantId,
        branch_id: p.branch_id || activeBranch.id,
        updatedAt: p.updatedAt || new Date().toISOString()
      }));
      await putManyToStore('products', stamped);
      setAllProducts((prev) => [...stamped, ...prev]);
      await enqueueSync('product', `batch-${Date.now()}`, 'create', `Impor ${stamped.length} produk`);
    },
    [activeBranch.id, can, enqueueSync, tenantId]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      if (!can('editProduct')) {
        throw new Error('Hak akses ditolak.');
      }
      await deleteFromStore('products', id);
      setAllProducts((prev) => prev.filter((x) => x.id !== id));
      await enqueueSync('product', id, 'delete', `Hapus produk ${id}`);
    },
    [can, enqueueSync]
  );

  const adjustProductStock = useCallback(
    async (productId: string, delta: number, reason: string) => {
      if (!can('editStockManual')) {
        throw new Error('Hak akses ditolak: Kasir tidak dapat mengubah stok secara manual.');
      }
      const prod = allProducts.find((p) => p.id === productId);
      if (!prod) return;
      const nowIso = new Date().toISOString();
      const nextStock = Math.max(0, prod.stock + delta);
      const updated: POSProduct = { ...prod, stock: nextStock, updatedAt: nowIso };
      const move: POSStockMovement = {
        id: `stk-opname-${Date.now()}`,
        tenant_id: tenantId,
        branch_id: prod.branch_id,
        productId: prod.id,
        productName: prod.name,
        delta,
        previousStock: prod.stock,
        nextStock,
        reason: reason.trim() || 'Penyesuaian Stok Manual',
        staffName: activeStaff.name,
        createdAt: nowIso
      };
      await putToStore('products', updated);
      await putToStore('stock_movements', move);
      setAllProducts((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setAllStockMovements((prev) => [move, ...prev]);
      await enqueueSync('stock_movement', move.id, 'create', `Stok ${prod.name}: ${delta >= 0 ? '+' : ''}${delta}`, move);
    },
    [activeStaff.name, allProducts, can, enqueueSync, tenantId]
  );

  // Bundles & Promos
  const saveBundle = useCallback(
    async (b: POSBundle) => {
      if (!can('editProduct')) throw new Error('Hak akses ditolak.');
      const stamped: POSBundle = {
        ...b,
        tenant_id: tenantId,
        branch_id: b.branch_id || activeBranch.id,
        updatedAt: new Date().toISOString()
      };
      await putToStore('bundles', stamped);
      setAllBundles((prev) => {
        const exists = prev.some((x) => x.id === stamped.id);
        return exists ? prev.map((x) => (x.id === stamped.id ? stamped : x)) : [stamped, ...prev];
      });
      await enqueueSync('bundle', stamped.id, 'update', `Paket ${stamped.name}`, stamped);
    },
    [activeBranch.id, can, enqueueSync, tenantId]
  );

  const deleteBundle = useCallback(
    async (id: string) => {
      if (!can('editProduct')) throw new Error('Hak akses ditolak.');
      await deleteFromStore('bundles', id);
      setAllBundles((prev) => prev.filter((x) => x.id !== id));
      await enqueueSync('bundle', id, 'delete', `Hapus bundling ${id}`);
    },
    [can, enqueueSync]
  );

  const savePromo = useCallback(
    async (pr: POSPromo) => {
      if (!can('editProduct')) throw new Error('Hak akses ditolak.');
      const stamped: POSPromo = {
        ...pr,
        tenant_id: tenantId,
        branch_id: pr.branch_id || activeBranch.id,
        updatedAt: new Date().toISOString()
      };
      await putToStore('promos', stamped);
      setAllPromos((prev) => {
        const exists = prev.some((x) => x.id === stamped.id);
        return exists ? prev.map((x) => (x.id === stamped.id ? stamped : x)) : [stamped, ...prev];
      });
      await enqueueSync('promo', stamped.id, 'update', `Promo ${stamped.name}`, stamped);
    },
    [activeBranch.id, can, enqueueSync, tenantId]
  );

  const deletePromo = useCallback(
    async (id: string) => {
      if (!can('editProduct')) throw new Error('Hak akses ditolak.');
      await deleteFromStore('promos', id);
      setAllPromos((prev) => prev.filter((x) => x.id !== id));
      await enqueueSync('promo', id, 'delete', `Hapus promo ${id}`);
    },
    [can, enqueueSync]
  );

  // Customers
  const saveCustomer = useCallback(
    async (c: POSCustomer) => {
      if (!can('manageCustomers')) throw new Error('Hak akses ditolak.');
      const stamped: POSCustomer = {
        ...c,
        tenant_id: tenantId,
        branch_id: c.branch_id || activeBranch.id,
        updatedAt: new Date().toISOString()
      };
      await putToStore('customers', stamped);
      setAllCustomers((prev) => {
        const exists = prev.some((x) => x.id === stamped.id);
        return exists ? prev.map((x) => (x.id === stamped.id ? stamped : x)) : [stamped, ...prev];
      });
      await enqueueSync('customer', stamped.id, 'update', `Member ${stamped.name}`, stamped);
    },
    [activeBranch.id, can, enqueueSync, tenantId]
  );

  const deleteCustomer = useCallback(
    async (id: string) => {
      if (!can('manageCustomers')) throw new Error('Hak akses ditolak.');
      await deleteFromStore('customers', id);
      setAllCustomers((prev) => prev.filter((x) => x.id !== id));
      await enqueueSync('customer', id, 'delete', `Hapus pelanggan ${id}`);
    },
    [can, enqueueSync]
  );

  // Cash Movements
  const addCashMovement = useCallback(
    async (input: { type: 'in' | 'out'; category: string; amount: number; notes: string }) => {
      if (!can('manageCash')) {
        throw new Error('Hak akses ditolak: Hanya Owner/Manager yang dapat mencatat mutasi kas cabang.');
      }
      const move: POSCashMovement = {
        id: `cash-manual-${Date.now()}`,
        tenant_id: tenantId,
        branch_id: activeBranch.id,
        type: input.type,
        category: input.category.trim() || (input.type === 'in' ? 'Kas Masuk' : 'Biaya Operasional'),
        amount: Math.max(0, Number(input.amount) || 0),
        notes: input.notes.trim(),
        staffName: activeStaff.name,
        createdAt: new Date().toISOString()
      };
      await putToStore('cash_movements', move);
      setAllCashMovements((prev) => [move, ...prev]);
      await enqueueSync('cash_movement', move.id, 'create', `Kas ${move.type}: ${move.category}`, move);
    },
    [activeBranch.id, activeStaff.name, can, enqueueSync, tenantId]
  );

  // Split / Join Bill (Held Bills)
  const holdCurrentBill = useCallback(
    async (label: string, customerId?: string) => {
      if (cart.length === 0) return;
      const held: POSHeldBill = {
        id: `bill-${Date.now()}`,
        tenant_id: tenantId,
        branch_id: activeBranch.id,
        label: label.trim() || `Meja / Nota #${heldBills.length + 1}`,
        customerId,
        items: cart,
        createdAt: new Date().toISOString()
      };
      await putToStore('held_bills', held);
      setAllHeldBills((prev) => [held, ...prev]);
      setCart([]);
      setSyncMessage(`Tagihan "${held.label}" disimpan sementara (Split/Hold Bill).`);
    },
    [activeBranch.id, cart, heldBills.length, tenantId]
  );

  const resumeHeldBill = useCallback(
    async (billId: string, mode: 'replace' | 'join') => {
      const target = allHeldBills.find((b) => b.id === billId);
      if (!target) return;
      if (mode === 'replace') {
        setCart(target.items);
      } else {
        setCart((prev) => {
          const merged = [...prev];
          for (const item of target.items) {
            const idx = merged.findIndex((m) => m.key === item.key);
            if (idx >= 0) {
              merged[idx] = { ...merged[idx], qty: merged[idx].qty + item.qty };
            } else {
              merged.push(item);
            }
          }
          return merged;
        });
      }
      await deleteFromStore('held_bills', billId);
      setAllHeldBills((prev) => prev.filter((b) => b.id !== billId));
      setSyncMessage(
        mode === 'join'
          ? `Tagihan "${target.label}" digabungkan ke keranjang aktif (Join Bill).`
          : `Tagihan "${target.label}" dibuka kembali di keranjang.`
      );
    },
    [allHeldBills]
  );

  const deleteHeldBill = useCallback(async (billId: string) => {
    await deleteFromStore('held_bills', billId);
    setAllHeldBills((prev) => prev.filter((b) => b.id !== billId));
  }, []);

  // Settings & Categories
  const saveSettings = useCallback(
    async (next: POSSettings) => {
      if (!can('manageSettings')) {
        throw new Error('Hak akses ditolak: Hanya Owner/Manager yang dapat mengubah pengaturan.');
      }
      const stamped: POSSettings = {
        ...next,
        id: `pos_config_${activeBranch.id}`,
        tenant_id: tenantId,
        branch_id: activeBranch.id,
        updatedAt: new Date().toISOString()
      };
      await putToStore('settings', stamped);
      setAllSettings((prev) => {
        const exists = prev.some((s) => s.id === stamped.id);
        return exists ? prev.map((s) => (s.id === stamped.id ? stamped : s)) : [...prev, stamped];
      });
      await enqueueSync('settings', stamped.id, 'update', `Pengaturan cabang ${activeBranch.name}`, stamped);
    },
    [activeBranch.id, activeBranch.name, can, enqueueSync, tenantId]
  );

  const addCustomCategory = useCallback(
    async (newCategory: string) => {
      const clean = newCategory.trim();
      if (!clean) return;
      const existing = settings.customCategories || [];
      if (existing.some((c) => c.toLowerCase() === clean.toLowerCase())) return;
      const nextSettings: POSSettings = {
        ...settings,
        id: `pos_config_${activeBranch.id}`,
        tenant_id: tenantId,
        branch_id: activeBranch.id,
        customCategories: [...existing, clean],
        updatedAt: new Date().toISOString()
      };
      await putToStore('settings', nextSettings);
      setAllSettings((prev) => {
        const exists = prev.some((s) => s.id === nextSettings.id);
        return exists ? prev.map((s) => (s.id === nextSettings.id ? nextSettings : s)) : [...prev, nextSettings];
      });
    },
    [activeBranch.id, settings, tenantId]
  );

  const exportDatabase = useCallback(() => exportPOSDatabaseJSON(), []);

  const restoreDatabase = useCallback(
    async (snapshot: POSDatabaseSnapshot) => {
      if (!can('manageSettings')) throw new Error('Hak akses ditolak.');
      await restorePOSDatabaseJSON(snapshot, tenantId, activeBranch.id);
      await loadAll();
    },
    [activeBranch.id, can, loadAll, tenantId]
  );

  const clearTodayTransactions = useCallback(async () => {
    if (!can('deleteTransaction')) {
      throw new Error('Hak akses ditolak: Kasir tidak boleh menghapus riwayat transaksi.');
    }
    const { deletedTransactions } = await clearTodayPOSTransactions(tenantId, activeBranch.id);
    if (deletedTransactions.length > 0 && isAuthenticated && onDeleteSyncedPOSTransactions) {
      await onDeleteSyncedPOSTransactions(deletedTransactions).catch(() => {});
    }
    await loadAll();
    return deletedTransactions.length;
  }, [activeBranch.id, can, isAuthenticated, loadAll, onDeleteSyncedPOSTransactions, tenantId]);

  const clearBranchData = useCallback(async () => {
    if (!can('manageSettings') || !can('deleteTransaction')) {
      throw new Error('Hak akses ditolak.');
    }
    await clearAllPOSData(activeBranch.id);
    setCart([]);
    setActiveShiftId(null);
    await loadAll();
  }, [activeBranch.id, can, loadAll]);

  const value: POSContextValue = {
    tenantId,
    isLoading,
    isOnline,
    storageMode: isUsingLocalStorageFallback() ? 'localstorage_fallback' : 'indexeddb',
    cloudBackend,
    setCloudBackend,
    branches,
    activeBranch,
    switchBranch,
    createBranch,
    updateBranch,
    staffList,
    activeStaff,
    isStaffLoggedOut,
    switchStaff,
    logoutStaffSession,
    saveStaffMember,
    deleteStaffMember,
    can,
    products,
    bundles,
    promos,
    customers,
    transactions,
    shifts,
    activeShift,
    stockMovements,
    cashMovements,
    heldBills,
    settings,
    cart,
    setCart,
    syncQueue,
    outboxItems,
    pendingOutboxCount,
    failedOutboxCount,
    failedOutboxItems,
    pendingSyncCount,
    syncStatus,
    isSyncing,
    syncMessage,
    setSyncMessage,
    syncNow,
    flushOutbox,
    retryOutboxItem,
    retryAllFailedOutbox,
    syncAndBackupJSON,
    accountTier: accountTierState,
    isPluginEnabled,
    togglePlugin,
    unlockPluginWithCoins,
    simulateReferralReward,
    claimBonusCoins,
    updateOlshopinSubdomain,
    openShift,
    closeShift,
    completeSale,
    returnTransaction,
    deleteTransaction,
    saveProduct,
    saveManyProducts,
    deleteProduct,
    adjustProductStock,
    saveBundle,
    deleteBundle,
    savePromo,
    deletePromo,
    saveCustomer,
    deleteCustomer,
    addCashMovement,
    holdCurrentBill,
    resumeHeldBill,
    deleteHeldBill,
    saveSettings,
    addCustomCategory,
    exportDatabase,
    restoreDatabase,
    clearTodayTransactions,
    clearBranchData
  };

  return <POSContext.Provider value={value}>{children}</POSContext.Provider>;
};

export function usePOS(): POSContextValue {
  const ctx = useContext(POSContext);
  if (!ctx) {
    throw new Error('usePOS harus dipanggil di dalam POSProvider');
  }
  return ctx;
}
