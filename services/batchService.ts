import { db } from '@/lib/firebase';
import { collection, addDoc, getDocs, getDocsFromCache, getDocsFromServer, doc, updateDoc, query, where, limit, startAfter, DocumentData, QueryDocumentSnapshot, getDoc, CollectionReference } from 'firebase/firestore';
import { InventoryBatch, Product } from '@/types';
import { logAuditEvent } from './auditService';

import { withTimeoutFallback } from '@/lib/timeout';

const getBatchesCollection = (tenantId: string): CollectionReference<DocumentData> => {
  return collection(db, 'tenants', tenantId, 'batches');
};

export const getBatchesPaginated = async (tenantId: string, pageSize: number = 100, lastDoc?: QueryDocumentSnapshot<DocumentData>) => {
  let q = query(getBatchesCollection(tenantId), limit(pageSize));
  if (lastDoc) {
    q = query(getBatchesCollection(tenantId), startAfter(lastDoc), limit(pageSize));
  }
  
  const fetchFromCache = () => getDocsFromCache(q);
  const fetchFromServer = () => getDocsFromServer(q);

  try {
    const snapshot = await withTimeoutFallback(fetchFromCache(), fetchFromServer, 15000);
    return {
      batches: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InventoryBatch)),
      lastDoc: snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : undefined
    };
  } catch (e) {
    const snapshot = await fetchFromServer();
    return {
      batches: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InventoryBatch)),
      lastDoc: snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : undefined
    };
  }
};

export const addBatch = async (tenantId: string, batch: Omit<InventoryBatch, 'id' | 'tenantId'>) => {
  const createdAt = new Date().toISOString();
  const batchData = { 
    ...batch, 
    tenantId, 
    createdAt,
    status: batch.status || 'available' 
  };
  const docRef = await addDoc(getBatchesCollection(tenantId), batchData);
  await logAuditEvent('create', 'batches', docRef.id, null, batchData);
  return docRef.id;
};

export const getFEFOBatch = async (tenantId: string, productId: string) => {
  const q = query(
    getBatchesCollection(tenantId), 
    where('productId', '==', productId),
    where('status', '==', 'available'),
    where('quantity', '>', 0),
    // Note: Firestore requires an index for this.
    // We'll assume the index is created or will be.
    // Order by expiryDate ASC (First Expired)
    // orderBy('expiryDate', 'asc') -> This might need a composite index.
    // For now, we'll fetch and sort in memory if needed, or just use a simple query.
  );
  const snapshot = await getDocs(q);
  const batches = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InventoryBatch));
  
  // Sort by expiryDate ASC
  return batches.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))[0];
};

export const updateBatchStatus = async (tenantId: string, id: string, status: InventoryBatch['status']) => {
  const docRef = doc(db, 'tenants', tenantId, 'batches', id);
  const oldDoc = await getDoc(docRef);
  const oldData = oldDoc.exists() ? oldDoc.data() : null;
  await updateDoc(docRef, { status });
  await logAuditEvent('update', 'batches', id, oldData, { status });
};

export const quarantineBatch = async (tenantId: string, id: string, reason: string) => {
  const docRef = doc(db, 'tenants', tenantId, 'batches', id);
  const oldDoc = await getDoc(docRef);
  const oldData = oldDoc.exists() ? oldDoc.data() : null;
  await updateDoc(docRef, { 
    status: 'quarantine',
    quarantineReason: reason,
    quarantinedAt: new Date().toISOString()
  });
  await logAuditEvent('update', 'batches', id, oldData, { status: 'quarantine', quarantineReason: reason });
};

export const adjustStock = async (tenantId: string, id: string, newQuantity: number, reason: string) => {
  const docRef = doc(db, 'tenants', tenantId, 'batches', id);
  const oldDoc = await getDoc(docRef);
  const oldData = oldDoc.exists() ? oldDoc.data() : null;
  await updateDoc(docRef, { 
    quantity: newQuantity,
    adjustmentReason: reason,
    adjustedAt: new Date().toISOString()
  });
  await logAuditEvent('update', 'batches', id, oldData, { quantity: newQuantity, adjustmentReason: reason });
};

