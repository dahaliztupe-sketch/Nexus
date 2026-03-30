import { collection, addDoc, getDocs, query, where, doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Branch, InventoryBatch } from '@/types';

export const addBranch = async (tenantId: string, branchData: Omit<Branch, 'id' | 'tenantId'>) => {
  const branchCollection = collection(db, 'tenants', tenantId, 'branches');
  const docRef = await addDoc(branchCollection, {
    ...branchData,
    tenantId
  });
  return docRef.id;
};

export const getBranches = async (tenantId: string) => {
  const branchCollection = collection(db, 'tenants', tenantId, 'branches');
  const q = query(branchCollection);
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Branch));
};

export const getBranchInventory = async (tenantId: string, branchId: string, productId: string) => {
  const batchCollection = collection(db, 'tenants', tenantId, 'batches');
  const q = query(batchCollection, where('branchId', '==', branchId), where('productId', '==', productId));
  const snapshot = await getDocs(q);
  const batches = snapshot.docs.map(doc => doc.data() as InventoryBatch);
  return batches.reduce((acc, batch) => acc + batch.quantity, 0);
};
