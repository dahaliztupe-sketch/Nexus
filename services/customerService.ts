import { db } from '@/lib/firebase';
import { collection, getDocs, doc, updateDoc, query, where, addDoc, CollectionReference, DocumentData } from 'firebase/firestore';
import { Customer } from '@/types';
import { encrypt, decrypt } from './encryptionService';

const getCustomersCollection = (tenantId: string): CollectionReference<DocumentData> => {
  return collection(db, 'tenants', tenantId, 'customers');
};

export const getCustomerByPhone = async (tenantId: string, phone: string) => {
  const q = query(getCustomersCollection(tenantId), where('phone', '==', phone));
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;
  const docSnap = snapshot.docs[0];
  const data = docSnap.data();
  return { 
    id: docSnap.id, 
    ...data,
    name: decrypt(data.name) 
  } as Customer;
};

export const addCustomer = async (tenantId: string, customer: Omit<Customer, 'id' | 'tenantId'>) => {
  const encryptedCustomer = {
    ...customer,
    tenantId,
    name: encrypt(customer.name)
  };
  const docRef = await addDoc(getCustomersCollection(tenantId), encryptedCustomer);
  return docRef.id;
};

export const updateLoyaltyPoints = async (tenantId: string, id: string, points: number) => {
  const docRef = doc(db, 'tenants', tenantId, 'customers', id);
  await updateDoc(docRef, { loyaltyPoints: points });
};
