import { collection, query, where, getDocs, writeBatch, limit, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { logAuditEvent } from '@/services/auditService';

/**
 * Archives sales older than the specified number of months.
 * Moves them from 'sales' to 'archived_sales' collection.
 */
export const archiveOldSales = async (tenantId: string, monthsOld: number = 24) => {
  const cutoffDate = new Date();
  cutoffDate.setMonth(cutoffDate.getMonth() - monthsOld);
  const cutoffTimestamp = Timestamp.fromDate(cutoffDate);

  console.log(`[Archiving] Starting archive for tenant ${tenantId}, sales older than ${cutoffDate.toISOString()}`);

  let totalArchived = 0;
  let hasMore = true;
  const BATCH_SIZE = 400;

  while (hasMore) {
    const salesRef = collection(db, 'tenants', tenantId, 'sales');
    const q = query(
      salesRef,
      where('timestamp', '<', cutoffTimestamp),
      limit(BATCH_SIZE)
    );

    const snapshot = await getDocs(q);
    if (snapshot.empty) {
      hasMore = false;
      break;
    }

    const batch = writeBatch(db);
    const archivedRef = collection(db, 'tenants', tenantId, 'archived_sales');

    snapshot.docs.forEach((doc) => {
      const data = doc.data();
      const newDocRef = doc(archivedRef, doc.id);
      batch.set(newDocRef, { ...data, archivedAt: serverTimestamp() });
      batch.delete(doc.ref);
    });

    await batch.commit();
    totalArchived += snapshot.size;
    console.log(`[Archiving] Archived ${totalArchived} sales so far...`);

    if (snapshot.size < BATCH_SIZE) {
      hasMore = false;
    }
  }

  await logAuditEvent('archive', 'sales', 'archive_old_sales', null, { 
    tenantId, 
    count: totalArchived, 
    cutoffDate: cutoffDate.toISOString() 
  });

  return totalArchived;
};
