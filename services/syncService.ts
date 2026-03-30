import { db } from '@/lib/firebase';
import { collection, doc, runTransaction, updateDoc } from 'firebase/firestore';
import { Sale } from '@/types';
import localforage from 'localforage';
import { submitInvoiceToETA } from './taxService';
import { useUiStore } from '@/store/uiStore';
import { getShardedCollectionName } from './saleService';
import { withTimeout } from '@/lib/timeout';

const getOfflineSalesKey = (tenantId: string) => `offline_sales_${tenantId}`;

export const syncOfflineSales = async (tenantId: string) => {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const OFFLINE_SALES_KEY = getOfflineSalesKey(tenantId);
  const offlineSales: Sale[] = (await localforage.getItem(OFFLINE_SALES_KEY)) || [];
  if (offlineSales.length === 0) return;

  const pendingSales = offlineSales.filter(sale => sale.syncStatus !== 'failed_manual_review' && sale.syncStatus !== 'synced');
  const otherSales = offlineSales.filter(sale => sale.syncStatus === 'failed_manual_review' || sale.syncStatus === 'synced');
  
  if (pendingSales.length === 0) return;

  const { addToast, setLoadingProgress } = useUiStore.getState();
  addToast('جاري مزامنة الفواتير المعلقة...', 'info');
  setLoadingProgress(0);

  const remainingOffline: Sale[] = [...otherSales];
  let completedCount = 0;

  const syncPromises = pendingSales.map(async (sale) => {
    try {
      let newSaleId = '';
      const transactionPromise = runTransaction(db, async (transaction) => {
        const batchDocs = [];
        for (const item of sale.items) {
          const batchRef = doc(db, 'tenants', tenantId, 'batches', item.batchId);
          const batchDoc = await transaction.get(batchRef);
          if (!batchDoc.exists()) {
            throw new Error(`Batch ${item.batchId} not found`);
          }
          batchDocs.push({ ref: batchRef, data: batchDoc.data(), item });
        }

        for (const { data, item } of batchDocs) {
          if (!sale.skipStockCheck && data.quantity < item.quantity) {
            throw new Error(`Insufficient stock for product ${item.productId}`);
          }
        }

        for (const { ref, data, item } of batchDocs) {
          transaction.update(ref, { 
            quantity: data.quantity - item.quantity,
            version: (data.version || 0) + 1
          });
        }

        const shardedCollection = getShardedCollectionName('sales', sale.timestamp);
        const newSaleRef = doc(collection(db, 'tenants', tenantId, shardedCollection));
        newSaleId = newSaleRef.id;
        const { id, ...saleData } = sale;
        transaction.set(newSaleRef, {
          ...saleData,
          tenantId,
          syncStatus: 'synced',
          taxStatus: 'pending'
        });
      });

      await withTimeout(transactionPromise, 20000, 'Transaction timed out');

      submitInvoiceToETA({ ...sale, id: newSaleId, tenantId, syncStatus: 'synced' } as Sale, tenantId).then(async (result) => {
        try {
          const shardedCollection = getShardedCollectionName('sales', sale.timestamp);
          const saleRef = doc(db, 'tenants', tenantId, shardedCollection, newSaleId);
          if (result.success) {
            await updateDoc(saleRef, { taxStatus: 'submitted', receiptId: result.receiptId });
          } else {
            await updateDoc(saleRef, { taxStatus: 'failed', taxError: JSON.stringify(result.error) });
          }
        } catch (e) {
          console.error('Failed to update tax status in Firestore', e);
        }
      });

      completedCount++;
      setLoadingProgress(Math.round((completedCount / pendingSales.length) * 100));
      return { success: true, id: sale.id };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.warn('Failed to sync offline sale:', sale.id, errorMessage);
      
      const syncAttempts = (sale.syncAttempts || 0) + 1;
      const syncStatus = syncAttempts >= 3 ? 'failed_manual_review' : 'failed';

      remainingOffline.push({
        ...sale,
        syncStatus,
        syncAttempts,
        syncError: errorMessage
      });
      completedCount++;
      setLoadingProgress(Math.round((completedCount / pendingSales.length) * 100));
      return { success: false, id: sale.id, error };
    }
  });

  await Promise.allSettled(syncPromises);
  
  await localforage.setItem(OFFLINE_SALES_KEY, remainingOffline);
  setLoadingProgress(null);
  
  if (pendingSales.every(sale => remainingOffline.find(s => s.id === sale.id)?.syncStatus !== 'failed')) {
    addToast('تمت المزامنة بنجاح', 'success');
  } else {
    addToast(`تمت المزامنة مع وجود أخطاء`, 'warning');
  }
};

