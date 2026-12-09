import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  Auth,
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  sendPasswordResetEmail,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  Firestore,
  collection,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  onSnapshot,
  writeBatch,
  getDocFromServer,
  getDocs,
  query,
  where
} from 'firebase/firestore';
import firebaseConfigData from '../firebase-applet-config.json';
import {
  UserProfile,
  CompanyProfile,
  Ingredient,
  ProductionBatch,
  Sale,
  UMKMDetailSummary,
  SubscriptionStatus,
  TokenPackageId,
  TokenConfig
} from './types';
import { createInitialCompanyProfile, INITIAL_CASH_SETTINGS } from './data/initialData';
import { sendWelcomeTrialEmail } from './services/emailService';

const firebaseConfig = {
  apiKey: firebaseConfigData.apiKey,
  authDomain: firebaseConfigData.authDomain,
  projectId: firebaseConfigData.projectId,
  storageBucket: firebaseConfigData.storageBucket,
  messagingSenderId: firebaseConfigData.messagingSenderId,
  appId: firebaseConfigData.appId
};

export const firebaseProjectInfo = {
  projectId: firebaseConfigData.projectId,
  databaseId: firebaseConfigData.firestoreDatabaseId || '(default)'
};

// Initialize Firebase App
export const app: FirebaseApp = !getApps().length
  ? initializeApp(firebaseConfig)
  : getApp();

// Initialize Firebase Auth
export const auth: Auth = getAuth(app);

// Target provisioned Firestore Database ID with Long-Polling for Sandboxed / iFrame preview reliability
const databaseId = firebaseConfigData.firestoreDatabaseId || '(default)';
const targetDbId = databaseId && databaseId !== '(default)' ? databaseId : undefined;

export const db: Firestore = (() => {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true
      },
      targetDbId
    );
  } catch {
    return targetDbId ? getFirestore(app, targetDbId) : getFirestore(app);
  }
})();

export type SyncStatus = 'connected' | 'syncing' | 'offline' | 'error';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function logFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || false,
      isAnonymous: auth.currentUser?.isAnonymous || false,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  return errInfo;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = logFirestoreError(error, operationType, path);
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error: any) {
    const code = error?.code || '';
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (
      code === 'unavailable' ||
      msg.includes('the client is offline') ||
      msg.includes('could not reach cloud firestore')
    ) {
      console.warn('[Firebase] Client is currently running in offline cache mode.');
      return false;
    }
    // permission-denied / not-found means server was successfully reached
    return true;
  }
}

// ==================== FIREBASE AUTHENTICATION ====================