export const checkAndExpireBatches = async (tenantId: string) => {
  const today = new Date().toISOString();
  const q = query(
    getBatchesCollection(tenantId), 
    where('expiryDate', '<', today),
    where('status', '==', 'available')
  );
  const snapshot = await getDocs(q);
  const batchUpdates = snapshot.docs.map(async (d) => {
    await updateBatchStatus(tenantId, d.id, 'expired');
  });
  await Promise.all(batchUpdates);
  return snapshot.docs.length;
};

export const getBatchesByProduct = async (tenantId: string, productId: string) => {
  const q = query(getBatchesCollection(tenantId), where('productId', '==', productId));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InventoryBatch));
};

export const getBatchById = async (tenantId: string, batchId: string) => {
  const docRef = doc(db, 'tenants', tenantId, 'batches', batchId);
  const snapshot = await getDoc(docRef);
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() } as InventoryBatch;
};

export const getExpiredBatches = async (tenantId: string, pageSize: number = 20, lastDoc?: QueryDocumentSnapshot<DocumentData>) => {
  const today = new Date().toISOString();
  let q = query(getBatchesCollection(tenantId), where('expiryDate', '<', today), limit(pageSize));
  if (lastDoc) {
    q = query(getBatchesCollection(tenantId), where('expiryDate', '<', today), startAfter(lastDoc), limit(pageSize));
  }
  const snapshot = await getDocs(q);
  const batches = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InventoryBatch));
  return {
    batches,
    lastDoc: snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : undefined
  };
};

export const getExpiringBatches = async (tenantId: string, days: number, pageSize: number = 20, lastDoc?: QueryDocumentSnapshot<DocumentData>) => {
  const today = new Date();
  const futureDate = new Date();
  futureDate.setDate(today.getDate() + days);
  
  let q = query(
    getBatchesCollection(tenantId), 
    where('expiryDate', '>=', today.toISOString()),
    where('expiryDate', '<=', futureDate.toISOString()),
    limit(pageSize)
  );
  
  if (lastDoc) {
    q = query(
      getBatchesCollection(tenantId), 
      where('expiryDate', '>=', today.toISOString()),
      where('expiryDate', '<=', futureDate.toISOString()),
      startAfter(lastDoc),
      limit(pageSize)
    );
  }
  
  const snapshot = await getDocs(q);
  const batches = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InventoryBatch));
  return {
    batches,
    lastDoc: snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : undefined
  };
};

export const getQuarantinedBatches = async (tenantId: string, pageSize: number = 20, lastDoc?: QueryDocumentSnapshot<DocumentData>) => {
  let q = query(getBatchesCollection(tenantId), where('status', '==', 'quarantine'), limit(pageSize));
  if (lastDoc) {
    q = query(getBatchesCollection(tenantId), where('status', '==', 'quarantine'), startAfter(lastDoc), limit(pageSize));
  }
  const snapshot = await getDocs(q);
  const batches = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InventoryBatch));
  return {
    batches,
    lastDoc: snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : undefined
  };
};

export const updateBatchQuantity = async (tenantId: string, id: string, quantity: number) => {
  const docRef = doc(db, 'tenants', tenantId, 'batches', id);
  const oldDoc = await getDoc(docRef);
  const oldData = oldDoc.exists() ? oldDoc.data() : null;
  await updateDoc(docRef, { quantity });
  await logAuditEvent('update', 'batches', id, oldData, { quantity });
};

export const reconcileInventory = async (tenantId: string) => {
  const productsSnapshot = await getDocs(collection(db, 'tenants', tenantId, 'products'));
  const batchesSnapshot = await getDocs(getBatchesCollection(tenantId));
  
  const products = productsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
  const batches = batchesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InventoryBatch));
  
  const discrepancies = [];
  
  for (const product of products) {
    const productBatches = batches.filter(b => b.productId === product.id);
    const totalBatchQuantity = productBatches.reduce((sum, b) => sum + b.quantity, 0);
    
    // Assuming Product interface has totalStock, if not we skip or adjust
    // @ts-ignore
    if (product.totalStock !== totalBatchQuantity) {
      discrepancies.push({
        productId: product.id,
        tradeName: product.tradeName,
        // @ts-ignore
        expectedStock: product.totalStock,
        actualStock: totalBatchQuantity
      });
    }
  }
  
  return discrepancies;
};
