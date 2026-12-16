import React, { useState, useEffect, useRef, useMemo } from 'react';
import { User } from 'firebase/auth';
import {
  Product,
  Ingredient,
  ProductionBatch,
  Purchase,
  HPPHistoryItem,
  Sale,
  Expense,
  Activity,
  AuditRecord,
  CompanyProfile,
  CashTransaction,
  CashSettings,
  UserProfile,
  TokenConfig
} from './types';
import {
  INITIAL_PRODUCTS,
  INITIAL_INGREDIENTS,
  INITIAL_PRODUCTIONS,
  INITIAL_PURCHASES,
  INITIAL_HPP_HISTORY,
  INITIAL_SALES,
  INITIAL_EXPENSES,
  INITIAL_ACTIVITIES,
  INITIAL_AUDITS,
  INITIAL_COMPANY_PROFILE,
  INITIAL_CASH_TRANSACTIONS,
  INITIAL_CASH_SETTINGS,
  createInitialCompanyProfile
} from './data/initialData';
import { downloadCSV, rupiah } from './utils/formatters';
import { downloadBlobSafely } from './utils/pdfHelper';

import { LoginScreen } from './components/LoginScreen';
import { LockedAccountView } from './components/LockedAccountView';
import { Sidebar, NavPage } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { DashboardView } from './components/DashboardView';
import { ProductsView } from './components/ProductsView';
import { ProductImportView } from './components/ProductImportView';
import { IngredientsView } from './components/IngredientsView';
import { IngredientImportView } from './components/IngredientImportView';
import { ProductionView, ProductionUsedMaterial } from './components/ProductionView';
import { PurchasesView } from './components/PurchasesView';
import { HPPView } from './components/HPPView';
import { SalesView } from './components/SalesView';
import { FinanceView } from './components/FinanceView';
import { TaxReportView } from './components/TaxReportView';
import { AuditView } from './components/AuditView';
import { AlertsView } from './components/AlertsView';
import { SettingsView } from './components/SettingsView';
import { SuperAdminView } from './components/SuperAdminView';
import { KasirMinsoraView } from './components/pos/KasirMinsoraView';
import { POSTransaction } from './types/pos';
import { ThemeProvider } from './context/ThemeContext';
import { ThemeStudioDrawer } from './components/ThemeStudioDrawer';
import {
  onAuthChange,
  logoutFromFirebase,
  subscribeUserProfile,
  saveUserProfile,
  subscribeUserSetting,
  saveUserSetting,
  subscribeCollection,
  saveEntityToCloud,
  deleteEntityFromCloud,
  deleteProductionFromCloud,
  seedCollectionIfEmpty,
  clearCloudCollection,
  clearEntireCollection,
  replaceEntireCollection,
  testConnection,
  isSuperAdminUser,
  DEFAULT_TOKEN_CONFIG,
  ensureUserTrialMetadata,
  lockExpiredUserAccount,
  resolveEffectiveSubscriptionStatus,
  subscribeTokenConfig,
  saveTokenConfig,
  SUPER_ADMIN_EMAIL,
  WELCOME_TOAST_STORAGE_KEY,
  WelcomeToastPayload,
  SyncStatus
} from './firebase';
import { CheckCircle2, Mail, X } from 'lucide-react';

// Clean up any legacy unauthenticated localStorage flags
if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem('minasasora_isLoggedIn');
  } catch {
    // ignore
  }
}

function getStorageKey(uid: string, key: string): string {
  return `minsora_${uid}_${key}`;
}

function getStoredForUser<T>(uid: string, key: string, fallback: T): T {
  try {
    const data = localStorage.getItem(getStorageKey(uid, key));
    if (data) return JSON.parse(data);
  } catch (err) {
    console.warn('Storage parse error for', key, err);
  }
  return fallback;
}

/**
 * Safely saves data to UID-scoped localStorage without throwing QuotaExceededError.
 */
function safeSetStorageForUser(uid: string, key: string, value: any) {
  if (!uid) return;
  const fullKey = getStorageKey(uid, key);
  try {
    localStorage.setItem(fullKey, JSON.stringify(value));
  } catch (e: any) {
    if (e?.name === 'QuotaExceededError' || e?.code === 22 || e?.number === -2147024882) {
      try {
        if (Array.isArray(value)) {
          const lightweight = value.map((item: any) => {
            if (item && item.receipt && item.receipt.dataUrl) {
              return {
                ...item,
                receipt: {
                  ...item.receipt,
                  dataUrl: '',
                  _storedInCloudOnly: true
                }
              };
            }
            return item;
          });
          localStorage.setItem(fullKey, JSON.stringify(lightweight));
          return;
        }
      } catch (innerErr) {
        console.warn(`[LocalStorage] Quota fallback failed for ${key}:`, innerErr);
      }
    }
    console.warn(`[LocalStorage] Cache skipped for '${key}' to prevent quota error.`);
  }
}

