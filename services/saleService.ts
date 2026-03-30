import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, getDocsFromCache, getDocsFromServer, orderBy, limit, startAfter, QueryDocumentSnapshot, DocumentData } from 'firebase/firestore';
import { Sale } from '@/types';
import { withTimeoutFallback } from '@/lib/timeout';

export const getShardedCollectionName = (baseName: string, timestamp: Date | number = new Date()) => {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${baseName}_${year}_${month}`;
};

export const getSalesByRange = async (tenantId: string, startDate: Date, endDate: Date, pageSize: number = 100, lastDoc?: QueryDocumentSnapshot<DocumentData>) => {
  // This is complex because of sharding. We need to query all relevant shards.
  const shards = [];
  let current = new Date(startDate);
  while (current <= endDate) {
    shards.push(getShardedCollectionName('sales', current));
    current.setMonth(current.getMonth() + 1);
  }
  // Ensure unique shards
  const uniqueShards = Array.from(new Set(shards));
  
  const allSales: Sale[] = [];
  for (const shard of uniqueShards) {
    const salesRef = collection(db, 'tenants', tenantId, shard);
    let q = query(
      salesRef, 
      where('timestamp', '>=', startDate.toISOString()),
      where('timestamp', '<=', endDate.toISOString()),
      limit(pageSize)
    );
    
    if (lastDoc) {
       // Note: startAfter with sharding is tricky if lastDoc is from a different shard.
       // For now, we'll assume simple pagination within shards or just limit.
       q = query(q, startAfter(lastDoc));
    }

    const fetchFromCache = () => getDocsFromCache(q);
    const fetchFromServer = () => getDocsFromServer(q);

    try {
      const snapshot = await withTimeoutFallback(fetchFromCache(), fetchFromServer, 15000);
      snapshot.docs.forEach(doc => allSales.push({ id: doc.id, ...doc.data() } as Sale));
    } catch (e) {
      const snapshot = await fetchFromServer();
      snapshot.docs.forEach(doc => allSales.push({ id: doc.id, ...doc.data() } as Sale));
    }
  }
  
  return allSales.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
};

export const getDailySalesSummary = async (tenantId: string, days: number = 7) => {
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(endDate.getDate() - days);
  
  const sales = await getSalesByRange(tenantId, startDate, endDate);
  
  const summary: Record<string, { total: number, count: number }> = {};
  sales.forEach(sale => {
    const date = sale.timestamp.split('T')[0];
    if (!summary[date]) summary[date] = { total: 0, count: 0 };
    summary[date].total += sale.total;
    summary[date].count += 1;
  });
  
  return Object.entries(summary).map(([date, data]) => ({
    date,
    ...data
  })).sort((a, b) => a.date.localeCompare(b.date));
};
