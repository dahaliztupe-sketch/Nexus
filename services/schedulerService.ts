import { db } from '@/lib/firebase';
import { collection, addDoc, getDocs, doc, updateDoc, deleteDoc, query, where } from 'firebase/firestore';

export interface Reminder {
  id: string;
  patientName: string;
  phone: string;
  medicationName: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  nextDate: string;
  status: 'active' | 'completed';
}

const collectionName = 'reminders';

export const addReminder = async (reminder: Omit<Reminder, 'id'>) => {
  const docRef = await addDoc(collection(db, collectionName), reminder);
  return docRef.id;
};

export const getReminders = async () => {
  const snapshot = await getDocs(collection(db, collectionName));
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Reminder));
};

export const updateReminderStatus = async (id: string, status: 'active' | 'completed') => {
  const docRef = doc(db, collectionName, id);
  await updateDoc(docRef, { status });
};

export const deleteReminder = async (id: string) => {
  const docRef = doc(db, collectionName, id);
  await deleteDoc(docRef);
};