export const getPendingInvoicesCount = async (tenantId: string): Promise<number> => {
  const OFFLINE_SALES_KEY = getOfflineSalesKey(tenantId);
  const offlineSales: Sale[] = (await localforage.getItem(OFFLINE_SALES_KEY)) || [];
  return offlineSales.length;
};

export const getManualReviewSales = async (tenantId: string): Promise<Sale[]> => {
  const OFFLINE_SALES_KEY = getOfflineSalesKey(tenantId);
  const offlineSales: Sale[] = (await localforage.getItem(OFFLINE_SALES_KEY)) || [];
  return offlineSales.filter(sale => sale.syncStatus === 'failed_manual_review');
};

export const resolveConflict = async (saleId: string, tenantId: string, action: 'force' | 'cancel') => {
  const OFFLINE_SALES_KEY = getOfflineSalesKey(tenantId);
  const offlineSales: Sale[] = (await localforage.getItem(OFFLINE_SALES_KEY)) || [];
  
  if (action === 'cancel') {
    const updatedSales = offlineSales.filter(sale => sale.id !== saleId);
    await localforage.setItem(OFFLINE_SALES_KEY, updatedSales);
    return;
  }

  if (action === 'force') {
    // Mark as pending but add a flag to skip stock check
    const updatedSales = offlineSales.map(sale => 
      sale.id === saleId ? { ...sale, syncStatus: 'pending' as const, skipStockCheck: true } : sale
    );
    await localforage.setItem(OFFLINE_SALES_KEY, updatedSales);
    await syncOfflineSales(tenantId);
  }
};

export const retryFailedSale = async (saleId: string, tenantId: string) => {
  const OFFLINE_SALES_KEY = getOfflineSalesKey(tenantId);
  const offlineSales: Sale[] = (await localforage.getItem(OFFLINE_SALES_KEY)) || [];
  const updatedSales = offlineSales.map(sale => 
    sale.id === saleId ? { ...sale, syncStatus: 'pending' as const } : sale
  );
  await localforage.setItem(OFFLINE_SALES_KEY, updatedSales);
  await syncOfflineSales(tenantId);
};

export const cleanupOldData = async (tenantId: string) => {
  try {
    const OFFLINE_SALES_KEY = getOfflineSalesKey(tenantId);
    const offlineSales: Sale[] = (await localforage.getItem(OFFLINE_SALES_KEY)) || [];
    const now = Date.now();
    const oneYearMs = 365 * 24 * 60 * 60 * 1000;
    
    const filteredSales = offlineSales.filter(sale => {
      // Remove synced sales older than 1 year
      if (sale.syncStatus === 'synced' && (now - new Date(sale.timestamp).getTime() > oneYearMs)) {
        return false;
      }
      return true;
    });
    
    await localforage.setItem(OFFLINE_SALES_KEY, filteredSales);
    
    // Also cleanup old carts if they exist
    const savedCarts: any[] = (await localforage.getItem(`saved_carts_${tenantId}`)) || [];
    const filteredCarts = savedCarts.filter(cart => (now - cart.timestamp < 7 * 24 * 60 * 60 * 1000)); // Keep for 7 days
    await localforage.setItem(`saved_carts_${tenantId}`, filteredCarts);
    
    console.log('Old data cleaned up successfully');
  } catch (error) {
    console.error('Failed to cleanup old data', error);
  }
};

export const clearCache = async () => {
  try {
    await localforage.clear();
    console.log('Cache cleared successfully');
    return true;
  } catch (error) {
    console.error('Failed to clear cache', error);
    throw error;
  }
};

export const getStorageUsage = async () => {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      return {
        usage: estimate.usage || 0,
        quota: estimate.quota || 0,
        percentage: estimate.quota ? ((estimate.usage || 0) / estimate.quota) * 100 : 0
      };
    } catch (error) {
      console.error('Error estimating storage:', error);
    }
  }
  return { usage: 0, quota: 0, percentage: 0 };
};
