import { collection, addDoc, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { ScheduleRegisterEntry } from '@/types';

export const addScheduleEntry = async (tenantId: string, entry: Omit<ScheduleRegisterEntry, 'id' | 'timestamp'>) => {
  const entryCollection = collection(db, 'tenants', tenantId, 'schedule_register');
  return await addDoc(entryCollection, {
    ...entry,
    timestamp: new Date().toISOString()
  });
};

export const getScheduleEntries = async (tenantId: string) => {
  const entryCollection = collection(db, 'tenants', tenantId, 'schedule_register');
  const q = query(entryCollection, orderBy('timestamp', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ScheduleRegisterEntry));
};
