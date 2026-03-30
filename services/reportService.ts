import { db, auth } from '@/lib/firebase';
import { collection, getDocs, query, where, orderBy, limit } from 'firebase/firestore';
import { getExpiredBatches } from './batchService';

enum OperationType {
  GET = 'get',
  LIST = 'list',
}

function handleFirestoreError(error: any, operationType: OperationType, path: string) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const getProfitLossReport = async (startDate: string, endDate: string, tenantId: string) => {
  const path = `tenants/${tenantId}/daily_stats`;
  try {
    const q = query(
      collection(db, path),
      where('date', '>=', startDate),
      where('date', '<=', endDate)
    );
    const snapshot = await getDocs(q);
    const stats = snapshot.docs.map(doc => doc.data());
    
    const totalSales = stats.reduce((sum, stat) => sum + (stat.totalSales || 0), 0);
    const totalProfit = stats.reduce((sum, stat) => sum + (stat.totalProfit || 0), 0);
    const invoiceCount = stats.reduce((sum, stat) => sum + (stat.invoiceCount || 0), 0);

    return { totalSales, totalProfit, invoiceCount, stats };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return { totalSales: 0, totalProfit: 0, invoiceCount: 0, stats: [] };
  }
};

export const getExpiredReport = async (tenantId: string) => {
  try {
    const batches = await getExpiredBatches(30, tenantId);
    const totalCost = batches.reduce((sum, batch) => sum + ((batch.purchasePrice || 0) * batch.quantity), 0);
    return { batches, totalCost };
  } catch (error) {
    console.error("Error in getExpiredReport:", error);
    return { batches: [], totalCost: 0 };
  }
};

export const getTopCustomers = async (tenantId: string, limitCount: number = 10) => {
  const path = `tenants/${tenantId}/customers`;
  try {
    const q = query(
      collection(db, path),
      orderBy('loyaltyPoints', 'desc'),
      limit(limitCount)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
};

export const getStaffPerformance = async (startDate: string, endDate: string, tenantId: string) => {
  const path = `tenants/${tenantId}/staff_daily_stats`;
  try {
    const q = query(
      collection(db, path),
      where('date', '>=', startDate),
      where('date', '<=', endDate)
    );
    const snapshot = await getDocs(q);
    const stats = snapshot.docs.map(doc => doc.data());
    
    const performance: Record<string, { name: string; totalSales: number; invoiceCount: number }> = {};
    
    stats.forEach(stat => {
      const pharmacistId = stat.pharmacistId || 'unknown';
      const pharmacistName = stat.pharmacistName || 'غير معروف';
      
      if (!performance[pharmacistId]) {
        performance[pharmacistId] = { name: pharmacistName, totalSales: 0, invoiceCount: 0 };
      }
      
      performance[pharmacistId].totalSales += stat.totalSales || 0;
      performance[pharmacistId].invoiceCount += stat.invoiceCount || 0;
    });
    
    return Object.values(performance).sort((a, b) => b.totalSales - a.totalSales);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
};

export const getSupplierDiscountReport = async (startDate: string, endDate: string, tenantId: string) => {
  const path = `tenants/${tenantId}/batches`;
  try {
    const q = query(
      collection(db, path),
      where('createdAt', '>=', startDate),
      where('createdAt', '<=', endDate)
    );
    const snapshot = await getDocs(q);
    const batches = snapshot.docs.map(doc => doc.data());
    
    const supplierDiscounts: Record<string, { name: string; totalDiscount: number }> = {};
    
    batches.forEach(batch => {
      const supplierId = batch.supplierId || 'unknown';
      const supplierName = batch.supplierName || 'غير معروف';
      const appliedDiscount = batch.appliedDiscount || 0;
      const quantity = batch.quantity || 0;
      const purchasePrice = batch.purchasePrice || 0;
      
      const totalDiscount = (purchasePrice * appliedDiscount / 100) * quantity;
      
      if (!supplierDiscounts[supplierId]) {
        supplierDiscounts[supplierId] = { name: supplierName, totalDiscount: 0 };
      }
      
      supplierDiscounts[supplierId].totalDiscount += totalDiscount;
    });
    
    return Object.values(supplierDiscounts).sort((a, b) => b.totalDiscount - a.totalDiscount);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
};
