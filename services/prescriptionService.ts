import { db } from '@/lib/firebase';
import { collection, addDoc, getDocs, doc, updateDoc, query, where, orderBy } from 'firebase/firestore';

const collectionName = 'prescriptions';

export interface Prescription {
  id?: string;
  userId: string;
  imageUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  extractedData?: string[];
  notes?: string;
  timestamp: string;
}

export const uploadPrescription = async (prescription: Omit<Prescription, 'id'>) => {
  const docRef = await addDoc(collection(db, collectionName), prescription);
  return docRef.id;
};

export const getPendingPrescriptions = async () => {
  const q = query(collection(db, collectionName), where('status', '==', 'pending'), orderBy('timestamp', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Prescription));
};

export const updatePrescriptionStatus = async (id: string, status: 'approved' | 'rejected') => {
  const docRef = doc(db, collectionName, id);
  await updateDoc(docRef, { status });
};
