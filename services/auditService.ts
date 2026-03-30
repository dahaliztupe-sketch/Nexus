import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, doc, getDoc, query, orderBy, limit, startAfter, getDocs, getDocsFromCache, getDocsFromServer } from 'firebase/firestore';
import { auth } from '@/lib/firebase';
import { getShardedCollectionName } from './saleService';
import { withTimeoutFallback } from '@/lib/timeout';

export const logAuditEvent = async (
  action: 'create' | 'update' | 'delete',
  collectionName: string,
  documentId: string,
  oldData: any,
  newData: any,
  tenantId?: string
) => {
  const user = auth.currentUser;
  let userRole = 'unknown';
  const finalTenantId = tenantId || (user as any)?.tenantId;

  if (!finalTenantId) {
    console.error('Cannot log audit event: No tenantId found');
    return;
  }

  try {
    const shardedCollection = getShardedCollectionName('audit_logs');
    await addDoc(collection(db, 'tenants', finalTenantId, shardedCollection), {
      userId: user?.uid || 'anonymous',
      userRole,
      action,
      collection: collectionName,
      documentId,
      oldData: oldData ? JSON.stringify(oldData) : null,
      newData: newData ? JSON.stringify(newData) : null,
      timestamp: serverTimestamp(),
      tenantId: finalTenantId
    });
  } catch (error) {
    console.error('Error logging audit event:', error);
  }
};

export const getAuditLogs = async (tenantId: string, pageSize: number = 20, lastDoc?: any, date: Date = new Date()) => {
  const shardedCollection = getShardedCollectionName('audit_logs', date);
  const path = `tenants/${tenantId}/${shardedCollection}`;
  
  const fetchLogs = async (source: 'cache' | 'server') => {
    let q = query(collection(db, path), orderBy('timestamp', 'desc'), limit(pageSize));
    if (lastDoc) {
      q = query(collection(db, path), orderBy('timestamp', 'desc'), startAfter(lastDoc), limit(pageSize));
    }
    const snapshot = source === 'cache' ? await getDocsFromCache(q) : await getDocsFromServer(q);
    return snapshot;
  };

  try {
    const snapshot = await withTimeoutFallback(
      fetchLogs('cache'),
      () => fetchLogs('server'),
      5000
    );

    return {
      logs: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })),
      lastDoc: snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : null
    };
  } catch (e) {
    console.error("Failed to fetch audit logs:", e);
    return { logs: [], lastDoc: null };
  }
};
