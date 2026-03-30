import { db } from '@/lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { encrypt, decrypt } from './encryptionService';

export const saveETACredentials = async (tenantId: string, credentials: { clientId: string, clientSecret: string, apiUrl: string }) => {
  const settingsRef = doc(db, 'tenants', tenantId, 'settings', 'eta');
  const encryptedCredentials = {
    clientId: encrypt(credentials.clientId),
    clientSecret: encrypt(credentials.clientSecret),
    apiUrl: credentials.apiUrl, // Don't encrypt URL
  };
  await setDoc(settingsRef, encryptedCredentials, { merge: true });
};

export const getETACredentials = async (tenantId: string) => {
  const settingsRef = doc(db, 'tenants', tenantId, 'settings', 'eta');
  const docSnap = await getDoc(settingsRef);
  if (docSnap.exists()) {
    const data = docSnap.data();
    return {
      clientId: decrypt(data.clientId),
      clientSecret: decrypt(data.clientSecret),
      apiUrl: data.apiUrl,
    };
  }
  return null;
};
