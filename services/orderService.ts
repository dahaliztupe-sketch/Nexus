/**
 * B2C Order Management Service
 * Handles orders coming from the patient-facing app or portal.
 */

import { collection, addDoc, getDocs, query, where, doc, updateDoc, serverTimestamp, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export interface B2COrder {
  id: string;
  tenantId: string;
  customerName: string;
  customerPhone: string;
  address: string;
  items: { productId: string; tradeName: string; quantity: number; price: number }[];
  total: number;
  status: 'pending' | 'confirmed' | 'delivered' | 'cancelled';
  createdAt: any;
  prescriptionUrl?: string;
}

/**
 * Fetches B2C orders for a tenant.
 */
export const getB2COrders = async (tenantId: string) => {
  const orderCollection = collection(db, 'tenants', tenantId, 'b2c_orders');
  const q = query(orderCollection, orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as B2COrder));
};

/**
 * Confirms a B2C order and simulates inventory deduction.
 */
export const confirmB2COrder = async (tenantId: string, orderId: string) => {
  const orderRef = doc(db, 'tenants', tenantId, 'b2c_orders', orderId);
  await updateDoc(orderRef, { 
    status: 'confirmed',
    confirmedAt: serverTimestamp()
  });
  // In a real app, we would call posService.createSaleWithTransaction here
  // to properly deduct inventory and report to EDA/ETA.
};

/**
 * Simulates receiving a new B2C order (for demo).
 */
export const simulateNewOrder = async (tenantId: string) => {
  const orderCollection = collection(db, 'tenants', tenantId, 'b2c_orders');
  await addDoc(orderCollection, {
    tenantId,
    customerName: 'أحمد محمد',
    customerPhone: '01012345678',
    address: 'شارع التحرير، الدقي، الجيزة',
    items: [
      { productId: 'demo-1', tradeName: 'Panadol Advance', quantity: 2, price: 15.5 },
      { productId: 'demo-2', tradeName: 'Augmentin 1g', quantity: 1, price: 85.0 }
    ],
    total: 116.0,
    status: 'pending',
    createdAt: serverTimestamp()
  });
};
