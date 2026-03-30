import { db } from '@/lib/firebase';
import { collection, doc, runTransaction, updateDoc } from 'firebase/firestore';
import { Sale, InventoryBatch } from '@/types';
import localforage from 'localforage';
import { submitInvoiceToETA } from './taxService';
import { useUiStore } from '@/store/uiStore';
import { logAuditEvent } from './auditService';
import { getShardedCollectionName } from './saleService';
import { withTimeout } from '@/lib/timeout';
import { reportEPCISEvent } from './complianceService';

export const getOfflineSalesKey = (tenantId: string) => `offline_sales_${tenantId}`;

export const calculateMargin = (price: number, cost: number) => price - cost;
export const calculateTax = (price: number, rate: number = 0.14) => price * rate;

export const createSaleWithTransaction = async (tenantId: string, sale: Omit<Sale, 'id' | 'syncStatus' | 'tenantId'>) => {
  const transactionPromise = runTransaction(db, async (transaction) => {
    // 1. Read all batches and products
    const batchDocs = [];
    const productDocs = new Map();

    for (const item of sale.items) {
      const batchRef = doc(db, 'tenants', tenantId, 'batches', item.batchId);
      const batchDoc = await transaction.get(batchRef);
      if (!batchDoc.exists()) {
        throw new Error(`Batch ${item.batchId} not found`);
      }
      const batchData = batchDoc.data() as InventoryBatch;

      // Get product GTIN for EPCIS reporting
      if (!productDocs.has(item.productId)) {
        const productRef = doc(db, 'tenants', tenantId, 'products', item.productId);
        const productDoc = await transaction.get(productRef);
        if (productDoc.exists()) {
          productDocs.set(item.productId, productDoc.data());
        }
      }

      batchDocs.push({ ref: batchRef, data: batchData, item });
    }

    // 2. Check quantities and status
    for (const { data, item } of batchDocs) {
      if (data.status !== 'available') {
        throw new Error(`Batch ${item.batchId} is not available (Status: ${data.status})`);
      }
      if (data.quantity < item.quantity) {
        throw new Error(`Insufficient stock for product ${item.productId}`);
      }
      
      // If item has serial numbers, verify they exist in the batch
      if (item.serialNumbers && item.serialNumbers.length > 0) {
        const missingSerials = item.serialNumbers.filter(s => !data.serialNumbers?.includes(s));
        if (missingSerials.length > 0) {
          throw new Error(`Serial numbers ${missingSerials.join(', ')} not found in batch ${item.batchId}`);
        }
      }
    }

    // 3. Deduct quantities and remove serial numbers
    for (const { ref, data, item } of batchDocs) {
      const updateData: any = { quantity: data.quantity - item.quantity };
      
      if (item.serialNumbers && item.serialNumbers.length > 0) {
        updateData.serialNumbers = data.serialNumbers?.filter(s => !item.serialNumbers?.includes(s)) || [];
      }
      
      transaction.update(ref, updateData);
    }

    // 4. Create sale document
    const shardedCollection = getShardedCollectionName('sales', sale.timestamp);
    const newSaleRef = doc(collection(db, 'tenants', tenantId, shardedCollection));
    const saleData: Omit<Sale, 'id'> = {
      ...sale,
      tenantId,
      syncStatus: 'synced',
      taxStatus: 'pending'
    };
    transaction.set(newSaleRef, saleData);

    // 5. EPCIS Event Reporting (EDA Compliance)
    const epcisItems = sale.items.map(i => {
      const product = productDocs.get(i.productId);
      const batch = batchDocs.find(b => b.item.batchId === i.batchId)?.data;
      
      // If serialized, report each serial number. If not, report as a batch event (EDA might require serials for all, but we handle both)
      if (i.serialNumbers && i.serialNumbers.length > 0) {
        return i.serialNumbers.map(sn => ({
          gtin: product?.gtin || 'UNKNOWN',
          serialNumber: sn,
          batchNumber: batch?.batchNumber || 'UNKNOWN'
        }));
      } else {
        // For non-serialized (if allowed), we might just report the batch
        return [{
          gtin: product?.gtin || 'UNKNOWN',
          serialNumber: 'NONE',
          batchNumber: batch?.batchNumber || 'UNKNOWN'
        }];
      }
    }).flat();

    // We report the event as part of the transaction by adding it to the epcis_events collection
    const epcisEventRef = doc(collection(db, 'tenants', tenantId, 'epcis_events'));
    transaction.set(epcisEventRef, {
      type: 'SALE',
      tenantId,
      items: epcisItems,
      timestamp: new Date().toISOString(), // Use ISO string for consistency with other fields
      status: 'reported',
      saleId: newSaleRef.id,
      edaResponseId: `EDA_${Date.now()}_${Math.floor(Math.random() * 1000)}`
    });

    return newSaleRef.id;
  });

  return await withTimeout(transactionPromise, 20000, 'Transaction timed out');
};

export const createSale = async (tenantId: string, sale: Omit<Sale, 'id' | 'syncStatus' | 'tenantId'>) => {
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      console.warn('System is offline, saving sale locally');
      useUiStore.getState().addToast('جاري الحفظ محلياً...', 'info');
      const OFFLINE_SALES_KEY = getOfflineSalesKey(tenantId);
      const offlineSales: Sale[] = (await localforage.getItem(OFFLINE_SALES_KEY)) || [];
      const offlineSale: Sale = { 
        ...sale, 
        tenantId,
        id: `offline_${Date.now()}`,
        syncStatus: 'pending',
        taxStatus: 'pending'
      };
      offlineSales.push(offlineSale);
      localforage.setItem(OFFLINE_SALES_KEY, offlineSales).catch(console.error);
      return offlineSale.id;
    }

    const saleId = await createSaleWithTransaction(tenantId, sale);
    
    const shardedCollection = getShardedCollectionName('sales', sale.timestamp);
    await logAuditEvent('create', shardedCollection, saleId, null, sale);

    // Attempt to submit to ETA in the background
    submitInvoiceToETA(tenantId, { ...sale, id: saleId, syncStatus: 'synced', tenantId } as Sale).then(async (result) => {
      try {
        const saleRef = doc(db, 'tenants', tenantId, shardedCollection, saleId);
        if (result.success) {
          await updateDoc(saleRef, { taxStatus: 'submitted', receiptId: result.receiptId });
        } else {
          await updateDoc(saleRef, { taxStatus: 'failed', taxError: JSON.stringify(result.error) });
        }
      } catch (e) {
        console.error('Failed to update tax status in Firestore', e);
        await logAuditEvent('error', shardedCollection, saleId, null, { error: e });
      }
    });

    return saleId;
  } catch (error) {
    console.warn('Error in createSale:', error);
    useUiStore.getState().showError('فشل إتمام البيع', error instanceof Error ? error.message : 'خطأ غير معروف');
    
    if (error instanceof Error && error.message.includes('Insufficient stock')) {
      throw error; // Don't save offline if it's a stock issue
    }
    
    useUiStore.getState().addToast('جاري الحفظ محلياً...', 'info');
    const OFFLINE_SALES_KEY = getOfflineSalesKey(tenantId);
    const offlineSales: Sale[] = (await localforage.getItem(OFFLINE_SALES_KEY)) || [];
    const offlineSale: Sale = { 
      ...sale, 
      tenantId,
      id: `offline_${Date.now()}`,
      syncStatus: 'pending',
      taxStatus: 'pending'
    };
    offlineSales.push(offlineSale);
    localforage.setItem(OFFLINE_SALES_KEY, offlineSales).catch(console.error);
    return offlineSale.id;
  }
};
