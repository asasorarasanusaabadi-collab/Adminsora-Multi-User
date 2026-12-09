import {
  doc,
  getDoc,
  increment,
  serverTimestamp,
  writeBatch
} from 'firebase/firestore';
import {
  OperationType,
  cleanForFirestore,
  db,
  logFirestoreError
} from '../firebase';
import {
  POSSyncOutboxItem,
  POSTransaction
} from '../types/pos';
import {
  getAllFromStore,
  getPendingAndRetryOutboxItems,
  isOriginTxSynced,
  putManyToStore,
  putOutboxItems
} from './posDb';

const MAX_BATCH_SIZE = 15;
const MAX_RETRY_ATTEMPTS = 8;

/**
 * Catatan Composite Index Firestore yang dibutuhkan pada koleksi `sales` (Penjualan):
 * 1. Query modul Penjualan & Laporan Laba Rugi lintas-outlet berdasarkan tenant + periode:
 *    - Collection: `sales`
 *    - Fields: `tenant_id` (ASC), `tanggal_transaksi` (DESC)
 * 2. Query default MinSora ERP milik user + urutan tanggal transaksi terbaru:
 *    - Collection: `sales`
 *    - Fields: `userId` (ASC), `tanggal_transaksi` (DESC)
 */
export const POS_OUTBOX_FIRESTORE_INDEXES = [
  {
    collectionGroup: 'sales',
    queryScope: 'COLLECTION',
    fields: [
      { fieldPath: 'tenant_id', order: 'ASCENDING' },
      { fieldPath: 'tanggal_transaksi', order: 'DESCENDING' }
    ]
  },
  {
    collectionGroup: 'sales',
    queryScope: 'COLLECTION',
    fields: [
      { fieldPath: 'userId', order: 'ASCENDING' },
      { fieldPath: 'tanggal_transaksi', order: 'DESCENDING' }
    ]
  }
] as const;

let isFlushing = false;

export function isOutboxFlushing(): boolean {
  return isFlushing;
}

export function deterministicNumericSaleId(posTxId: string, isReturn: boolean): number {
  const input = isReturn ? `${posTxId}_RET` : posTxId;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const positive31Bit = (hash >>> 1) || 1;
  return positive31Bit;
}

function computeNextRetryIso(nextRetryCount: number): string {
  const backoffMs = Math.min(30 * 60 * 1000, Math.pow(2, Math.min(nextRetryCount, 6)) * 5000);
  return new Date(Date.now() + backoffMs).toISOString();
}

export interface OutboxFlushResult {
  skipped: boolean;
  reason?: 'LOCKED' | 'OFFLINE' | 'AUTH_REQUIRED' | 'EMPTY';
  syncedIds: string[];
  heldReturnIds: string[];
  failedIds: string[];
  errorMessage?: string;
}

export interface SyncOutboxOptions {
  authUid?: string;
  syncCentralStock?: boolean;
  targetPosTxIds?: string[];
}

/**
 * Flush maksimal 15 item `pending` (atau `failed` yang siap retry) dari `sync_outbox`
 * ke koleksi Firestore `sales` secara idempoten dengan `writeBatch`.
 */
