import { collection, addDoc, getDocs, query, where, doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Supplier } from '@/types';

export const addSupplier = async (tenantId: string, name: string, contact: string, defaultDiscount: number) => {
  const supplierCollection = collection(db, 'tenants', tenantId, 'suppliers');
  const docRef = await addDoc(supplierCollection, {
    name,
    contact,
    defaultDiscount,
    tenantId
  });
  return docRef.id;
};

export const getSuppliers = async (tenantId: string) => {
  const supplierCollection = collection(db, 'tenants', tenantId, 'suppliers');
  const q = query(supplierCollection);
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Supplier));
};

export const updateSupplierDiscount = async (tenantId: string, supplierId: string, discountPercentage: number) => {
  const supplierRef = doc(db, 'tenants', tenantId, 'suppliers', supplierId);
  await updateDoc(supplierRef, { defaultDiscount: discountPercentage });
};

export const calculateDiscountedPrice = (originalPrice: number, discountPercentage: number) => {
  return originalPrice * (1 - discountPercentage / 100);
};

export const searchMarketplace = async (tenantId: string, queryText: string) => {
  // In a real app, this would call an external B2B API (like PharmacyMarts)
  // For now, we simulate it by searching our own suppliers' "offers"
  const suppliers = await getSuppliers(tenantId);
  
  // Mocking some offers for the demo
  const mockOffers = [
    { id: 'off-1', productName: 'Panadol Advance', supplierName: 'United Pharma', price: 15.5, discount: 20, stock: 500 },
    { id: 'off-2', productName: 'Panadol Advance', supplierName: 'Ibn Sina', price: 16.0, discount: 25, stock: 1200 },
    { id: 'off-3', productName: 'Augmentin 1g', supplierName: 'United Pharma', price: 85.0, discount: 15, stock: 100 },
    { id: 'off-4', productName: 'Augmentin 1g', supplierName: 'Macropharma', price: 82.5, discount: 10, stock: 300 },
  ];

  return mockOffers.filter(o => o.productName.toLowerCase().includes(queryText.toLowerCase()));
};

export const placeMarketplaceOrder = async (tenantId: string, order: {
  supplierName: string;
  items: { productName: string; quantity: number; price: number; discount: number }[];
  total: number;
}) => {
  const purchaseCollection = collection(db, 'tenants', tenantId, 'pending_purchases');
  const docRef = await addDoc(purchaseCollection, {
    ...order,
    status: 'pending',
    timestamp: new Date().toISOString(),
    tenantId
  });
  return docRef.id;
};
