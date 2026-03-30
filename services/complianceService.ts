/**
 * Compliance Service for Egyptian Drug Authority (EDA) Requirements
 * Handles Serialization (2D Data Matrix), EPCIS Reporting, and FEFO validation.
 */

import { collection, addDoc, serverTimestamp, query, getDocs, orderBy, limit, where, QueryDocumentSnapshot, DocumentData, startAfter } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export interface GS1Data {
  gtin: string;
  serialNumber: string;
  expiryDate: string; // ISO string
  batchNumber: string;
}

/**
 * Parses a GS1 2D Data Matrix string.
 * Example format: (01)06221000000014(21)123456789012(17)251231(10)BATCH123
 * Note: Real scanners might send raw data with FNC1 characters.
 */
export const parseGS1DataMatrix = (raw: string): GS1Data | null => {
  try {
    // Basic regex-based parser for common GS1 AI (Application Identifiers)
    // (01) GTIN
    // (21) Serial
    // (17) Expiry (YYMMDD)
    // (10) Batch
    
    const gtinMatch = raw.match(/\(01\)(\d{14})/);
    const serialMatch = raw.match(/\(21\)([A-Za-z0-9]+)/);
    const expiryMatch = raw.match(/\(17\)(\d{6})/);
    const batchMatch = raw.match(/\(10\)([A-Za-z0-9]+)/);

    if (!gtinMatch || !serialMatch || !expiryMatch || !batchMatch) {
      // Try raw format without parentheses if needed
      const rawMatch = raw.match(/^01(\d{14})21([A-Za-z0-9]+)17(\d{6})10([A-Za-z0-9]+)$/);
      if (rawMatch) {
        return formatGS1(rawMatch[1], rawMatch[2], rawMatch[3], rawMatch[4]);
      }
      return null;
    }

    return formatGS1(gtinMatch[1], serialMatch[1], expiryMatch[1], batchMatch[1]);
  } catch (error) {
    console.error('Error parsing GS1 Data Matrix:', error);
    return null;
  }
};

const formatGS1 = (gtin: string, serial: string, expiry: string, batch: string): GS1Data => {
  // Convert YYMMDD to ISO string
  const year = 2000 + parseInt(expiry.substring(0, 2));
  const month = parseInt(expiry.substring(2, 4)) - 1;
  const day = parseInt(expiry.substring(4, 6));
  const date = new Date(year, month, day);
  
  return {
    gtin,
    serialNumber: serial,
    expiryDate: date.toISOString(),
    batchNumber: batch
  };
};

/**
 * Reports an EPCIS event to the EDA platform.
 * Placeholder for actual API integration.
 */
export const reportEPCISEvent = async (event: {
  type: 'RECEIVE' | 'SALE' | 'TRANSFER' | 'DESTROY' | 'RETURN';
  tenantId: string;
  items: { gtin: string; serialNumber: string; batchNumber: string }[];
}) => {
  console.log('[EDA Compliance] Reporting EPCIS Event:', event);
  
  try {
    const eventCollection = collection(db, 'tenants', event.tenantId, 'epcis_events');
    const docRef = await addDoc(eventCollection, {
      ...event,
      timestamp: serverTimestamp(),
      status: 'reported', // Simulated status
      edaResponseId: `EDA_${Date.now()}_${Math.floor(Math.random() * 1000)}`
    });
    
    return { success: true, eventId: docRef.id };
  } catch (error) {
    console.error('Error reporting EPCIS event:', error);
    return { success: false, error };
  }
};

export const getEPCISEvents = async (tenantId: string, pageSize: number = 20, lastDoc?: QueryDocumentSnapshot<DocumentData>) => {
  const eventCollection = collection(db, 'tenants', tenantId, 'epcis_events');
  let q = query(eventCollection, orderBy('timestamp', 'desc'), limit(pageSize));
  
  if (lastDoc) {
    q = query(eventCollection, orderBy('timestamp', 'desc'), startAfter(lastDoc), limit(pageSize));
  }
  
  const snapshot = await getDocs(q);
  return {
    events: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })),
    lastDoc: snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : undefined
  };
};

/**
 * Validates if a batch follows FEFO (First-Expired, First-Out).
 * Returns true if the provided batch is the oldest available for the product.
 */
export const validateFEFO = (currentBatchExpiry: string, allBatchesExpiries: string[]): boolean => {
  if (allBatchesExpiries.length === 0) return true;
  const oldest = allBatchesExpiries.sort((a, b) => a.localeCompare(b))[0];
  return currentBatchExpiry <= oldest;
};