export async function syncOutboxToFirestore(
  options: SyncOutboxOptions = {}
): Promise<OutboxFlushResult> {
  const { authUid, syncCentralStock = false, targetPosTxIds } = options;

  if (isFlushing) {
    return {
      skipped: true,
      reason: 'LOCKED',
      syncedIds: [],
      heldReturnIds: [],
      failedIds: []
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      skipped: true,
      reason: 'OFFLINE',
      syncedIds: [],
      heldReturnIds: [],
      failedIds: []
    };
  }

  if (!authUid) {
    return {
      skipped: true,
      reason: 'AUTH_REQUIRED',
      syncedIds: [],
      heldReturnIds: [],
      failedIds: []
    };
  }

  isFlushing = true;

  try {
    const targetSet =
      targetPosTxIds && targetPosTxIds.length > 0 ? new Set(targetPosTxIds) : undefined;
    const candidates = await getPendingAndRetryOutboxItems(MAX_BATCH_SIZE, targetSet);

    if (candidates.length === 0) {
      return {
        skipped: true,
        reason: 'EMPTY',
        syncedIds: [],
        heldReturnIds: [],
        failedIds: []
      };
    }

    const readyToSend: POSSyncOutboxItem[] = [];
    const heldReturnIds: string[] = [];

    for (const item of candidates) {
      if (item.event_type === 'RETURN' && item.origin_pos_tx_id) {
        const originSynced = await isOriginTxSynced(item.origin_pos_tx_id);
        if (!originSynced) {
          heldReturnIds.push(item.pos_tx_id);
          continue;
        }
      }
      readyToSend.push(item);
    }

    if (readyToSend.length === 0) {
      return {
        skipped: false,
        syncedIds: [],
        heldReturnIds,
        failedIds: []
      };
    }

    // Agregasi pemotongan/pengembalian stok produk pusat (opsional, hanya dari jalur ini)
    const centralStockDeltas = new Map<string, number>();
    if (syncCentralStock) {
      for (const item of readyToSend) {
        const isReturn = item.event_type === 'RETURN';
        for (const line of item.payload.items || []) {
          const resolvedDocId =
            line.erp_doc_id ||
            (line.erp_product_id !== undefined && line.erp_product_id !== null
              ? `${authUid}_${line.erp_product_id}`
              : '');
          if (!resolvedDocId) continue;
          const absQty = Math.abs(Number(line.qty) || 0);
          if (absQty <= 0) continue;
          const delta = isReturn ? absQty : -absQty;
          centralStockDeltas.set(resolvedDocId, (centralStockDeltas.get(resolvedDocId) || 0) + delta);
        }
      }
    }

    // Verifikasi dokumen produk pusat ada agar batch tidak gagal bila ada produk khusus POS
    const existingCentralProductIds = new Set<string>();
    if (syncCentralStock && centralStockDeltas.size > 0) {
      await Promise.all(
        Array.from(centralStockDeltas.keys()).map(async (prodDocId) => {
          try {
            const snap = await getDoc(doc(db, 'products', prodDocId));
            if (snap.exists() && snap.data()?.userId === authUid) {
              existingCentralProductIds.add(prodDocId);
            }
          } catch {
            // Abaikan produk pusat yang tidak dapat diakses agar transaksi penjualan tetap terkirim
          }
        })
      );
    }

    const batch = writeBatch(db);

    for (const item of readyToSend) {
      const p = item.payload;
      const isReturn = item.event_type === 'RETURN';
      const firestoreDocId = isReturn ? `${item.pos_tx_id}_RET` : item.pos_tx_id;
      const saleRef = doc(db, 'sales', firestoreDocId);

      const totalPenjualan = Number(p.net_total) || 0;
      const totalHpp = Number(p.total_hpp) || 0;
      const labaKotor = totalPenjualan - totalHpp;
      const totalQtySigned = (p.items || []).reduce((sum, li) => {
        const q = Math.abs(Number(li.qty) || 0);
        return sum + (isReturn ? -q : q);
      }, 0);

      const productSummary =
        (p.items || [])
          .map((li) => `${li.name} (${Math.abs(li.qty)})`)
          .join(', ')
          .slice(0, 190) || (isReturn ? 'Retur Kasir Minsora' : 'Penjualan Kasir Minsora');

      const salePayloadBase = cleanForFirestore({
        id: deterministicNumericSaleId(item.pos_tx_id, isReturn),
        userId: authUid,
        date: (p.tanggal_transaksi || item.created_at).slice(0, 10),
        productId: 0,
        productName: isReturn ? `[RETUR] ${productSummary}`.slice(0, 198) : productSummary,
        qty: totalQtySigned,
        price: totalPenjualan,
        total: totalPenjualan,
        buyer: (p.customer_name || 'Pelanggan Umum').slice(0, 190),
        invoiceNo: (p.no_struk || item.pos_tx_id).slice(0, 78),
        paymentStatus: isReturn ? 'Retur' : 'Lunas',
        paymentMethod: p.metode_bayar,
        items: (p.items || []).slice(0, 200).map((li) => ({
          id: li.product_id,
          product_id: li.product_id,
          sku: li.sku,
          name: li.name,
          qty: li.qty,
          unit_price: li.unit_price,
          unit_hpp: li.unit_hpp,
          price: li.price,
          subtotal: li.subtotal
        })),
        notes: `${isReturn ? 'Retur ' : ''}Kasir Minsora • ${p.no_struk}`.slice(0, 950),
        external_ref: item.pos_tx_id,
        origin_pos_tx_id: item.origin_pos_tx_id ?? null,
        event_type: item.event_type,
        source: 'KASIR_MINSORA',
        tenant_id: p.tenant_id,
        outlet_id: p.outlet_id,
        shift_id: p.shift_id ?? null,
        nomor_invoice: (p.no_struk || '').slice(0, 78),
        tanggal_transaksi: p.tanggal_transaksi,
        pelanggan_id: p.customer_id ?? null,
        gross_total: Number(p.gross_total) || 0,
        discount_total: Number(p.discount_total) || 0,
        points_redeemed_rp: Number(p.points_redeemed_rp) || 0,
        tax_total: Number(p.tax_total) || 0,
        total_penjualan: totalPenjualan,
        total_hpp: totalHpp,
        laba_kotor: labaKotor,
        metode_bayar: p.metode_bayar,
        status_lunas: isReturn ? 'retur' : 'lunas'
      });

      batch.set(
        saleRef,
        {
          ...salePayloadBase,
          synced_at: serverTimestamp()
        },
        { merge: true }
      );
    }

    if (syncCentralStock) {
      for (const [prodDocId, delta] of centralStockDeltas.entries()) {
        if (delta === 0 || !existingCentralProductIds.has(prodDocId)) continue;
        batch.update(doc(db, 'products', prodDocId), {
          stock: increment(delta)
        });
      }
    }

    try {
      await batch.commit();
    } catch (err: any) {
      const code = err?.code || '';
      const errMsg = err instanceof Error ? err.message : String(err);
      if (code === 'permission-denied') {
        logFirestoreError(err, OperationType.WRITE, 'sales');
      }

      const updatedFailed: POSSyncOutboxItem[] = readyToSend.map((item) => {
        const nextRetry = (item.retry_count || 0) + 1;
        return {
          ...item,
          sync_status: 'failed',
          retry_count: nextRetry >= MAX_RETRY_ATTEMPTS ? MAX_RETRY_ATTEMPTS : nextRetry,
          last_error: errMsg.slice(0, 400),
          next_retry_at: computeNextRetryIso(nextRetry)
        };
      });
      await putOutboxItems(updatedFailed);

      return {
        skipped: false,
        syncedIds: [],
        heldReturnIds,
        failedIds: readyToSend.map((i) => i.pos_tx_id),
        errorMessage: errMsg
      };
    }

    // Sukses commit ke Firestore -> tandai synced di sync_outbox (JANGAN dihapus agar validasi retur tetap jalan)
    const nowIso = new Date().toISOString();
    const syncedItems: POSSyncOutboxItem[] = readyToSend.map((item) => ({
      ...item,
      sync_status: 'synced',
      last_error: null,
      synced_at: nowIso,
      next_retry_at: null
    }));
    await putOutboxItems(syncedItems);

    // Sinkronkan status syncedToServer pada tabel transactions lokal
    const syncedOriginIds = new Set(
      readyToSend.map((item) => item.origin_pos_tx_id || item.pos_tx_id)
    );
    const localTxs = await getAllFromStore<POSTransaction>('transactions');
    const txsToMark = localTxs
      .filter(
        (tx) =>
          !tx.syncedToServer &&
          (syncedOriginIds.has(tx.pos_tx_id || tx.id) || syncedOriginIds.has(tx.id))
      )
      .map((tx) => ({ ...tx, syncedToServer: true }));

    if (txsToMark.length > 0) {
      await putManyToStore('transactions', txsToMark);
    }

    const syncedIds = readyToSend.map((i) => i.pos_tx_id);

    // Jika ada RETURN yang tertahan karena SALE-nya baru saja tersinkron di batch ini, lanjutkan sekali lagi
    let extraSyncedIds: string[] = [];
    if (heldReturnIds.length > 0) {
      isFlushing = false;
      const followUp = await syncOutboxToFirestore({
        authUid,
        syncCentralStock,
        targetPosTxIds: heldReturnIds
      });
      extraSyncedIds = followUp.syncedIds;
      const stillHeld = followUp.heldReturnIds;
      return {
        skipped: false,
        syncedIds: [...syncedIds, ...extraSyncedIds],
        heldReturnIds: stillHeld,
        failedIds: followUp.failedIds,
        errorMessage: followUp.errorMessage
      };
    }

    return {
      skipped: false,
      syncedIds,
      heldReturnIds: [],
      failedIds: []
    };
  } finally {
    isFlushing = false;
  }
}
