import { Sale } from '@/types';
import { submitInvoice } from './etaService';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, doc, updateDoc, getDoc } from 'firebase/firestore';
import { getShardedCollectionName } from './saleService';
import { getETACredentials } from './settingsService';
import { retry } from '@/lib/retry';

export const submitInvoiceToETA = async (tenantId: string, sale: Sale) => {
  console.log('Submitting invoice to ETA via etaService...', sale.id, 'for tenant:', tenantId);
  
  const operation = async () => {
    const credentials = await getETACredentials(tenantId);
    if (!credentials) {
      console.error('ETA credentials not found for tenant:', tenantId);
      throw new Error('ETA credentials not configured');
    }

    // Transform Sale to Invoice format expected by ETA service
    const invoice = {
      id: sale.id,
      date: sale.timestamp,
      totalAmount: sale.total,
      items: sale.items.map(item => ({
        productId: item.productId,
        name: (item as any).name || item.productId,
        price: item.price,
        quantity: item.quantity,
        barcode: (item as any).barcode || '1000000000000' // Default barcode if missing
      })),
      customerName: (sale as any).customerName
    };

    const result = await submitInvoice(tenantId, invoice as any);
    
    if (result.accepted) {
      return { success: true, receiptId: result.uuid || `ETA-${Date.now()}` };
    } else {
      console.error('ETA Submission failed:', result.errors);
      throw new Error(JSON.stringify(result.errors));
    }
  };

  try {
    return await retry(operation, { maxAttempts: 3, initialDelay: 2000 });
  } catch (error) {
    console.error('Error in submitInvoiceToETA after retries:', error);
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
};

export const getFailedTaxInvoices = async (tenantId: string): Promise<Sale[]> => {
  try {
    // This is tricky because of sharding. For now, we'll just check the current month's shard.
    const shardedCollection = getShardedCollectionName('sales');
    const salesRef = collection(db, 'tenants', tenantId, shardedCollection);
    const q = query(salesRef, where('taxStatus', '==', 'failed'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Sale));
  } catch (error) {
    console.error('Error fetching failed tax invoices:', error);
    return [];
  }
};

export const retryFailedTaxInvoice = async (tenantId: string, saleId: string, timestamp: string) => {
  try {
    const shardedCollection = getShardedCollectionName('sales', timestamp);
    const saleRef = doc(db, 'tenants', tenantId, shardedCollection, saleId);
    const saleDoc = await getDoc(saleRef);
    if (!saleDoc.exists()) return { success: false, error: 'Sale not found' };

    const sale = { id: saleDoc.id, ...saleDoc.data() } as Sale;
    const result = await submitInvoiceToETA(tenantId, sale);

    if (result.success) {
      await updateDoc(saleRef, { taxStatus: 'submitted', receiptId: result.receiptId, taxError: null });
      return { success: true };
    } else {
      await updateDoc(saleRef, { taxStatus: 'failed', taxError: JSON.stringify(result.error) });
      return { success: false, error: result.error };
    }
  } catch (error) {
    console.error('Error retrying tax invoice:', error);
    return { success: false, error };
  }
};
