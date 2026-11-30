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
import { UserProfile } from './types';
import { createInitialCompanyProfile, INITIAL_CASH_SETTINGS } from './data/initialData';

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

  const profile: UserProfile = {
    uid: user.uid,
    email,
    ownerName,
    businessName,
    role: 'Pemilik Usaha / Admin',
    createdAt: new Date().toISOString()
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
      const profile: UserProfile = {
        uid: user.uid,
        email: user.email || '',
        ownerName,
        businessName,
        role: 'Pemilik Usaha / Admin',
        createdAt: new Date().toISOString()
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
