import { db, auth } from '@/lib/firebase';
import { collection, addDoc, getDocs, getDoc, doc, query, where, serverTimestamp, Timestamp } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { RegistrationRequest } from '@/types';

const storage = getStorage();

export interface RegistrationFormData {
  pharmacyName: string;
  pharmacyType: 'single' | 'chain';
  taxNumber: string;
  commercialRecord: string;
  licenseNumber: string;
  pharmacistName: string;
  pharmacistLicense: string;
  address: string;
  city: string;
  phone: string;
  email: string;
}

export const submitRegistration = async (data: RegistrationFormData, files: { [key: string]: File }) => {
  try {
    // 1. Create a temporary ID for the registration
    const registrationRef = doc(collection(db, 'registration_requests'));
    const registrationId = registrationRef.id;

    // 2. Upload files to Firebase Storage
    const documentUrls: { [key: string]: string } = {};
    
    for (const [key, file] of Object.entries(files)) {
      if (file) {
        const fileRef = ref(storage, `registrations/${registrationId}/${key}_${file.name}`);
        const snapshot = await uploadBytes(fileRef, file);
        const url = await getDownloadURL(snapshot.ref);
        documentUrls[`${key}Url`] = url;
      }
    }

    // 3. Save the request to Firestore
    const requestData: Omit<RegistrationRequest, 'id'> = {
      ...data,
      documents: {
        commercialRecordUrl: documentUrls.commercialRecordUrl || '',
        taxCardUrl: documentUrls.taxCardUrl || '',
        pharmacistLicenseUrl: documentUrls.pharmacistLicenseUrl || '',
        leaseContractUrl: documentUrls.leaseContractUrl || undefined,
      },
      status: 'pending',
      submittedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    };

    await addDoc(collection(db, 'registration_requests'), requestData);
    return registrationId;
  } catch (error) {
    console.error('Error submitting registration:', error);
    throw error;
  }
};

export const getRegistrationRequests = async (status?: string) => {
  try {
    const requestsCol = collection(db, 'registration_requests');
    let q = query(requestsCol);
    
    if (status && status !== 'all') {
      q = query(requestsCol, where('status', '==', status));
    }
    
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as RegistrationRequest));
  } catch (error) {
    console.error('Error fetching registration requests:', error);
    throw error;
  }
};

export const getRegistrationRequest = async (id: string) => {
  try {
    const docRef = doc(db, 'registration_requests', id);
    const snapshot = await getDoc(docRef);
    if (snapshot.exists()) {
      return { id: snapshot.id, ...snapshot.data() } as RegistrationRequest;
    }
    return null;
  } catch (error) {
    console.error('Error fetching registration request:', error);
    throw error;
  }
};
