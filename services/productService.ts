import { db } from '@/lib/firebase';
import { collection, addDoc, getDocs, getDocsFromCache, getDocsFromServer, doc, getDoc, updateDoc, deleteDoc, query, where, limit, startAfter, DocumentData, QueryDocumentSnapshot, orderBy, startAt, endAt, CollectionReference, collectionGroup } from 'firebase/firestore';
import { Product, InventoryBatch, Branch } from '@/types';
import { logAuditEvent } from './auditService';
import { withTimeoutFallback } from '@/lib/timeout';

const getProductsCollection = (tenantId: string): CollectionReference<DocumentData> => {
  return collection(db, 'tenants', tenantId, 'products');
};

export const addProduct = async (tenantId: string, data: Omit<Product, 'id' | 'tenantId'>) => {
  const docRef = await addDoc(getProductsCollection(tenantId), { ...data, tenantId });
  await logAuditEvent('create', 'products', docRef.id, null, data);
  return docRef.id;
};

export const getProductsPaginated = async (tenantId: string, pageSize: number = 100, lastDoc?: QueryDocumentSnapshot<DocumentData>) => {
  let q = query(getProductsCollection(tenantId), limit(pageSize));
  if (lastDoc) {
    q = query(getProductsCollection(tenantId), startAfter(lastDoc), limit(pageSize));
  }
  
  const fetchFromCache = () => getDocsFromCache(q);
  const fetchFromServer = () => getDocsFromServer(q);

  try {
    const snapshot = await withTimeoutFallback(fetchFromCache(), fetchFromServer, 15000);
    return {
      products: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)),
      lastDoc: snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : undefined
    };
  } catch (e) {
    const snapshot = await fetchFromServer();
    return {
      products: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)),
      lastDoc: snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : undefined
    };
  }
};

export const getAllProducts = async (tenantId: string) => {
  const pageSize = Number(process.env.NEXT_PUBLIC_PRODUCTS_PAGE_SIZE) || 100;
  let allProducts: Product[] = [];
  let lastDoc: QueryDocumentSnapshot<DocumentData> | undefined = undefined;
  
  // Try cache first
  try {
    const cacheSnapshot = await getDocsFromCache(query(getProductsCollection(tenantId)));
    allProducts = cacheSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
    if (allProducts.length >= 500) return allProducts;
  } catch (e) {
    console.log("Cache miss or error, fetching from server...");
  }

  // Fetch from server in chunks if needed
  let hasMore = true;
  while (hasMore) {
    const res = await getProductsPaginated(tenantId, pageSize, lastDoc);
    allProducts = [...allProducts, ...res.products];
    lastDoc = res.lastDoc;
    hasMore = res.products.length === pageSize;
    if (allProducts.length >= 2000) break; // Safety limit
  }

  return allProducts;
};

export const searchAcrossBranches = async (productId: string, currentBranchId: string, tenantId: string) => {
  // Use collectionGroup to find all batches for this product across all branches of this tenant
  const batchesQuery = query(
    collectionGroup(db, 'batches'),
    where('tenantId', '==', tenantId),
    where('productId', '==', productId)
  );

  const snapshot = await getDocs(batchesQuery);
  const batches = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InventoryBatch));

  // Group by branch and exclude current branch
  const branchStock: { [branchId: string]: number } = {};
  batches.forEach(batch => {
    if (batch.branchId !== currentBranchId) {
      branchStock[batch.branchId] = (branchStock[batch.branchId] || 0) + batch.quantity;
    }
  });

  // Fetch branch details
  const branchResults = [];
  for (const branchId in branchStock) {
    if (branchStock[branchId] > 0) {
      const branchDoc = await getDoc(doc(db, 'tenants', tenantId, 'branches', branchId));
      if (branchDoc.exists()) {
        const branchData = branchDoc.data() as Branch;
        branchResults.push({
          ...branchData,
          availableQuantity: branchStock[branchId],
          distance: 'N/A' // Placeholder
        });
      }
    }
  }

  return branchResults;
};

export const searchProducts = async (tenantId: string, searchText: string, pageSize: number = 20, lastDoc?: QueryDocumentSnapshot<DocumentData>) => {
  if (!searchText) {
    return getProductsPaginated(tenantId, pageSize, lastDoc);
  }

  const searchLower = searchText.toLowerCase();
  const searchEnd = searchLower + '\uf8ff';

  // Firestore doesn't support OR queries across different fields easily with prefix matching.
  // We'll perform multiple queries or use a combined search field if available.
  // For now, we query by tradeName and activeIngredient separately and merge.
  
  const qTradeName = query(
    getProductsCollection(tenantId),
    orderBy('tradeName'),
    startAt(searchLower),
    endAt(searchEnd),
    limit(pageSize)
  );

  const qActiveIngredient = query(
    getProductsCollection(tenantId),
    orderBy('activeIngredient'),
    startAt(searchLower),
    endAt(searchEnd),
    limit(pageSize)
  );

  const fetchProducts = async (q: any, source: 'cache' | 'server') => {
    const snapshot = source === 'cache' ? await getDocsFromCache(q) : await getDocsFromServer(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
  };

  try {
    const [tradeResults, ingredientResults] = await Promise.all([
      withTimeoutFallback(fetchProducts(qTradeName, 'cache'), () => fetchProducts(qTradeName, 'server'), 3000),
      withTimeoutFallback(fetchProducts(qActiveIngredient, 'cache'), () => fetchProducts(qActiveIngredient, 'server'), 3000)
    ]);

    // Merge and deduplicate
    const combined = [...tradeResults, ...ingredientResults];
    const unique = Array.from(new Map(combined.map(p => [p.id, p])).values());
    
    return {
      products: unique.slice(0, pageSize),
      lastDoc: undefined
    };
  } catch (e) {
    console.error("Search failed:", e);
    return { products: [], lastDoc: undefined };
  }
};

export const searchByIndication = async (tenantId: string, indication: string) => {
  const q = query(getProductsCollection(tenantId), where('indications', 'array-contains', indication), limit(50));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
};

export const getProductByGTIN = async (tenantId: string, gtin: string) => {
  const q = query(getProductsCollection(tenantId), where('gtin', '==', gtin), limit(1));
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;
  return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as Product;
};

export const updateProduct = async (tenantId: string, id: string, data: Partial<Product>) => {
  const docRef = doc(db, 'tenants', tenantId, 'products', id);
  const oldDoc = await getDoc(docRef);
  const oldData = oldDoc.exists() ? oldDoc.data() : null;
  await updateDoc(docRef, data);
  await logAuditEvent('update', 'products', id, oldData, data);
};

export const deleteProduct = async (tenantId: string, id: string) => {
  const docRef = doc(db, 'tenants', tenantId, 'products', id);
  const oldDoc = await getDoc(docRef);
  const oldData = oldDoc.exists() ? oldDoc.data() : null;
  await deleteDoc(docRef);
  await logAuditEvent('delete', 'products', id, oldData, null);
};

export const getLowStockProducts = async (tenantId: string) => {
  // In a real app, this would join with inventoryBatches. For now, returning mock data.
  return [
    { id: '1', tradeName: 'Aspirin', quantity: 5 },
    { id: '2', tradeName: 'Amoxicillin', quantity: 2 },
  ];
};

export const getProductsByActiveIngredient = async (tenantId: string, ingredient: string) => {
  const q = query(getProductsCollection(tenantId), where('activeIngredient', '==', ingredient));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
};