function sanitizeFileSlug(name?: string): string {
  return (name || 'Usaha').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Usaha';
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  declare props: { children: React.ReactNode };
  declare state: ErrorBoundaryState;

  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Terjadi kesalahan tidak terduga pada aplikasi.'
    };
  }

  componentDidCatch(error: Error) {
    console.error('[AppErrorBoundary]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f7faf8] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-rose-200 shadow-xl space-y-4 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center font-black text-2xl">
              !
            </div>
            <h1 className="text-xl font-black text-slate-900">Terjadi Gangguan Sistem</h1>
            <p className="text-xs text-slate-600 leading-relaxed break-words">
              {this.state.message}
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2.5 rounded-xl bg-[#087443] hover:bg-[#065e36] text-white font-bold text-xs cursor-pointer"
              >
                Muat Ulang Halaman
              </button>
              <button
                type="button"
                onClick={() => {
                  logoutFromFirebase().finally(() => window.location.reload());
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Keluar Akun
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppContent() {
  // Firebase Authentication State
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const latestUserProfileRef = useRef<UserProfile | null>(null);

  // Navigation
  const [currentPage, setCurrentPage] = useState<NavPage>('dashboard');
  const [offlinePOSMode, setOfflinePOSMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('mode') === 'pos';
  });
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Multi-tenant Domain Entities
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [ingredients, setIngredients] = useState<Ingredient[]>(INITIAL_INGREDIENTS);
  const [productions, setProductions] = useState<ProductionBatch[]>(INITIAL_PRODUCTIONS);
  const [purchases, setPurchases] = useState<Purchase[]>(INITIAL_PURCHASES);
  const [hppHistory, setHppHistory] = useState<HPPHistoryItem[]>(INITIAL_HPP_HISTORY);
  const [sales, setSales] = useState<Sale[]>(INITIAL_SALES);
  const [expenses, setExpenses] = useState<Expense[]>(INITIAL_EXPENSES);
  const [activities, setActivities] = useState<Activity[]>(INITIAL_ACTIVITIES);
  const [audits, setAudits] = useState<AuditRecord[]>(INITIAL_AUDITS);
  const [companyProfile, setCompanyProfile] = useState<CompanyProfile>(INITIAL_COMPANY_PROFILE);
  const [cashTransactions, setCashTransactions] = useState<CashTransaction[]>(INITIAL_CASH_TRANSACTIONS);
  const [cashSettings, setCashSettings] = useState<CashSettings>(INITIAL_CASH_SETTINGS);

  // Firebase Realtime Sync Status & Token Subscription Config
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('connected');
  const [tokenConfig, setTokenConfig] = useState<TokenConfig>(DEFAULT_TOKEN_CONFIG);
  const [welcomeToast, setWelcomeToast] = useState<WelcomeToastPayload | null>(null);
  const backfilledUidsRef = useRef<Set<string>>(new Set());
  const autoLockedKeysRef = useRef<Set<string>>(new Set());

  const resetAllLocalState = () => {
    setUserProfile(null);
    latestUserProfileRef.current = null;
    backfilledUidsRef.current.clear();
    autoLockedKeysRef.current.clear();
    setTokenConfig(DEFAULT_TOKEN_CONFIG);
    setWelcomeToast(null);
    setProducts(INITIAL_PRODUCTS);
    setIngredients(INITIAL_INGREDIENTS);
    setProductions(INITIAL_PRODUCTIONS);
    setPurchases(INITIAL_PURCHASES);
    setHppHistory(INITIAL_HPP_HISTORY);
    setSales(INITIAL_SALES);
    setExpenses(INITIAL_EXPENSES);
    setActivities(INITIAL_ACTIVITIES);
    setAudits(INITIAL_AUDITS);
    setCompanyProfile(INITIAL_COMPANY_PROFILE);
    setCashTransactions(INITIAL_CASH_TRANSACTIONS);
    setCashSettings(INITIAL_CASH_SETTINGS);
    setCurrentPage('dashboard');
    setSearchQuery('');
  };

  // Listen to Firebase Auth session changes
  useEffect(() => {
    let resolved = false;
    const unsubscribe = onAuthChange((user) => {
      resolved = true;
      if (!user) {
        setFirebaseUser(null);
        resetAllLocalState();
        setAuthReady(true);
        return;
      }

      const uid = user.uid;
      setFirebaseUser(user);

      // Hydrate UID-scoped cache immediately before realtime Firestore snapshots arrive
      const cachedProfile = getStoredForUser<UserProfile | null>(uid, 'userProfile', null);
      setUserProfile(cachedProfile);
      latestUserProfileRef.current = cachedProfile;

      setProducts(getStoredForUser(uid, 'products', INITIAL_PRODUCTS));
      setIngredients(getStoredForUser(uid, 'ingredients', INITIAL_INGREDIENTS));
      setProductions(getStoredForUser(uid, 'productions', INITIAL_PRODUCTIONS));
      setPurchases(getStoredForUser(uid, 'purchases', INITIAL_PURCHASES));
      setHppHistory(getStoredForUser(uid, 'hppHistory', INITIAL_HPP_HISTORY));
      setSales(getStoredForUser(uid, 'sales', INITIAL_SALES));
      setExpenses(getStoredForUser(uid, 'expenses', INITIAL_EXPENSES));
      setActivities(getStoredForUser(uid, 'activities', INITIAL_ACTIVITIES));
      setAudits(getStoredForUser(uid, 'audits', INITIAL_AUDITS));
      setCashTransactions(getStoredForUser(uid, 'cashTransactions', INITIAL_CASH_TRANSACTIONS));
      setCashSettings(getStoredForUser(uid, 'cashSettings', INITIAL_CASH_SETTINGS));

      const defaultBusinessName =
        cachedProfile?.businessName || (user.displayName ? `Usaha ${user.displayName}` : 'Usaha Saya');
      const defaultOwnerName = user.displayName || user.email?.split('@')[0] || 'Pemilik Usaha';
      setCompanyProfile(
        getStoredForUser(
          uid,
          'companyProfile',
          createInitialCompanyProfile(defaultBusinessName, defaultOwnerName, user.email || '')
        )
      );

      setAuthReady(true);
    });

    // Offline / sandboxed preview safeguard: do not hang splash screen indefinitely
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    const failsafeTimer = window.setTimeout(() => {
      if (!resolved) {
        setAuthReady(true);
      }
    }, isOffline ? 1200 : 3500);

    return () => {
      window.clearTimeout(failsafeTimer);
      unsubscribe();
    };
  }, []);

  // Listen for new-registration 90-day trial welcome email toast
  useEffect(() => {
    if (!firebaseUser) return;

    const consumeStoredToast = () => {
      try {
        const raw = sessionStorage.getItem(WELCOME_TOAST_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as WelcomeToastPayload;
          sessionStorage.removeItem(WELCOME_TOAST_STORAGE_KEY);
          setWelcomeToast(parsed);
        }
      } catch {
        // ignore parse errors
      }
    };

    consumeStoredToast();

    const handleCustomToast = (e: Event) => {
      const detail = (e as CustomEvent<WelcomeToastPayload>).detail;
      if (detail) {
        try {
          sessionStorage.removeItem(WELCOME_TOAST_STORAGE_KEY);
        } catch {
          // ignore
        }
        setWelcomeToast(detail);
      } else {
        consumeStoredToast();
      }
    };

    window.addEventListener('minsora:welcome-toast', handleCustomToast);
    return () => window.removeEventListener('minsora:welcome-toast', handleCustomToast);
  }, [firebaseUser?.uid]);

  useEffect(() => {
    if (!welcomeToast) return;
    const timer = window.setTimeout(() => setWelcomeToast(null), 9000);
    return () => window.clearTimeout(timer);
  }, [welcomeToast]);

  // Multi-tenant Realtime Synchronization with Firebase Firestore (gated on authenticated firebaseUser)
  useEffect(() => {
    if (!firebaseUser) return;

    const uid = firebaseUser.uid;
    let active = true;

    const checkCloud = () => {
      testConnection().then((ok) => {
        if (active) {
          setSyncStatus(ok ? 'connected' : 'offline');
        }
      });
    };

    checkCloud();

    const handleOnline = () => checkCloud();
    const handleOffline = () => {
      if (active) setSyncStatus('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const onDataReceived = () => {
      if (active) setSyncStatus('connected');
    };

    const onErrorReceived = (err?: Error) => {
      if (!active) return;
      const code = (err as any)?.code || '';
      if (code === 'unavailable' || !navigator.onLine) {
        setSyncStatus('offline');
      } else {
        setSyncStatus('error');
      }
    };

    // 0. User Profile Listener (/users/{uid})
    const unsubUserProfile = subscribeUserProfile(
      uid,
      (profile) => {
        if (!active) return;
        onDataReceived();
        if (profile) {
          latestUserProfileRef.current = profile;
          setUserProfile(profile);

          // Backfill 90-day trial metadata for legacy accounts missing registeredAt/expiredAt
          if (!profile.registeredAt && !profile.expiredAt && !backfilledUidsRef.current.has(uid)) {
            backfilledUidsRef.current.add(uid);
            ensureUserTrialMetadata(profile).catch(() => {});
          } else if (
            !isSuperAdminUser(firebaseUser) &&
            profile.expiredAt &&
            profile.subscriptionStatus !== 'locked' &&
            profile.subscriptionStatus !== 'pending_verification'
          ) {
            const expMs = new Date(profile.expiredAt).getTime();
            const lockKey = `${uid}_${profile.expiredAt}`;
            if (!Number.isNaN(expMs) && Date.now() > expMs && !autoLockedKeysRef.current.has(lockKey)) {
              autoLockedKeysRef.current.add(lockKey);
              lockExpiredUserAccount(uid).catch(() => {});
            }
          }

          setCompanyProfile((prev) => {
            if (!prev.name || prev.name === 'Usaha Saya') {
              return {
                ...prev,
                name: profile.businessName || prev.name,
                halalSupervisor: prev.halalSupervisor || profile.ownerName,
                email: prev.email || profile.email || firebaseUser.email || ''
              };
            }
            return prev;
          });
        }
      },
      onErrorReceived
    );

    // 0b. Global Token Purchase Config Listener (/system_settings/tokenConfig)
    const unsubTokenConfig = subscribeTokenConfig((cfg) => {
      if (!active) return;
      setTokenConfig(cfg);
    });

    // 1. Products Listener (filtered by userId == uid)
    const unsubProducts = subscribeCollection<Product>(
      'products',
      uid,
      (items) => {
        if (!active) return;
        onDataReceived();
        setProducts(items.sort((a, b) => (a.no || 0) - (b.no || 0)));
      },
      onErrorReceived
    );

    // 2. Ingredients Listener
    const unsubIngredients = subscribeCollection<Ingredient>(
      'ingredients',
      uid,
      (items) => {
        if (!active) return;
        onDataReceived();
        setIngredients(items.sort((a, b) => Number(a.id) - Number(b.id)));
      },
      onErrorReceived
    );

    // 3. Productions Listener
    const unsubProductions = subscribeCollection<ProductionBatch>(
      'productions',
      uid,
      (items) => {
        if (!active) return;
        onDataReceived();
        setProductions(
          items.sort((a, b) => {
            if (a.date && b.date && a.date !== b.date) {
              return b.date.localeCompare(a.date);
            }
            return String(b.id || '').localeCompare(String(a.id || ''));
          })
        );
      },
      onErrorReceived
    );

    // 4. Purchases Listener
    const unsubPurchases = subscribeCollection<Purchase>(
      'purchases',
      uid,
      (items) => {
        if (!active) return;
        onDataReceived();
        setPurchases(items.sort((a, b) => Number(b.id) - Number(a.id)));
      },
      onErrorReceived
    );

    // 5. HPP History Listener
    const unsubHPP = subscribeCollection<HPPHistoryItem>(
      'hppHistory',
      uid,
      (items) => {
        if (!active) return;
        onDataReceived();
        setHppHistory(items.sort((a, b) => Number(b.id) - Number(a.id)));
      },
      onErrorReceived
    );

    // 6. Sales Listener
    const unsubSales = subscribeCollection<Sale>(
      'sales',
      uid,
      (items) => {
        if (!active) return;
        onDataReceived();
        setSales(items.sort((a, b) => Number(b.id) - Number(a.id)));
      },
      onErrorReceived
    );

    // 7. Expenses Listener
    const unsubExpenses = subscribeCollection<Expense>(
      'expenses',
      uid,
      (items) => {
        if (!active) return;
        onDataReceived();
        setExpenses(items.sort((a, b) => Number(b.id) - Number(a.id)));
      },
      onErrorReceived
    );

    // 8. Audits Listener
    const unsubAudits = subscribeCollection<AuditRecord>(
      'audits',
      uid,
      (items) => {
        if (!active) return;
        onDataReceived();
        setAudits(items.sort((a, b) => Number(b.id) - Number(a.id)));
      },
      onErrorReceived
    );

    // 9. Company Profile Document Listener (/users/{uid}/settings/companyProfile)
    const unsubProfile = subscribeUserSetting<CompanyProfile>(
      uid,
      'companyProfile',
      (data) => {
        if (!active) return;
        onDataReceived();
        if (data && data.name) {
          setCompanyProfile(data);
        } else if (latestUserProfileRef.current) {
          const prof = latestUserProfileRef.current;
          const fallback = createInitialCompanyProfile(
            prof.businessName || 'Usaha Saya',
            prof.ownerName || firebaseUser.displayName || 'Pemilik Usaha',
            prof.email || firebaseUser.email || ''
          );
          setCompanyProfile(fallback);
          saveUserSetting(uid, 'companyProfile', fallback).catch((e) =>
            console.warn('Company profile init notice:', e)
          );
        }
      },
      onErrorReceived
    );

    // 10. Cash Transactions Listener
    const unsubCash = subscribeCollection<CashTransaction>(
      'cash_transactions',
      uid,
      (items) => {
        if (!active) return;
        onDataReceived();
        setCashTransactions(
          items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        );
      },
      onErrorReceived
    );

    // 11. Cash Settings Listener (/users/{uid}/settings/cashSettings)
    const unsubCashSettings = subscribeUserSetting<CashSettings>(
      uid,
      'cashSettings',
      (data) => {
        if (!active) return;
        onDataReceived();
        if (data && data.initialBalanceDate) {
          setCashSettings(data);
        } else {
          saveUserSetting(uid, 'cashSettings', INITIAL_CASH_SETTINGS).catch((e) =>
            console.warn('Cash settings init notice:', e)
          );
        }
      },
      onErrorReceived
    );

    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubUserProfile();
      unsubTokenConfig();
      unsubProducts();
      unsubIngredients();
      unsubProductions();
      unsubPurchases();
      unsubHPP();
      unsubSales();
      unsubExpenses();
      unsubAudits();
      unsubProfile();
      unsubCash();
      unsubCashSettings();
    };
  }, [firebaseUser?.uid]);

  // Save changes to UID-scoped localStorage as offline cache
  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    safeSetStorageForUser(uid, 'userProfile', userProfile);
    safeSetStorageForUser(uid, 'products', products);
    safeSetStorageForUser(uid, 'ingredients', ingredients);
    safeSetStorageForUser(uid, 'productions', productions);
    safeSetStorageForUser(uid, 'purchases', purchases);
    safeSetStorageForUser(uid, 'hppHistory', hppHistory);
    safeSetStorageForUser(uid, 'sales', sales);
    safeSetStorageForUser(uid, 'expenses', expenses);
    safeSetStorageForUser(uid, 'cashTransactions', cashTransactions);
    safeSetStorageForUser(uid, 'cashSettings', cashSettings);
    safeSetStorageForUser(uid, 'activities', activities);
    safeSetStorageForUser(uid, 'audits', audits);
    safeSetStorageForUser(uid, 'companyProfile', companyProfile);
  }, [
    firebaseUser?.uid,
    userProfile,
    products,
    ingredients,
    productions,
    purchases,
    hppHistory,
    sales,
    expenses,
    cashTransactions,
    cashSettings,
    activities,
    audits,
    companyProfile
  ]);

  const handleLogout = async () => {
    const uid = firebaseUser?.uid;
    try {
      await logoutFromFirebase();
    } catch (e) {
      console.warn('Logout error:', e);
    } finally {
      if (uid && typeof window !== 'undefined') {
        try {
          const prefix = `minsora_${uid}_`;
          Object.keys(localStorage).forEach((k) => {
            if (k.startsWith(prefix)) {
              localStorage.removeItem(k);
            }
          });
        } catch {
          // ignore storage cleanup errors
        }
      }
      resetAllLocalState();
    }
  };

  // Log activity helper
  const logActivity = (action: string, detail: string) => {
    const now = new Date();
    const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    const newAct: Activity = {
      id: Date.now(),
      time: `Hari ini, ${timeStr}`,
      action,
      detail
    };
    setActivities((prev) => [newAct, ...prev]);
  };

  // Resolved tenant identity
  const ownerName =
    userProfile?.ownerName?.trim() ||
    firebaseUser?.displayName?.trim() ||
    firebaseUser?.email?.split('@')[0] ||
    'Pemilik Usaha';

  const businessName =
    (companyProfile.name && companyProfile.name !== 'Usaha Saya'
      ? companyProfile.name.trim()
      : '') ||
    userProfile?.businessName?.trim() ||
    companyProfile.name?.trim() ||
    'Usaha Saya';

  const resolvedCompanyProfile: CompanyProfile = {
    ...companyProfile,
    name: businessName
  };

  const posBusinessProfile = useMemo(
    () => ({
      name: businessName,
      address: companyProfile.address,
      phone: companyProfile.phone
    }),
    [businessName, companyProfile.address, companyProfile.phone]
  );

  // 1. Products Handlers
  const handleAddProduct = (prod: Omit<Product, 'id'>) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const newId = Date.now();
    const newProd: Product = { ...prod, id: newId, userId: uid };
    setProducts((prev) => [newProd, ...prev]);
    saveEntityToCloud('products', newProd, uid).catch((e) => console.warn('Cloud sync error:', e));
    logActivity('Tambah Produk', `Menambahkan produk baru "${prod.name}" (${prod.code})`);
  };

  const handleUpdateProduct = (updated: Product) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const stamped: Product = { ...updated, userId: uid };
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? stamped : p)));
    saveEntityToCloud('products', stamped, uid).catch((e) => console.warn('Cloud sync error:', e));
    logActivity('Update Produk', `Memperbarui data produk "${updated.name}"`);
  };

  const handleDeleteProduct = (id: number) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const found = products.find((p) => p.id === id);
    setProducts((prev) => prev.filter((p) => p.id !== id));
    deleteEntityFromCloud('products', id, uid, found?._docId).catch((e) =>
      console.warn('Cloud sync error:', e)
    );
    if (found) {
      logActivity('Hapus Produk', `Menghapus produk "${found.name}" dari master produk`);
    }
  };

  const handleImportProducts = (imported: Product[], mode: 'replace' | 'append' = 'replace') => {
    const uid = firebaseUser?.uid;
    if (!uid) return;

    const stampedImports = imported.map((item) => ({ ...item, userId: uid }));
    let finalItems = stampedImports;
    if (mode === 'append') {
      const merged = products.map((m) => ({ ...m, userId: uid }));
      stampedImports.forEach((newItem) => {
        const existingIdx = merged.findIndex(
          (m) => m.name.trim().toLowerCase() === newItem.name.trim().toLowerCase()
        );
        if (existingIdx >= 0) {
          merged[existingIdx] = newItem;
        } else {
          merged.push(newItem);
        }
      });
      finalItems = merged;
    }

    setProducts(finalItems);
    safeSetStorageForUser(uid, 'products', finalItems);

    if (mode === 'replace') {
      replaceEntireCollection('products', finalItems, uid).catch((e) =>
        console.warn('Cloud sync error:', e)
      );
    } else {
      seedCollectionIfEmpty('products', finalItems, uid, true).catch((e) =>
        console.warn('Cloud sync error:', e)
      );
    }

    logActivity(
      'Import Produk',
      `Mengimpor ${imported.length} master produk (${mode === 'replace' ? 'Mode Ganti Total: total ' + finalItems.length : 'Mode Gabung: total ' + finalItems.length} produk)`
    );
  };

  const handleResetProducts = () => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    setProducts(INITIAL_PRODUCTS);
    safeSetStorageForUser(uid, 'products', INITIAL_PRODUCTS);
    clearEntireCollection('products', uid).catch((e) => console.warn('Cloud clear error:', e));
    logActivity('Reset Master Produk', 'Mengosongkan daftar master produk usaha');
  };

  // 2. Ingredients Handlers
  const handleAddIngredient = (ing: Omit<Ingredient, 'id'>) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const newId = Date.now();
    const newIng: Ingredient = { ...ing, id: newId, userId: uid };
    setIngredients((prev) => [newIng, ...prev]);
    saveEntityToCloud('ingredients', newIng, uid).catch((e) =>
      console.warn('Cloud sync error:', e)
    );
    logActivity('Tambah Bahan Baku', `Menambahkan bahan "${ing.name}" dengan sertifikat ${ing.cert}`);
  };

  const handleUpdateIngredient = (updated: Ingredient) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const stamped: Ingredient = { ...updated, userId: uid };
    setIngredients((prev) => prev.map((i) => (i.id === updated.id ? stamped : i)));
    saveEntityToCloud('ingredients', stamped, uid).catch((e) =>
      console.warn('Cloud sync error:', e)
    );
    logActivity('Update Bahan Baku', `Memperbarui informasi dan status sertifikat "${updated.name}"`);
  };

  const handleDeleteIngredient = (id: number) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const found = ingredients.find((i) => i.id === id);
    setIngredients((prev) => prev.filter((i) => i.id !== id));
    deleteEntityFromCloud('ingredients', id, uid, found?._docId).catch((e) =>
      console.warn('Cloud sync error:', e)
    );
    if (found) {
      logActivity('Hapus Bahan Baku', `Menghapus bahan "${found.name}" dari daftar master bahan`);
    }
  };

  const handleImportIngredients = (
    imported: Ingredient[],
    mode: 'replace' | 'append' = 'replace'
  ) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;

    const stampedImports = imported.map((item) => ({ ...item, userId: uid }));
    let finalItems = stampedImports;
    if (mode === 'append') {
      const merged = ingredients.map((m) => ({ ...m, userId: uid }));
      stampedImports.forEach((newItem) => {
        const existingIdx = merged.findIndex(
          (m) =>
            m.name.trim().toLowerCase() === newItem.name.trim().toLowerCase() &&
            m.brand.trim().toLowerCase() === newItem.brand.trim().toLowerCase()
        );
        if (existingIdx >= 0) {
          merged[existingIdx] = newItem;
        } else {
          merged.push(newItem);
        }
      });
      finalItems = merged;
    }

    setIngredients(finalItems);
    safeSetStorageForUser(uid, 'ingredients', finalItems);

    if (mode === 'replace') {
      replaceEntireCollection('ingredients', finalItems, uid).catch((e) =>
        console.warn('Cloud sync error:', e)
      );
    } else {
      seedCollectionIfEmpty('ingredients', finalItems, uid, true).catch((e) =>
        console.warn('Cloud sync error:', e)
      );
    }

    logActivity(
      'Import Bahan Baku',
      `Mengimpor ${imported.length} bahan baku (${mode === 'replace' ? 'Mode Ganti Total: total ' + finalItems.length : 'Mode Gabung: total ' + finalItems.length} bahan)`
    );
  };

  const handleResetIngredients = () => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    setIngredients([]);
    safeSetStorageForUser(uid, 'ingredients', []);
    clearEntireCollection('ingredients', uid).catch((e) => console.warn('Cloud clear error:', e));
    logActivity('Reset Master Bahan', 'Mereset dan mengosongkan seluruh data bahan baku (0 bahan)');
  };

  // 3. Production Handlers (also deducts used ingredients from Daftar Bahan & updates product stock)
  const handleSaveProduction = (
    batch: Omit<ProductionBatch, 'id'>,
    usedMaterials?: ProductionUsedMaterial[]
  ) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const newId = Date.now();
    const validMaterials = (usedMaterials || []).filter((m) => Number(m.qtyUsed) > 0);
    const materialSummary =
      validMaterials.length > 0
        ? `Bahan terpakai: ${validMaterials
            .map((m) => `${m.ingredientName} (${m.qtyUsed} ${m.unit})`)
            .join(', ')}`
        : '';
    const mergedNotes = [batch.notes?.trim(), materialSummary].filter(Boolean).join(' • ').slice(0, 990);

    const newBatch: ProductionBatch = {
      ...batch,
      notes: mergedNotes,
      id: newId,
      userId: uid
    };
    setProductions((prev) => [newBatch, ...prev]);
    saveEntityToCloud('productions', newBatch, uid).catch((e) =>
      console.warn('Cloud sync error:', e)
    );

    // Automatically deduct used ingredients stock from Daftar Bahan
    if (validMaterials.length > 0) {
      const deductById = new Map<number, number>();
      const deductByName = new Map<string, number>();
      for (const m of validMaterials) {
        const amt = Number(m.qtyUsed) || 0;
        if (amt <= 0) continue;
        deductById.set(m.ingredientId, (deductById.get(m.ingredientId) || 0) + amt);
        deductByName.set(
          m.ingredientName.trim().toLowerCase(),
          (deductByName.get(m.ingredientName.trim().toLowerCase()) || 0) + amt
        );
      }

      const ingredientsToSync: Ingredient[] = [];
      const nextIngredients = ingredients.map((ing) => {
        const deduct =
          deductById.get(ing.id) ??
          deductByName.get(ing.name.trim().toLowerCase()) ??
          0;
        if (deduct <= 0) return ing;
        const nextStock = Math.max(
          0,
          Math.round(((Number(ing.stock) || 0) - deduct) * 1000) / 1000
        );
        const updatedIng: Ingredient = {
          ...ing,
          stock: nextStock,
          userId: uid
        };
        ingredientsToSync.push(updatedIng);
        return updatedIng;
      });

      setIngredients(nextIngredients);
      safeSetStorageForUser(uid, 'ingredients', nextIngredients);
      ingredientsToSync.forEach((updatedIng) => {
        saveEntityToCloud('ingredients', updatedIng, uid).catch((e) =>
          console.warn('Cloud sync error (ingredient stock deduct):', e)
        );
      });
    }

    // Also increment finished product central stock
    const producedQty = Math.max(0, Number(batch.qty) || 0);
    if (producedQty > 0) {
      let matchedOnce = false;
      const productsToSync: Product[] = [];
      const nextProducts = products.map((prod) => {
        if (matchedOnce) return prod;
        const matchesCode =
          batch.productCode &&
          prod.code &&
          prod.code.trim().toLowerCase() === batch.productCode.trim().toLowerCase();
        const matchesName =
          prod.name.trim().toLowerCase() === batch.productName.trim().toLowerCase();
        if (!matchesCode && !matchesName) return prod;
        matchedOnce = true;
        const updatedProd: Product = {
          ...prod,
          stock: Math.round(((Number(prod.stock) || 0) + producedQty) * 1000) / 1000,
          userId: uid
        };
        productsToSync.push(updatedProd);
        return updatedProd;
      });

      if (productsToSync.length > 0) {
        setProducts(nextProducts);
        safeSetStorageForUser(uid, 'products', nextProducts);
        productsToSync.forEach((updatedProd) => {
          saveEntityToCloud('products', updatedProd, uid).catch((e) =>
            console.warn('Cloud sync error (product stock increment):', e)
          );
        });
      }
    }

    logActivity(
      'Produksi Batch',
      validMaterials.length > 0
        ? `Mencetak batch ${batch.batch} untuk "${batch.productName}" (${batch.qty} unit) & memotong stok ${validMaterials.length} bahan baku`
        : `Mencetak batch ${batch.batch} untuk "${batch.productName}" sebanyak ${batch.qty} unit`
    );
  };

  const handleDeleteProduction = async (target: ProductionBatch | number | string) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const targetId = typeof target === 'object' ? target.id : target;
    const targetBatch =
      typeof target === 'object'
        ? target.batch
        : typeof target === 'string' && target.includes('-')
        ? target
        : undefined;
    const targetDocId = typeof target === 'object' ? target._docId : undefined;

    const found = productions.find(
      (p) =>
        (targetDocId && p._docId === targetDocId) ||
        (targetBatch && p.batch === targetBatch) ||
        (targetId !== undefined && String(p.id) === String(targetId))
    );

    const updated = productions.filter(
      (p) =>
        !(
          (targetDocId && p._docId === targetDocId) ||
          (targetBatch && p.batch === targetBatch) ||
          (targetId !== undefined && String(p.id) === String(targetId))
        )
    );
    setProductions(updated);
    safeSetStorageForUser(uid, 'productions', updated);

    try {
      await deleteProductionFromCloud({
        id: targetId,
        batch: targetBatch || found?.batch,
        docId: targetDocId || found?._docId,
        userId: uid
      });
    } catch (e) {
      console.warn('Cloud sync error:', e);
    }

    if (found || targetBatch) {
      const label = targetBatch || found?.batch || `ID #${targetId}`;
      const prodName = found?.productName ? ` (${found.productName})` : '';
      logActivity('Hapus Batch Produksi', `Menghapus catatan batch ${label}${prodName}`);
    }
  };

  const handleClearAllProductions = async () => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    setProductions([]);
    safeSetStorageForUser(uid, 'productions', []);
    await clearEntireCollection('productions', uid).catch((e) =>
      console.warn('Cloud clear error:', e)
    );
    logActivity('Kosongkan Produksi', 'Menghapus seluruh riwayat data batch produksi');
  };

  // 4. Purchase Handlers: also adds quantity to stock
  const handleSavePurchase = (purchase: Omit<Purchase, 'id'>) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const newId = Date.now();
    const newPurchase: Purchase = { ...purchase, id: newId, userId: uid };
    setPurchases((prev) => [newPurchase, ...prev]);
    saveEntityToCloud('purchases', newPurchase, uid).catch((e) =>
      console.warn('Cloud sync error:', e)
    );

    // Automatically increase ingredient stock
    setIngredients((prev) =>
      prev.map((ing) => {
        if (ing.name.toLowerCase() === purchase.ingredient.toLowerCase()) {
          const updatedIng: Ingredient = {
            ...ing,
            stock: ing.stock + purchase.qty,
            userId: uid
          };
          saveEntityToCloud('ingredients', updatedIng, uid).catch((e) =>
            console.warn('Cloud sync error:', e)
          );
          return updatedIng;
        }
        return ing;
      })
    );

    logActivity(
      'Pembelian Bahan',
      `Membeli ${purchase.qty} ${purchase.unit} "${purchase.ingredient}" dari ${purchase.supplier}`
    );
  };

  const handleDeletePurchase = (id: number) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const found = purchases.find((p) => p.id === id);
    setPurchases((prev) => prev.filter((p) => p.id !== id));
    deleteEntityFromCloud('purchases', id, uid, found?._docId).catch((e) =>
      console.warn('Cloud sync error:', e)
    );
    if (found) {
      logActivity(
        'Hapus Pembelian',
        `Menghapus catatan pembelian ${found.ingredient} (${found.supplier})`
      );
    }
  };

  const handleClearAllPurchases = async () => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    setPurchases([]);
    localStorage.removeItem(getStorageKey(uid, 'purchases'));
    await clearEntireCollection('purchases', uid).catch((e) =>
      console.warn('Cloud clear error:', e)
    );
    logActivity('Kosongkan Pembelian', 'Menghapus seluruh riwayat transaksi pembelian bahan');
  };

  // 5. HPP Handlers
  const handleSaveHPP = (item: Omit<HPPHistoryItem, 'id'>) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const newId = Date.now();
    const newItem: HPPHistoryItem = { ...item, id: newId, userId: uid };
    setHppHistory((prev) => [newItem, ...prev]);
    saveEntityToCloud('hppHistory', newItem, uid).catch((e) =>
      console.warn('Cloud sync error:', e)
    );

    // Sync HPP & recommended sellingPrice back to matching Master Product
    const matchedProd = products.find(
      (p) =>
        p.id === item.productId ||
        p.name.trim().toLowerCase() === item.productName.trim().toLowerCase()
    );
    if (matchedProd) {
      const updatedProd: Product = {
        ...matchedProd,
        hpp: Math.round(Number(item.unit) || 0),
        sellingPrice: Math.round(Number(item.selling) || 0),
        userId: uid
      };
      const nextProducts = products.map((p) => (p.id === matchedProd.id ? updatedProd : p));
      setProducts(nextProducts);
      safeSetStorageForUser(uid, 'products', nextProducts);
      saveEntityToCloud('products', updatedProd, uid).catch((e) =>
        console.warn('Cloud sync error (product HPP sync):', e)
      );
    }

    logActivity(
      'Kalkulasi HPP',
      `Menghitung HPP "${item.productName}" (HPP: Rp ${item.unit.toLocaleString()}, Jual: Rp ${item.selling.toLocaleString()})`
    );
  };

  const handleClearHPPHistory = () => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    setHppHistory([]);
    safeSetStorageForUser(uid, 'hppHistory', []);
    clearEntireCollection('hppHistory', uid).catch((e) => console.warn('Cloud clear error:', e));
    logActivity('Bersihkan HPP', 'Menghapus riwayat perhitungan HPP');
  };

  // 6. Sales Handlers
  const handleSaveSale = (sale: Omit<Sale, 'id'>) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const newId = Date.now();
    const newSale: Sale = { ...sale, id: newId, userId: uid };
    setSales((prev) => [newSale, ...prev]);
    saveEntityToCloud('sales', newSale, uid).catch((e) => console.warn('Cloud sync error:', e));
    logActivity(
      'Pencatatan Penjualan',
      `Menjual ${sale.qty} unit "${sale.productName}" kepada ${sale.buyer} (Rp ${sale.total.toLocaleString()})`
    );
  };

  const handleDeleteSale = (id: number | string) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const found = sales.find((s) => s.id === id || String(s.id) === String(id));
    setSales((prev) => prev.filter((s) => s.id !== id && String(s.id) !== String(id)));
    deleteEntityFromCloud('sales', id, uid, found?._docId).catch((e) =>
      console.warn('Cloud sync error:', e)
    );
    if (found) {
      logActivity(
        'Hapus Penjualan',
        `Menghapus transaksi penjualan ${found.productName} (${found.buyer})`
      );
    }
  };

  const handleUpdateSale = (updatedSale: Sale) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const stamped: Sale = { ...updatedSale, userId: uid };
    setSales((prev) => prev.map((s) => (s.id === updatedSale.id ? stamped : s)));
    saveEntityToCloud('sales', stamped, uid).catch((e) => console.warn('Cloud sync error:', e));
    logActivity(
      'Perbarui Invoice',
      `Memperbarui data invoice #${updatedSale.invoiceNo || updatedSale.id} untuk ${updatedSale.buyer}`
    );
  };

  const handleClearAllSales = async () => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    setSales([]);
    localStorage.removeItem(getStorageKey(uid, 'sales'));
    await clearEntireCollection('sales', uid).catch((e) =>
      console.warn('Cloud clear error:', e)
    );
    logActivity('Kosongkan Penjualan', 'Menghapus seluruh riwayat transaksi penjualan');
  };

  // 7. Finance / Expense Handlers
  const handleAddExpense = (expense: Omit<Expense, 'id'>) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const newId = Date.now();
    const newExpense: Expense = { ...expense, id: newId, userId: uid };
    setExpenses((prev) => [newExpense, ...prev]);
    saveEntityToCloud('expenses', newExpense, uid).catch((e) =>
      console.warn('Cloud sync error:', e)
    );
    logActivity('Catat Beban', `Mencatat beban ${expense.category}: "${expense.description}"`);
  };

  const handleDeleteExpense = (id: number) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const found = expenses.find((e) => e.id === id);
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    deleteEntityFromCloud('expenses', id, uid, found?._docId).catch((e) =>
      console.warn('Cloud sync error:', e)
    );
    logActivity('Hapus Beban', 'Menghapus pos beban operasional');
  };

  // 8. Cash Flow Handlers
  const handleAddCashTransaction = (tx: Omit<CashTransaction, 'id'>) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const newId = Date.now();
    const newTx: CashTransaction = { ...tx, id: newId, userId: uid };
    setCashTransactions((prev) => [newTx, ...prev]);
    saveEntityToCloud('cash_transactions', newTx, uid).catch((e) =>
      console.warn('Cloud sync error:', e)
    );
    logActivity(`Kas ${tx.type}`, `${tx.category}: ${tx.description} (${rupiah(tx.amount)})`);
  };

  const handleUpdateCashTransaction = (tx: CashTransaction) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const stamped: CashTransaction = { ...tx, userId: uid };
    setCashTransactions((prev) => prev.map((item) => (item.id === tx.id ? stamped : item)));
    saveEntityToCloud('cash_transactions', stamped, uid).catch((e) =>
      console.warn('Cloud sync error:', e)
    );
    logActivity('Ubah Mutasi Kas', `${tx.trxNo || tx.id}: ${tx.description}`);
  };

  const handleDeleteCashTransaction = (id: string | number) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const found = cashTransactions.find((item) => item.id === id || String(item.id) === String(id));
    setCashTransactions((prev) => prev.filter((item) => item.id !== id));
    deleteEntityFromCloud('cash_transactions', id, uid, found?._docId).catch((e) =>
      console.warn('Cloud sync error:', e)
    );
    logActivity('Hapus Mutasi Kas', `Menghapus transaksi kas #${id}`);
  };

  const handleUpdateCashSettings = (settings: CashSettings) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    setCashSettings(settings);
    saveUserSetting(uid, 'cashSettings', settings).catch((e) =>
      console.warn('Cloud sync error:', e)
    );
    logActivity(
      'Saldo Awal Kas',
      `Saldo awal kas diatur menjadi ${rupiah(settings.initialBalanceAmount)}`
    );
  };

  // 9. Audit Handlers
  const handleSaveAudit = (record: Omit<AuditRecord, 'id'>) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const newId = Date.now();
    const newAudit: AuditRecord = { ...record, id: newId, userId: uid };
    setAudits((prev) => [newAudit, ...prev]);
    saveEntityToCloud('audits', newAudit, uid).catch((e) => console.warn('Cloud sync error:', e));
    logActivity(
      'Audit Internal SJPH',
      `Menyelesaikan evaluasi 60 butir audit untuk ${record.unit}: Hasil "${record.conclusion}"`
    );
  };

  // Synchronize all local state directly to Cloud Firebase Firestore for active tenant
  const handleSyncAllToCloud = async () => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    setSyncStatus('syncing');
    try {
      await Promise.all([
        seedCollectionIfEmpty('products', products, uid, true),
        seedCollectionIfEmpty('ingredients', ingredients, uid, true),
        seedCollectionIfEmpty('productions', productions, uid, true),
        seedCollectionIfEmpty('purchases', purchases, uid, true),
        seedCollectionIfEmpty('hppHistory', hppHistory, uid, true),
        seedCollectionIfEmpty('sales', sales, uid, true),
        seedCollectionIfEmpty('expenses', expenses, uid, true),
        seedCollectionIfEmpty('cash_transactions', cashTransactions, uid, true),
        seedCollectionIfEmpty('audits', audits, uid, true),
        saveUserSetting(uid, 'companyProfile', resolvedCompanyProfile),
        saveUserSetting(uid, 'cashSettings', cashSettings),
        saveUserProfile(uid, {
          ownerName,
          businessName,
          email: firebaseUser.email || ''
        })
      ]);
      setSyncStatus('connected');
    } catch (err) {
      console.error('Error syncing all to cloud:', err);
      setSyncStatus('error');
      throw err;
    }
  };

  const handleDeleteSyncedPOSTransactions = async (deletedTxs: POSTransaction[]) => {
    const uid = firebaseUser?.uid;
    if (!uid || deletedTxs.length === 0) return;

    const invoiceSet = new Set(deletedTxs.map((t) => t.invoiceNo));
    const posTxIdSet = new Set<string>();
    for (const t of deletedTxs) {
      if (t.pos_tx_id) {
        posTxIdSet.add(t.pos_tx_id);
        posTxIdSet.add(`${t.pos_tx_id}_RET`);
      }
      if (t.return_pos_tx_id) {
        posTxIdSet.add(t.return_pos_tx_id);
        posTxIdSet.add(`${t.return_pos_tx_id}_RET`);
      }
      if (t.id) posTxIdSet.add(t.id);
    }
    const cashIdSet = new Set(deletedTxs.map((t) => `cash-pos-${t.id}`));

    const salesToDelete = sales.filter(
      (s) =>
        (s._docId && posTxIdSet.has(s._docId)) ||
        (s.external_ref && posTxIdSet.has(s.external_ref)) ||
        (s.invoiceNo && invoiceSet.has(s.invoiceNo) && (s.notes || '').includes('Kasir Minsora'))
    );
    const cashToDelete = cashTransactions.filter(
      (c) =>
        cashIdSet.has(String(c.id)) ||
        (c.trxNo && invoiceSet.has(c.trxNo) && c.notes === 'Sinkronisasi Kasir Minsora')
    );

    if (salesToDelete.length > 0) {
      const saleIds = new Set(salesToDelete.map((s) => String(s.id)));
      setSales((prev) => prev.filter((s) => !saleIds.has(String(s.id))));
      await Promise.allSettled(
        salesToDelete.map((s) => deleteEntityFromCloud('sales', s.id, uid, s._docId))
      );
    }

    if (cashToDelete.length > 0) {
      const cashIds = new Set(cashToDelete.map((c) => String(c.id)));
      setCashTransactions((prev) => prev.filter((c) => !cashIds.has(String(c.id))));
      await Promise.allSettled(
        cashToDelete.map((c) => deleteEntityFromCloud('cash_transactions', c.id, uid, c._docId))
      );
    }

    logActivity(
      'Kosongkan Transaksi POS Hari Ini',
      `Menghapus ${deletedTxs.length} transaksi Kasir Minsora hari ini`
    );
  };

  // Update Owner Name & Business Name in `/users/{uid}` and sync to `companyProfile`
  const handleUpdateUserProfile = async (newOwnerName: string, newBusinessName: string) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;

    const cleanOwner = newOwnerName.trim() || ownerName;
    const cleanBusiness = newBusinessName.trim() || businessName;

    await saveUserProfile(uid, {
      ownerName: cleanOwner,
      businessName: cleanBusiness,
      email: firebaseUser.email || userProfile?.email || ''
    });

    const updatedUserProfile: UserProfile = {
      uid,
      email: firebaseUser.email || userProfile?.email || '',
      ownerName: cleanOwner,
      businessName: cleanBusiness,
      role: userProfile?.role || 'Pemilik Usaha / Admin',
      createdAt: userProfile?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setUserProfile(updatedUserProfile);
    latestUserProfileRef.current = updatedUserProfile;

    const nextCompanyProfile: CompanyProfile = {
      ...resolvedCompanyProfile,
      name: cleanBusiness,
      halalSupervisor: cleanOwner
    };
    setCompanyProfile(nextCompanyProfile);
    await saveUserSetting(uid, 'companyProfile', nextCompanyProfile);

    logActivity('Update Akun & Usaha', `Memperbarui nama pemilik "${cleanOwner}" dan usaha "${cleanBusiness}"`);
  };

  // Export Reports CSV
  const handleExportCSV = (type: string) => {
    const slug = sanitizeFileSlug(businessName);
    if (type === 'productions') {
      const headers = ['Tanggal', 'Nama Produk', 'Kode Produk', 'Jumlah', 'Kode Batch', 'Kedaluwarsa (ED)', 'Pembeli'];
      const rows = productions.map((p) => [
        p.date,
        p.productName,
        p.productCode,
        p.qty,
        p.batch,
        p.ed,
        p.buyer || '-'
      ]);
      downloadCSV(`Laporan_Produksi_${slug}`, headers, rows);
    } else if (type === 'sales') {
      const headers = ['Tanggal', 'Produk', 'Qty', 'Harga Satuan', 'Pembeli', 'Total Omzet'];
      const rows = sales.map((s) => [s.date, s.productName, s.qty, s.price, s.buyer, s.total]);
      downloadCSV(`Laporan_Penjualan_${slug}`, headers, rows);
    } else if (type === 'ingredients') {
      const headers = ['Bahan', 'Merek', 'Produsen', 'Stok', 'Satuan', 'Sertifikat Halal', 'Valid s/d', 'Status'];
      const rows = ingredients.map((i) => [
        i.name,
        i.brand,
        i.producer,
        i.stock,
        i.unit,
        i.cert,
        i.valid,
        i.status
      ]);
      downloadCSV(`Master_Bahan_Baku_${slug}`, headers, rows);
    }
  };

  // Backup & Restore (scoped to active tenant)
  const handleExportFullBackup = () => {
    const slug = sanitizeFileSlug(businessName);
    const backupData = {
      version: '2.0',
      exportDate: new Date().toISOString(),
      businessName,
      ownerName,
      companyProfile: resolvedCompanyProfile,
      cashSettings,
      products,
      ingredients,
      productions,
      purchases,
      hppHistory,
      sales,
      expenses,
      cashTransactions,
      activities,
      audits
    };
    const jsonStr = JSON.stringify(backupData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    downloadBlobSafely(blob, `Backup_MinSora_${slug}_${new Date().toISOString().slice(0, 10)}.json`);
    logActivity('Backup Database', 'Mengunduh salinan cadangan lengkap database usaha');
  };

  const handleImportFullBackup = async (jsonString: string) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    try {
      const data = JSON.parse(jsonString);
      const stamp = <T extends object>(arr?: T[]) =>
        Array.isArray(arr) ? arr.map((item) => ({ ...item, userId: uid })) : undefined;

      const nextProducts = stamp<Product>(data.products);
      const nextIngredients = stamp<Ingredient>(data.ingredients);
      const nextProductions = stamp<ProductionBatch>(data.productions);
      const nextPurchases = stamp<Purchase>(data.purchases);
      const nextHpp = stamp<HPPHistoryItem>(data.hppHistory);
      const nextSales = stamp<Sale>(data.sales);
      const nextExpenses = stamp<Expense>(data.expenses);
      const nextCash = stamp<CashTransaction>(data.cashTransactions);
      const nextAudits = stamp<AuditRecord>(data.audits);

      if (nextProducts) setProducts(nextProducts);
      if (nextIngredients) setIngredients(nextIngredients);
      if (nextProductions) setProductions(nextProductions);
      if (nextPurchases) setPurchases(nextPurchases);
      if (nextHpp) setHppHistory(nextHpp);
      if (nextSales) setSales(nextSales);
      if (nextExpenses) setExpenses(nextExpenses);
      if (nextCash) setCashTransactions(nextCash);
      if (Array.isArray(data.activities)) setActivities(data.activities);
      if (nextAudits) setAudits(nextAudits);
      if (data.companyProfile) setCompanyProfile(data.companyProfile);
      if (data.cashSettings) setCashSettings(data.cashSettings);

      const syncTasks: Promise<any>[] = [];
      if (nextProducts) syncTasks.push(replaceEntireCollection('products', nextProducts as any, uid));
      if (nextIngredients) syncTasks.push(replaceEntireCollection('ingredients', nextIngredients as any, uid));
      if (nextProductions) syncTasks.push(replaceEntireCollection('productions', nextProductions as any, uid));
      if (nextPurchases) syncTasks.push(replaceEntireCollection('purchases', nextPurchases as any, uid));
      if (nextHpp) syncTasks.push(replaceEntireCollection('hppHistory', nextHpp as any, uid));
      if (nextSales) syncTasks.push(replaceEntireCollection('sales', nextSales as any, uid));
      if (nextExpenses) syncTasks.push(replaceEntireCollection('expenses', nextExpenses as any, uid));
      if (nextCash) syncTasks.push(replaceEntireCollection('cash_transactions', nextCash as any, uid));
      if (nextAudits) syncTasks.push(replaceEntireCollection('audits', nextAudits as any, uid));
      if (data.companyProfile) syncTasks.push(saveUserSetting(uid, 'companyProfile', data.companyProfile));
      if (data.cashSettings) syncTasks.push(saveUserSetting(uid, 'cashSettings', data.cashSettings));

      await Promise.allSettled(syncTasks);
      logActivity('Restore Database', 'Memulihkan data usaha dari file JSON cadangan');
      alert('Data usaha berhasil dipulihkan dan disinkronkan ke Cloud!');
    } catch {
      alert('Gagal memproses file backup. Pastikan format JSON valid.');
    }
  };

  const handleResetFactory = async () => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    if (
      window.confirm(
        'Apakah Anda yakin ingin mengatur ulang semua data usaha ke kondisi awal kosong?'
      )
    ) {
      await handleClearAllData(true);
      const resetCompany = createInitialCompanyProfile(
        userProfile?.businessName || businessName,
        ownerName,
        firebaseUser?.email || ''
      );
      setCompanyProfile(resetCompany);
      saveUserSetting(uid, 'companyProfile', resetCompany).catch((e) =>
        console.warn('Reset company profile notice:', e)
      );
      logActivity('Reset Sistem', 'Mengembalikan seluruh data master dan transaksi ke kondisi awal');
    }
  };

  const handleClearAllData = async (skipConfirm = false) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;

    if (
      !skipConfirm &&
      !window.confirm(
        'PERINGATAN: Apakah Anda yakin ingin MENGOSONGKAN SEMUA DATA?\n\n' +
          'Tindakan ini akan menghapus semua produk, bahan baku, batch produksi, pembelian, penjualan, HPP, arus kas, beban operasional, dan riwayat audit milik usaha ini di browser maupun di Cloud Firestore.'
      )
    ) {
      return;
    }

    setSyncStatus('syncing');
    try {
      await Promise.allSettled([
        clearEntireCollection('products', uid),
        clearEntireCollection('ingredients', uid),
        clearEntireCollection('productions', uid),
        clearEntireCollection('purchases', uid),
        clearEntireCollection('hppHistory', uid),
        clearEntireCollection('sales', uid),
        clearEntireCollection('expenses', uid),
        clearEntireCollection('audits', uid),
        clearEntireCollection('cash_transactions', uid),
        saveUserSetting(uid, 'cashSettings', INITIAL_CASH_SETTINGS)
      ]);

      setProducts([]);
      setIngredients([]);
      setProductions([]);
      setPurchases([]);
      setHppHistory([]);
      setSales([]);
      setExpenses([]);
      setAudits([]);
      setCashTransactions([]);
      setActivities([]);
      setCashSettings(INITIAL_CASH_SETTINGS);

      const keysToPurge = [
        'products',
        'ingredients',
        'productions',
        'purchases',
        'hppHistory',
        'sales',
        'expenses',
        'activities',
        'audits',
        'cashTransactions',
        'cashSettings'
      ];
      keysToPurge.forEach((k) => localStorage.removeItem(getStorageKey(uid, k)));

      setSyncStatus('connected');
      logActivity('Kosongkan Data', 'Seluruh data operasional berhasil dikosongkan.');
      if (!skipConfirm) {
        alert('Seluruh data operasional usaha ini berhasil dikosongkan.');
      }
    } catch (err) {
      console.error('Gagal mengosongkan data:', err);
      setSyncStatus('connected');
      if (!skipConfirm) {
        alert('Data lokal berhasil dikosongkan.');
      }
    }
  };

  // Critical alerts count for badge
  const criticalCount = ingredients.filter(
    (i) => i.status !== 'Aman' || i.stock <= 3
  ).length;

  const ingredientIssuesCount = ingredients.filter(
    (i) => i.status !== 'Aman' || i.stock <= 5
  ).length;

  const isSuperAdmin = isSuperAdminUser(firebaseUser);

  // Loading state while Firebase Auth resolves current session
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#063e28] flex flex-col items-center justify-center p-6 text-white">
        <div className="w-12 h-12 rounded-2xl bg-[#087443] border border-emerald-400/30 flex items-center justify-center font-black text-xl animate-pulse mb-4">
          MS
        </div>
        <p className="text-sm font-bold text-emerald-100">Memuat sesi MinSora ERP...</p>
      </div>
    );
  }

  // Standalone Offline POS Mode (accessible without login / in Airplane Mode)
  if (!firebaseUser && offlinePOSMode) {
    return (
      <KasirMinsoraView
        isAuthenticated={false}
        onExitStandalonePOS={() => setOfflinePOSMode(false)}
      />
    );
  }

  // Not authenticated -> Show Login / Register Screen
  if (!firebaseUser) {
    return (
      <LoginScreen
        logoUrl={companyProfile.logoUrl}
        onOpenOfflinePOS={() => setOfflinePOSMode(true)}
      />
    );
  }

  // Subscription Gate: Lock / Pending Verification screen for non-Admin users
  const effectiveSubscriptionStatus = resolveEffectiveSubscriptionStatus(userProfile, isSuperAdmin);
  if (
    !isSuperAdmin &&
    userProfile &&
    (effectiveSubscriptionStatus === 'locked' ||
      effectiveSubscriptionStatus === 'pending_verification')
  ) {
    return (
      <LockedAccountView
        userProfile={userProfile}
        userEmail={firebaseUser.email || ''}
        effectiveStatus={effectiveSubscriptionStatus}
        tokenConfig={tokenConfig}
        onLogout={handleLogout}
      />
    );
  }

  const activePage: NavPage =
    currentPage === 'superAdmin' && !isSuperAdmin ? 'dashboard' : currentPage;

  return (
    <div className="minsora-app-shell min-h-screen text-slate-800 dark:text-slate-100 flex font-sans antialiased selection:bg-[var(--brand-primary)] selection:text-white">
      <ThemeStudioDrawer />
      {/* Welcome 90-Day Trial Email Toast (Fixed & non-layout-shifting) */}
      {welcomeToast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:max-w-md z-50 bg-[#087443] text-white rounded-2xl p-4 shadow-2xl border border-emerald-400/40 flex items-start gap-3"
        >
          <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0 mt-0.5">
            {welcomeToast.sent ? (
              <Mail className="w-4 h-4 text-emerald-100" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-100" />
            )}
          </div>
          <div className="flex-1 text-xs space-y-1">
            <p className="font-extrabold">Masa Aktif Gratis 3 Bulan (90 Hari) Aktif!</p>
            <p className="text-emerald-50 leading-relaxed">{welcomeToast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setWelcomeToast(null)}
            aria-label="Tutup notifikasi selamat datang"
            className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-white/15 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Sidebar Navigation */}
      <Sidebar
        currentPage={activePage}
        onNavigate={(page) => {
          if (page === 'superAdmin' && !isSuperAdmin) return;
          setCurrentPage(page);
          setIsMobileMenuOpen(false);
        }}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        mobileOpen={isMobileMenuOpen}
        onOpenMobile={() => setIsMobileMenuOpen(true)}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        onLogout={handleLogout}
        ingredientIssuesCount={ingredientIssuesCount}
        alertsCount={criticalCount}
        logoUrl={resolvedCompanyProfile.logoUrl}
        businessName={businessName}
        isSuperAdmin={isSuperAdmin}
      />

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 min-h-screen overflow-x-hidden transition-all duration-300 ease-in-out ${
          isSidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[264px]'
        }`}
      >
        {/* Topbar */}
        <Topbar
          onToggleSidebar={() => {
            if (window.innerWidth < 1024) {
              setIsMobileMenuOpen((prev) => !prev);
            } else {
              setIsSidebarCollapsed((prev) => !prev);
            }
          }}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          userName={ownerName}
          businessName={businessName}
          onNavigateAlerts={() => setCurrentPage('alerts')}
          alertCount={criticalCount}
          onNavigateSettings={() => setCurrentPage('settings')}
          onLogout={handleLogout}
          logoUrl={resolvedCompanyProfile.logoUrl}
          products={products}
          ingredients={ingredients}
          productions={productions}
          onNavigate={(page) => {
            if (page === 'superAdmin' && !isSuperAdmin) return;
            setCurrentPage(page);
          }}
          syncStatus={syncStatus}
          isSuperAdmin={isSuperAdmin}
        />

        {/* Dynamic Page Views */}
        <main
          className={`minsora-workspace flex-1 w-full ${
            currentPage === 'pos'
              ? 'p-0 pb-20 md:pb-6'
              : 'p-4 pb-24 sm:p-6 sm:pb-24 md:pb-8 lg:p-6 xl:p-8'
          }`}
        >
          {currentPage === 'dashboard' && (
            <DashboardView
              products={products}
              ingredients={ingredients}
              productions={productions}
              sales={sales}
              activities={activities}
              onNavigate={setCurrentPage}
              userName={ownerName}
              businessName={businessName}
            />
          )}

          {currentPage === 'products' && (
            <ProductsView
              products={products}
              companyProfile={resolvedCompanyProfile}
              onAddProduct={handleAddProduct}
              onUpdateProduct={handleUpdateProduct}
              onDeleteProduct={handleDeleteProduct}
              onResetProducts={handleResetProducts}
              onNavigate={setCurrentPage}
            />
          )}

          {(currentPage === 'productImport' || (currentPage as string) === 'product-import') && (
            <ProductImportView
              products={products}
              onImportProducts={handleImportProducts}
              onNavigate={setCurrentPage}
            />
          )}

          {currentPage === 'ingredients' && (
            <IngredientsView
              ingredients={ingredients}
              companyProfile={resolvedCompanyProfile}
              onAddIngredient={handleAddIngredient}
              onUpdateIngredient={handleUpdateIngredient}
              onDeleteIngredient={handleDeleteIngredient}
              onResetIngredients={handleResetIngredients}
              onNavigate={setCurrentPage}
            />
          )}

          {(currentPage === 'ingredientImport' || (currentPage as string) === 'ingredient-import') && (
            <IngredientImportView
              ingredients={ingredients}
              onImportIngredients={handleImportIngredients}
              onNavigate={setCurrentPage}
            />
          )}

          {currentPage === 'production' && (
            <ProductionView
              products={products}
              ingredients={ingredients}
              productions={productions}
              companyProfile={resolvedCompanyProfile}
              businessName={businessName}
              onSaveProduction={handleSaveProduction}
              onDeleteProduction={handleDeleteProduction}
              onClearAllProductions={handleClearAllProductions}
            />
          )}

          {currentPage === 'purchases' && (
            <PurchasesView
              purchases={purchases}
              ingredients={ingredients}
              companyProfile={resolvedCompanyProfile}
              onSavePurchase={handleSavePurchase}
              onDeletePurchase={handleDeletePurchase}
              onClearAllPurchases={handleClearAllPurchases}
            />
          )}

          {currentPage === 'hpp' && (
            <HPPView
              products={products}
              ingredients={ingredients}
              hppHistory={hppHistory}
              companyProfile={resolvedCompanyProfile}
              onSaveHPP={handleSaveHPP}
              onClearHPPHistory={handleClearHPPHistory}
            />
          )}

          {currentPage === 'sales' && (
            <SalesView
              sales={sales}
              products={products}
              companyProfile={resolvedCompanyProfile}
              onSaveSale={handleSaveSale}
              onUpdateSale={handleUpdateSale}
              onDeleteSale={handleDeleteSale}
              onClearAllSales={handleClearAllSales}
              onNavigate={setCurrentPage}
            />
          )}

          {currentPage === 'pos' && (
            <KasirMinsoraView
              tenantId={firebaseUser.uid}
              authUid={firebaseUser.uid}
              businessProfile={posBusinessProfile}
              cashierDisplayName={ownerName}
              erpProducts={products}
              erpHppHistory={hppHistory}
              erpIngredients={ingredients}
              erpProductions={productions}
              isAuthenticated={true}
              onDeleteSyncedPOSTransactions={handleDeleteSyncedPOSTransactions}
              onExitToDashboard={() => setCurrentPage('dashboard')}
              onLogout={handleLogout}
            />
          )}

          {currentPage === 'finance' && (
            <FinanceView
              sales={sales}
              purchases={purchases}
              productions={productions}
              hppHistory={hppHistory}
              expenses={expenses}
              cashTransactions={cashTransactions}
              cashSettings={cashSettings}
              companyProfile={resolvedCompanyProfile}
              onAddExpense={handleAddExpense}
              onDeleteExpense={handleDeleteExpense}
              onAddCashTransaction={handleAddCashTransaction}
              onUpdateCashTransaction={handleUpdateCashTransaction}
              onDeleteCashTransaction={handleDeleteCashTransaction}
              onUpdateCashSettings={handleUpdateCashSettings}
              onNavigate={setCurrentPage}
            />
          )}

          {currentPage === 'tax' && (
            <TaxReportView
              sales={sales}
              companyProfile={resolvedCompanyProfile}
              onNavigate={setCurrentPage}
              onUpdateProfile={(prof) => {
                const uid = firebaseUser?.uid;
                setCompanyProfile(prof);
                if (uid) {
                  saveUserSetting(uid, 'companyProfile', prof).catch((e) =>
                    console.warn('Cloud sync error for tax profile:', e)
                  );
                }
                logActivity('Update Profil Pajak', 'Memperbarui data NPWP & entitas perpajakan');
              }}
            />
          )}

          {currentPage === 'reports' && (
            <AuditView
              activities={activities}
              audits={audits}
              companyProfile={resolvedCompanyProfile}
              ownerName={ownerName}
              onSaveAudit={handleSaveAudit}
              onExportCSV={handleExportCSV}
            />
          )}

          {currentPage === 'alerts' && (
            <AlertsView
              ingredients={ingredients}
              onNavigate={setCurrentPage}
            />
          )}

          {currentPage === 'settings' && (
            <SettingsView
              profile={resolvedCompanyProfile}
              onUpdateProfile={(prof) => {
                const uid = firebaseUser?.uid;
                setCompanyProfile(prof);
                if (uid) {
                  saveUserSetting(uid, 'companyProfile', prof).catch((e) =>
                    console.warn('Cloud sync error for company profile:', e)
                  );
                  if (prof.name && prof.name.trim() !== businessName) {
                    saveUserProfile(uid, { businessName: prof.name.trim() }).catch((e) =>
                      console.warn('User profile businessName sync notice:', e)
                    );
                    setUserProfile((prev) =>
                      prev ? { ...prev, businessName: prof.name.trim() } : prev
                    );
                  }
                }
                logActivity('Update Profil Usaha', 'Memperbarui legalitas, nama usaha & kebijakan halal');
              }}
              onExportFullBackup={handleExportFullBackup}
              onImportFullBackup={handleImportFullBackup}
              onResetFactory={handleResetFactory}
              onClearAllDummyData={() => handleClearAllData(false)}
              syncStatus={syncStatus}
              onSyncAllToCloud={handleSyncAllToCloud}
              userProfile={userProfile}
              userEmail={firebaseUser.email || ''}
              onUpdateUserProfile={handleUpdateUserProfile}
              onLogout={handleLogout}
              isSuperAdmin={isSuperAdmin}
              tokenConfig={tokenConfig}
              onSaveTokenConfig={async (cfg) => {
                await saveTokenConfig(cfg, firebaseUser.email || SUPER_ADMIN_EMAIL);
                setTokenConfig(cfg);
              }}
            />
          )}

          {activePage === 'superAdmin' && isSuperAdmin && (
            <SuperAdminView
              currentUserEmail={firebaseUser.email}
              emailVerified={firebaseUser.emailVerified}
              isSuperAdmin={isSuperAdmin}
              tokenConfig={tokenConfig}
              onSaveTokenConfig={async (cfg) => {
                await saveTokenConfig(cfg, firebaseUser.email || SUPER_ADMIN_EMAIL);
                setTokenConfig(cfg);
              }}
              onNavigateSettings={() => setCurrentPage('settings')}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <AppContent />
      </ThemeProvider>
    </AppErrorBoundary>
  );
}