export function onAuthChange(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function registerWithEmail(params: {
  email: string;
  password: string;
  ownerName: string;
  businessName: string;
}): Promise<{ user: User; profile: UserProfile }> {
  const email = params.email.trim();
  const ownerName = params.ownerName.trim();
  const businessName = params.businessName.trim();

  const cred = await createUserWithEmailAndPassword(auth, email, params.password);
  const user = cred.user;

  try {
    await updateProfile(user, { displayName: ownerName });
  } catch (e) {
    console.warn('[Firebase] Profile displayName update notice:', e);
  }

  const nowIso = new Date().toISOString();
  const profile: UserProfile = {
    uid: user.uid,
    email,
    ownerName,
    businessName,
    role: 'Pemilik Usaha / Admin',
    createdAt: nowIso,
    registeredAt: nowIso,
    expiredAt: addDaysToIso(nowIso, TRIAL_DAYS),
    subscriptionStatus: 'trial'
  };

  try {
    await setDoc(doc(db, 'users', user.uid), cleanForFirestore(profile));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
  }

  const initialCompany = {
    ...createInitialCompanyProfile(businessName, ownerName, email),
    userId: user.uid
  };
  const initialCash = {
    ...INITIAL_CASH_SETTINGS,
    userId: user.uid
  };

  try {
    await Promise.all([
      setDoc(doc(db, 'users', user.uid, 'settings', 'companyProfile'), cleanForFirestore(initialCompany)),
      setDoc(doc(db, 'users', user.uid, 'settings', 'cashSettings'), cleanForFirestore(initialCash))
    ]);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/settings`);
  }

  // Flow 1: Send 90-day Welcome Trial Email safely without blocking registration
  triggerWelcomeTrialNotification(profile).catch(() => {});

  return { user, profile };
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function loginWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  const user = cred.user;

  // Ensure user profile exists in `users/{uid}`
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const ownerName = user.displayName || user.email?.split('@')[0] || 'Pemilik Usaha';
      const businessName = `Usaha ${ownerName}`;
      const nowIso = new Date().toISOString();
      const profile: UserProfile = {
        uid: user.uid,
        email: user.email || '',
        ownerName,
        businessName,
        role: 'Pemilik Usaha / Admin',
        createdAt: nowIso,
        registeredAt: nowIso,
        expiredAt: addDaysToIso(nowIso, TRIAL_DAYS),
        subscriptionStatus: 'trial'
      };
      await setDoc(userRef, cleanForFirestore(profile));
      await Promise.all([
        setDoc(
          doc(db, 'users', user.uid, 'settings', 'companyProfile'),
          cleanForFirestore({
            ...createInitialCompanyProfile(businessName, ownerName, user.email || ''),
            userId: user.uid
          })
        ),
        setDoc(
          doc(db, 'users', user.uid, 'settings', 'cashSettings'),
          cleanForFirestore({
            ...INITIAL_CASH_SETTINGS,
            userId: user.uid
          })
        )
      ]);

      // Flow 1: Send 90-day Welcome Trial Email for first-time Google sign-in
      triggerWelcomeTrialNotification(profile).catch(() => {});
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }

  return user;
}

export async function logoutFromFirebase(): Promise<void> {
  await signOut(auth);
}

export async function sendPasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim();
  if (!cleanEmail) {
    throw new Error('Harap masukkan email akun Anda terlebih dahulu.');
  }
  await sendPasswordResetEmail(auth, cleanEmail);
}

export function isEmailPasswordAccount(): boolean {
  const user = auth.currentUser;
  if (!user) return false;
  return user.providerData.some((p) => p.providerId === 'password');
}

export async function changeUserPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Sesi akun tidak ditemukan. Silakan login ulang.');
  }
  if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
    throw new Error('Password baru minimal 8 karakter dan wajib menggabungkan huruf serta angka.');
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}

// ==================== USER PROFILE & TENANT SETTINGS ====================

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `users/${uid}`;
  try {
    return onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        onData(snap.exists() ? (snap.data() as UserProfile) : null);
      },
      (err) => {
        if (err.code === 'permission-denied') {
          logFirestoreError(err, OperationType.GET, path);
        }
        if (onError) onError(err);
      }
    );
  } catch (err) {
    if (onError && err instanceof Error) onError(err);
    return () => {};
  }
}

export async function saveUserProfile(uid: string, profile: Partial<UserProfile>): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload = cleanForFirestore({
      ...profile,
      uid,
      updatedAt: new Date().toISOString()
    });
    await setDoc(doc(db, 'users', uid), payload, { merge: true });
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }
}

export function subscribeUserSetting<T>(
  uid: string,
  settingId: string,
  onData: (data: T | null) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `users/${uid}/settings/${settingId}`;
  try {
    return onSnapshot(
      doc(db, 'users', uid, 'settings', settingId),
      (snap) => {
        onData(snap.exists() ? (snap.data() as T) : null);
      },
      (err) => {
        if (err.code === 'permission-denied') {
          logFirestoreError(err, OperationType.GET, path);
        }
        if (onError) onError(err);
      }
    );
  } catch (err) {
    if (onError && err instanceof Error) onError(err);
    return () => {};
  }
}

export async function saveUserSetting<T extends object>(
  uid: string,
  settingId: string,
  data: T
): Promise<void> {
  const path = `users/${uid}/settings/${settingId}`;
  try {
    const cleanData = cleanForFirestore({ ...data, userId: uid });
    await setDoc(doc(db, 'users', uid, 'settings', settingId), cleanData, { merge: true });
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }
}

// ==================== MULTI-TENANT FIRESTORE DATA ====================

/**
 * Recursively remove `undefined` fields and internal `_docId` metadata before writing to Firestore.
 */
export function cleanForFirestore<T>(data: T): any {
  if (data === undefined) {
    return null;
  }
  if (data === null || typeof data !== 'object') {
    return data;
  }
  if (Array.isArray(data)) {
    return data.map((item) => cleanForFirestore(item));
  }
  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(data as Record<string, any>)) {
    if (value !== undefined && key !== '_docId') {
      cleaned[key] = cleanForFirestore(value);
    }
  }
  return cleaned;
}

function buildTenantDocId(userId: string, id: number | string, existingDocId?: string): string {
  if (existingDocId) return existingDocId;
  return `${userId}_${String(id)}`;
}

/**
 * Multi-tenant realtime listener filtered strictly by where('userId', '==', userId)
 */
export function subscribeCollection<T>(
  collectionName: string,
  userId: string,
  onData: (items: T[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!userId) return () => {};
  try {
    const colRef = collection(db, collectionName);
    const q = query(colRef, where('userId', '==', userId));
    return onSnapshot(
      q,
      (snapshot) => {
        const items: T[] = [];
        snapshot.forEach((d) => {
          const raw = d.data() as any;
          const item: T = {
            ...raw,
            _docId: d.id,
            id: raw.id !== undefined && raw.id !== null ? raw.id : d.id
          };
          items.push(item);
        });
        onData(items);
      },
      (err) => {
        if (err.code === 'permission-denied') {
          logFirestoreError(err, OperationType.LIST, collectionName);
        } else {
          console.warn(`[Firebase] Listener notice on ${collectionName}:`, err.message);
        }
        if (onError) onError(err);
      }
    );
  } catch (err) {
    console.warn(`[Firebase] Failed to subscribe to ${collectionName}:`, err);
    if (onError && err instanceof Error) onError(err);
    return () => {};
  }
}

/**
 * Save / Update a single entity in Firestore with userId: currentUser.uid
 */
export async function saveEntityToCloud<T extends { id: number | string; _docId?: string }>(
  collectionName: string,
  item: T,
  userId: string
): Promise<void> {
  const docId = buildTenantDocId(userId, item.id, item._docId);
  const path = `${collectionName}/${docId}`;
  try {
    const docRef = doc(db, collectionName, docId);
    const cleanItem = cleanForFirestore({ ...item, userId });
    await setDoc(docRef, cleanItem, { merge: true });
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    console.error(`[Firebase] Error saving to ${collectionName}:`, err);
    throw err;
  }
}

/**
 * Delete an entity owned by current user from Firestore
 */
export async function deleteEntityFromCloud(
  collectionName: string,
  id: number | string,
  userId: string,
  docId?: string
): Promise<void> {
  const targetDocId = buildTenantDocId(userId, id, docId);
  const path = `${collectionName}/${targetDocId}`;
  try {
    await deleteDoc(doc(db, collectionName, targetDocId));
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    console.error(`[Firebase] Error deleting from ${collectionName}:`, err);
    throw err;
  }
}

/**
 * Specialized robust deletion for current user's production batches.
 */
export async function deleteProductionFromCloud(params: {
  id?: number | string;
  batch?: string;
  docId?: string;
  userId: string;
}): Promise<void> {
  const { userId } = params;
  if (!userId) return;
  const deletedDocIds = new Set<string>();

  if (params.docId) {
    try {
      await deleteDoc(doc(db, 'productions', String(params.docId)));
      deletedDocIds.add(String(params.docId));
    } catch (e) {
      console.warn('[Firebase] deleteDoc by docId notice:', e);
    }
  }

  if (params.id !== undefined && params.id !== null) {
    const tenantDocId = buildTenantDocId(userId, params.id);
    if (!deletedDocIds.has(tenantDocId)) {
      try {
        await deleteDoc(doc(db, 'productions', tenantDocId));
        deletedDocIds.add(tenantDocId);
      } catch (e) {
        console.warn('[Firebase] deleteDoc by tenantDocId notice:', e);
      }
    }
  }

  try {
    const q = query(collection(db, 'productions'), where('userId', '==', userId));
    const snapshot = await getDocs(q);
    const toDeleteRefs: any[] = [];

    snapshot.forEach((d) => {
      if (deletedDocIds.has(d.id)) return;
      const data = d.data();
      const matchDoc = params.docId && d.id === String(params.docId);
      const matchBatch = params.batch && (data.batch === params.batch || d.id === params.batch);
      const matchId =
        params.id !== undefined &&
        params.id !== null &&
        (data.id === params.id || String(data.id) === String(params.id));

      if (matchDoc || matchBatch || matchId) {
        toDeleteRefs.push(d.ref);
        deletedDocIds.add(d.id);
      }
    });

    if (toDeleteRefs.length > 0) {
      const batchOp = writeBatch(db);
      toDeleteRefs.forEach((ref) => batchOp.delete(ref));
      await batchOp.commit();
    }
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.DELETE, 'productions');
    }
    console.error('[Firebase] Error querying & deleting productions:', err);
  }
}

const activeSeeds = new Set<string>();

/**
 * Batch save items into Firestore for current user
 */
export async function seedCollectionIfEmpty<T extends { id: number | string; _docId?: string }>(
  collectionName: string,
  items: T[],
  userId: string,
  forceOverwrite = false
): Promise<void> {
  const seedKey = `${userId}_${collectionName}`;
  if (!userId || activeSeeds.has(seedKey)) return;
  activeSeeds.add(seedKey);
  try {
    if (!items || items.length === 0) return;
    const chunkSize = 400;
    for (let i = 0; i < items.length; i += chunkSize) {
      const chunk = items.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      chunk.forEach((item) => {
        const docId = buildTenantDocId(userId, item.id, item._docId);
        const docRef = doc(db, collectionName, docId);
        batch.set(docRef, cleanForFirestore({ ...item, userId }), { merge: !forceOverwrite });
      });
      await batch.commit();
    }
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.WRITE, collectionName);
    }
    console.warn(`[Firebase] Seed collection notice on ${collectionName}:`, err?.message || err);
  } finally {
    activeSeeds.delete(seedKey);
  }
}

/**
 * Clear a list of document IDs owned by current user from Firestore collection
 */
export async function clearCloudCollection(
  collectionName: string,
  ids: (number | string)[],
  userId: string
): Promise<void> {
  if (!userId || !ids || ids.length === 0) return;
  try {
    const chunkSize = 400;
    for (let i = 0; i < ids.length; i += chunkSize) {
      const chunk = ids.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      chunk.forEach((id) => {
        const docId = buildTenantDocId(userId, id);
        batch.delete(doc(db, collectionName, docId));
      });
      await batch.commit();
    }
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.DELETE, collectionName);
    }
    console.warn(`[Firebase] Clear collection notice on ${collectionName}:`, err?.message || err);
  }
}

/**
 * Clear all documents owned by current user in a collection
 */
export async function clearEntireCollection(collectionName: string, userId: string): Promise<void> {
  if (!userId) return;
  try {
    const q = query(collection(db, collectionName), where('userId', '==', userId));
    const snap = await getDocs(q);
    if (snap.empty) return;

    const docs = snap.docs;
    const chunkSize = 400;
    for (let i = 0; i < docs.length; i += chunkSize) {
      const chunk = docs.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      chunk.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.DELETE, collectionName);
    }
    console.warn(`[Firebase] Clear entire collection notice on ${collectionName}:`, err?.message || err);
    throw err;
  }
}

/**
 * Replace all documents owned by current user in a Firestore collection
 */
export async function replaceEntireCollection<T extends { id: number | string; _docId?: string }>(
  collectionName: string,
  items: T[],
  userId: string
): Promise<void> {
  if (!userId) return;
  try {
    await clearEntireCollection(collectionName, userId);
    if (!items || items.length === 0) return;

    const chunkSize = 400;
    for (let i = 0; i < items.length; i += chunkSize) {
      const chunk = items.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      chunk.forEach((item) => {
        const docId = buildTenantDocId(userId, item.id, item._docId);
        const docRef = doc(db, collectionName, docId);
        batch.set(docRef, cleanForFirestore({ ...item, userId }));
      });
      await batch.commit();
    }
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.WRITE, collectionName);
    }
    console.warn(`[Firebase] Replace entire collection notice on ${collectionName}:`, err?.message || err);
    throw err;
  }
}

// ==================== SUPER ADMIN / ADMIN PUSAT ====================

export const SUPER_ADMIN_EMAIL = 'asasorarasanusaabadi@gmail.com';

export function isSuperAdminUser(user?: Pick<User, 'email'> | null): boolean {
  if (!user || !user.email) return false;
  return user.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

export function isSuperAdminVerified(
  user?: Pick<User, 'email' | 'emailVerified'> | null
): boolean {
  return isSuperAdminUser(user) && Boolean(user?.emailVerified);
}

/**
 * Subscribe to all registered UMKM profiles in `/users` (Super Admin only).
 */
export function subscribeAllUMKMProfiles(
  onData: (profiles: UserProfile[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'users';
  try {
    return onSnapshot(
      collection(db, 'users'),
      (snapshot) => {
        const list: UserProfile[] = [];
        snapshot.forEach((d) => {
          const data = d.data() as UserProfile;
          list.push({
            ...data,
            uid: data.uid || d.id
          });
        });
        list.sort((a, b) => {
          const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return timeB - timeA;
        });
        onData(list);
      },
      (err) => {
        if (err.code === 'permission-denied') {
          logFirestoreError(err, OperationType.LIST, path);
        } else {
          console.warn('[Firebase] Super Admin users listener notice:', err.message);
        }
        if (onError) onError(err);
      }
    );
  } catch (err) {
    if (onError && err instanceof Error) onError(err);
    return () => {};
  }
}

/**
 * Fetch detailed company profile & read-only operational summary for one registered UMKM (Super Admin only).
 */
export async function fetchUMKMDetailSummary(uid: string): Promise<UMKMDetailSummary> {
  if (!uid) {
    throw new Error('UID UMKM tidak valid.');
  }
  try {
    const [profileSnap, productsSnap, ingredientsSnap, productionsSnap, salesSnap, auditsSnap] =
      await Promise.all([
        getDoc(doc(db, 'users', uid, 'settings', 'companyProfile')),
        getDocs(query(collection(db, 'products'), where('userId', '==', uid))),
        getDocs(query(collection(db, 'ingredients'), where('userId', '==', uid))),
        getDocs(query(collection(db, 'productions'), where('userId', '==', uid))),
        getDocs(query(collection(db, 'sales'), where('userId', '==', uid))),
        getDocs(query(collection(db, 'audits'), where('userId', '==', uid)))
      ]);

    const companyProfile = profileSnap.exists()
      ? (profileSnap.data() as CompanyProfile)
      : null;

    let ingredientsIssueCount = 0;
    ingredientsSnap.forEach((d) => {
      const ing = d.data() as Ingredient;
      if (ing.status !== 'Aman' || Number(ing.stock || 0) <= 3) {
        ingredientsIssueCount += 1;
      }
    });

    let lastProductionDate: string | undefined;
    productionsSnap.forEach((d) => {
      const pr = d.data() as ProductionBatch;
      if (pr.date && (!lastProductionDate || pr.date > lastProductionDate)) {
        lastProductionDate = pr.date;
      }
    });

    let totalRevenue = 0;
    let paidRevenue = 0;
    let lastSaleDate: string | undefined;
    salesSnap.forEach((d) => {
      const s = d.data() as Sale;
      const amt = Number(s.total_penjualan ?? s.total ?? 0);
      totalRevenue += amt;
      if ((!s.paymentStatus || s.paymentStatus === 'Lunas') && s.status_lunas !== 'retur') {
        paidRevenue += amt;
      }
      if (s.date && (!lastSaleDate || s.date > lastSaleDate)) {
        lastSaleDate = s.date;
      }
    });

    return {
      uid,
      companyProfile,
      productsCount: productsSnap.size,
      ingredientsCount: ingredientsSnap.size,
      ingredientsIssueCount,
      productionsCount: productionsSnap.size,
      salesCount: salesSnap.size,
      totalRevenue,
      paidRevenue,
      auditsCount: auditsSnap.size,
      lastSaleDate,
      lastProductionDate
    };
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.GET, `users/${uid}/summary`);
    }
    throw err;
  }
}

// ==================== SUBSCRIPTION, TRIAL & TOKEN VERIFICATION ====================

export const TRIAL_DAYS = 90;

export const DEFAULT_TOKEN_CONFIG: TokenConfig = {
  purchaseLink: 'https://minsora.id/token-aktivasi',
  paymentInstructions:
    'Silakan transfer sesuai paket pilihan ke rekening resmi Admin Pusat MinSora atau buka tautan pembelian token di atas, lalu unggah bukti pembayaran atau nomor referensi Anda pada formulir di bawah ini.',
  price30Days: 99000,
  price90Days: 249000,
  price365Days: 799000
};

export function addDaysToIso(baseDate: string | Date, days: number): string {
  const date = baseDate instanceof Date ? new Date(baseDate.getTime()) : new Date(baseDate);
  if (Number.isNaN(date.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + days);
    return fallback.toISOString();
  }
  date.setDate(date.getDate() + days);
  return date.toISOString();
}

export function getRemainingDaysInfo(expiredAt?: string): {
  remainingDays: number;
  overdueDays: number;
  isExpired: boolean;
} {
  if (!expiredAt) {
    return { remainingDays: TRIAL_DAYS, overdueDays: 0, isExpired: false };
  }
  const expMs = new Date(expiredAt).getTime();
  if (Number.isNaN(expMs)) {
    return { remainingDays: TRIAL_DAYS, overdueDays: 0, isExpired: false };
  }
  const diffMs = expMs - Date.now();
  if (diffMs <= 0) {
    const overdueDays = Math.max(0, Math.floor(Math.abs(diffMs) / (1000 * 60 * 60 * 24)));
    return { remainingDays: 0, overdueDays, isExpired: true };
  }
  const remainingDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return { remainingDays, overdueDays: 0, isExpired: false };
}

export function isValidHttpUrl(rawUrl?: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function resolveEffectiveSubscriptionStatus(
  profile: UserProfile | null,
  isAdmin: boolean
): SubscriptionStatus {
  if (isAdmin) return 'active';
  if (!profile) return 'trial';
  if (profile.subscriptionStatus === 'locked') return 'locked';
  if (profile.subscriptionStatus === 'pending_verification') return 'pending_verification';
  if (profile.expiredAt) {
    const expMs = new Date(profile.expiredAt).getTime();
    if (!Number.isNaN(expMs) && Date.now() > expMs) {
      return 'locked';
    }
  }
  return profile.subscriptionStatus || 'trial';
}

/**
 * Backfills registeredAt / expiredAt (+90 days trial) for legacy user profiles missing them.
 */
export async function ensureUserTrialMetadata(profile: UserProfile): Promise<void> {
  if (!profile?.uid || (profile.registeredAt && profile.expiredAt)) return;
  const baseDate = profile.createdAt || new Date().toISOString();
  const payload = cleanForFirestore({
    registeredAt: baseDate,
    expiredAt: addDaysToIso(baseDate, TRIAL_DAYS),
    subscriptionStatus: 'trial' as SubscriptionStatus,
    updatedAt: new Date().toISOString()
  });
  try {
    await setDoc(doc(db, 'users', profile.uid), payload, { merge: true });
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      logFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
    } else {
      console.warn('[Firebase] Trial metadata backfill notice:', err?.message || err);
    }
  }
}

/**
 * Automatically locks a user account when current date passes expiredAt.
 */
export async function lockExpiredUserAccount(uid: string): Promise<void> {
  if (!uid) return;
  const path = `users/${uid}`;
  try {
    await setDoc(
      doc(db, 'users', uid),
      cleanForFirestore({
        subscriptionStatus: 'locked' as SubscriptionStatus,
        updatedAt: new Date().toISOString()
      }),
      { merge: true }
    );
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      logFirestoreError(err, OperationType.UPDATE, path);
    } else {
      console.warn('[Firebase] Auto-lock notice:', err?.message || err);
    }
  }
}

/**
 * Submits user payment proof and switches status to pending_verification.
 */
export async function submitTokenPaymentProof(
  uid: string,
  params: {
    tokenPackage: TokenPackageId;
    paymentProofImage?: string;
    paymentReference?: string;
    paymentNotes?: string;
  }
): Promise<void> {
  if (!uid) throw new Error('UID pengguna tidak valid.');
  const path = `users/${uid}`;
  const nowIso = new Date().toISOString();
  try {
    await setDoc(
      doc(db, 'users', uid),
      cleanForFirestore({
        subscriptionStatus: 'pending_verification' as SubscriptionStatus,
        tokenPackage: params.tokenPackage,
        paymentProofImage: params.paymentProofImage || null,
        paymentReference: (params.paymentReference || '').trim(),
        paymentNotes: (params.paymentNotes || '').trim(),
        paymentSubmittedAt: nowIso,
        updatedAt: nowIso
      }),
      { merge: true }
    );
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    throw err;
  }
}

/**
 * Super Admin manually locks or unlocks a user account.
 * When unlocking an already-expired account, grants +30 days from today so it is not immediately auto-locked again.
 */
export async function adminSetUserLockStatus(
  uid: string,
  lock: boolean,
  profile?: Pick<UserProfile, 'expiredAt' | 'verifiedAt'>,
  adminEmail?: string
): Promise<void> {
  if (!uid) throw new Error('UID pengguna tidak valid.');
  const path = `users/${uid}`;
  const nowIso = new Date().toISOString();
  let updatePayload: Record<string, any>;

  if (lock) {
    updatePayload = {
      subscriptionStatus: 'locked' as SubscriptionStatus,
      updatedAt: nowIso
    };
  } else {
    const expMs = profile?.expiredAt ? new Date(profile.expiredAt).getTime() : 0;
    const needsExtension = !profile?.expiredAt || Number.isNaN(expMs) || expMs <= Date.now();
    updatePayload = {
      subscriptionStatus: (profile?.verifiedAt ? 'active' : 'trial') as SubscriptionStatus,
      updatedAt: nowIso
    };
    if (needsExtension) {
      updatePayload.subscriptionStatus = 'active';
      updatePayload.expiredAt = addDaysToIso(nowIso, 30);
      updatePayload.verifiedAt = nowIso;
      if (adminEmail) {
        updatePayload.verifiedBy = adminEmail;
      }
    }
  }

  try {
    await setDoc(doc(db, 'users', uid), cleanForFirestore(updatePayload), { merge: true });
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    throw err;
  }
}

/**
 * Super Admin verifies payment proof and extends expiredAt from TODAY by +30, +90, or +365 days.
 * Returns the computed ISO expiration date string.
 */
export async function adminVerifyAndExtendUser(
  uid: string,
  extraDays: 30 | 90 | 365,
  adminEmail: string
): Promise<string> {
  if (!uid) throw new Error('UID pengguna tidak valid.');
  const path = `users/${uid}`;
  const nowIso = new Date().toISOString();
  const newExpiredAt = addDaysToIso(nowIso, extraDays);

  try {
    await setDoc(
      doc(db, 'users', uid),
      cleanForFirestore({
        subscriptionStatus: 'active' as SubscriptionStatus,
        expiredAt: newExpiredAt,
        tokenPackage: String(extraDays) as TokenPackageId,
        verifiedAt: nowIso,
        verifiedBy: adminEmail,
        updatedAt: nowIso
      }),
      { merge: true }
    );
    return newExpiredAt;
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    throw err;
  }
}

export interface WelcomeToastPayload {
  email: string;
  expiredAt?: string;
  sent: boolean;
  skipped?: boolean;
  message: string;
}

export const WELCOME_TOAST_STORAGE_KEY = 'minsora_welcome_toast';

async function triggerWelcomeTrialNotification(profile: UserProfile): Promise<void> {
  let purchaseLink = DEFAULT_TOKEN_CONFIG.purchaseLink;
  try {
    const cfgSnap = await getDoc(doc(db, 'system_settings', 'tokenConfig'));
    if (cfgSnap.exists()) {
      const data = cfgSnap.data() as TokenConfig;
      if (data?.purchaseLink && isValidHttpUrl(data.purchaseLink)) {
        purchaseLink = data.purchaseLink.trim();
      }
    }
  } catch {
    // fallback to default purchase link
  }

  const res = await sendWelcomeTrialEmail(profile, purchaseLink);
  const payload: WelcomeToastPayload = {
    email: profile.email,
    expiredAt: profile.expiredAt,
    sent: res.sent,
    skipped: res.skipped,
    message: res.sent
      ? `Selamat datang! Detail masa aktif gratis 3 bulan (90 hari) telah dikirim ke ${profile.email}.`
      : `Akun aktif dengan masa gratis 3 bulan (90 hari). (${res.message})`
  };

  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem(WELCOME_TOAST_STORAGE_KEY, JSON.stringify(payload));
      window.dispatchEvent(new CustomEvent('minsora:welcome-toast', { detail: payload }));
    } catch {
      // ignore storage failure
    }
  }
}

/**
 * Realtime listener for global token purchase link & payment instructions (`/system_settings/tokenConfig`).
 */
export function subscribeTokenConfig(
  onData: (config: TokenConfig) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'system_settings/tokenConfig';
  try {
    return onSnapshot(
      doc(db, 'system_settings', 'tokenConfig'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as TokenConfig;
          onData({
            ...DEFAULT_TOKEN_CONFIG,
            ...data
          });
        } else {
          onData({ ...DEFAULT_TOKEN_CONFIG });
        }
      },
      (err) => {
        if (err.code === 'permission-denied') {
          logFirestoreError(err, OperationType.GET, path);
        } else {
          console.warn('[Firebase] Token config listener notice:', err.message);
        }
        onData({ ...DEFAULT_TOKEN_CONFIG });
        if (onError) onError(err);
      }
    );
  } catch (err) {
    onData({ ...DEFAULT_TOKEN_CONFIG });
    if (onError && err instanceof Error) onError(err);
    return () => {};
  }
}

/**
 * Super Admin saves global token purchase link & package pricing (`/system_settings/tokenConfig`).
 */
export async function saveTokenConfig(config: TokenConfig, adminEmail: string): Promise<void> {
  const path = 'system_settings/tokenConfig';
  const linkTrimmed = (config.purchaseLink || '').trim();
  if (!isValidHttpUrl(linkTrimmed)) {
    throw new Error('Link pembelian token wajib diawali dengan https:// atau http:// yang valid.');
  }
  try {
    await setDoc(
      doc(db, 'system_settings', 'tokenConfig'),
      cleanForFirestore({
        purchaseLink: linkTrimmed,
        paymentInstructions: (config.paymentInstructions || '').trim(),
        price30Days: Number(config.price30Days) || DEFAULT_TOKEN_CONFIG.price30Days,
        price90Days: Number(config.price90Days) || DEFAULT_TOKEN_CONFIG.price90Days,
        price365Days: Number(config.price365Days) || DEFAULT_TOKEN_CONFIG.price365Days,
        updatedAt: new Date().toISOString(),
        updatedBy: adminEmail
      }),
      { merge: true }
    );
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }
}


