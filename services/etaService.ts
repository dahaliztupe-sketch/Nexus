/**
 * Egyptian Tax Authority (ETA) E-Invoicing Integration Service
 * Handles submission of invoices to the ETA platform.
 */

import { collection, addDoc, serverTimestamp, query, getDocs, orderBy, limit, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { retry } from '@/lib/retry';
import { etaBreaker } from '@/lib/circuitBreaker';
import { getETACredentials } from './settingsService';

export interface ETAInvoice {
  invoiceId: string;
  tenantId: string;
  type: 'SALE' | 'PURCHASE' | 'RETURN';
  totalAmount: number;
  taxAmount: number;
  items: any[];
  customerTin?: string; // Tax Identification Number
  timestamp?: any;
  etaStatus: 'pending' | 'submitted' | 'rejected' | 'accepted';
  etaUuid?: string;
}

/**
 * Fetches an access token from the ETA Identity Service.
 */
const getETAToken = async (tenantId: string) => {
  const credentials = await getETACredentials(tenantId);
  if (!credentials || !credentials.clientId || !credentials.clientSecret) {
    throw new Error('ETA credentials not configured properly');
  }

  const idUrl = credentials.apiUrl.includes('preprod') 
    ? 'https://id.preprod.eta.gov.eg/connect/token' 
    : 'https://id.eta.gov.eg/connect/token';

  const params = new URLSearchParams();
  params.append('grant_type', 'client_credentials');
  params.append('client_id', credentials.clientId);
  params.append('client_secret', credentials.clientSecret);
  params.append('scope', 'InvoicingAPI');

  const response = await fetch(idUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params,
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(`ETA Token Error: ${JSON.stringify(errorData)}`);
  }

  const data = await response.json();
  return data.access_token;
};

/**
 * Signs the document (Placeholder for local signing bridge).
 * In a real scenario, this would call a local service that has access to the USB token.
 */
const signDocument = async (document: any) => {
  // For now, we return the document as is. 
  // Real implementation would involve canonicalization and hashing.
  return {
    ...document,
    signatures: [
      {
        signatureType: "I",
        value: "SIGNED_BY_NEXUS_BRIDGE"
      }
    ]
  };
};

/**
 * Submits an invoice to the ETA platform.
 */
export const submitToETA = async (invoice: Omit<ETAInvoice, 'etaStatus' | 'etaUuid'>) => {
  console.log('[ETA Compliance] Submitting Invoice to ETA:', invoice.invoiceId);
  
  const operation = async () => {
    return await etaBreaker.execute(async () => {
      const credentials = await getETACredentials(invoice.tenantId);
      if (!credentials) throw new Error('ETA credentials not found');

      // 1. Get Token
      const token = await getETAToken(invoice.tenantId);

      // 2. Format Document (Simplified ETA V1.0 format)
      const document = {
        issuer: {
          address: {
            branchID: "0",
            country: "EG",
            governate: "Cairo",
            regionCity: "Nasr City",
            street: "Main St",
            buildingNumber: "1",
          },
          type: "B",
          id: credentials.clientId.split('_')[0], // Assuming clientId starts with TIN
          name: "Nexus Pharmacy",
        },
        receiver: {
          address: {
            country: "EG",
          },
          type: invoice.customerTin ? "B" : "P",
          id: invoice.customerTin || "111111111", // Default for individuals
          name: "Customer",
        },
        documentType: "I",
        documentTypeVersion: "1.0",
        dateTimeIssued: new Date().toISOString(),
        taxpayerActivityCode: "4649",
        internalID: invoice.invoiceId,
        invoiceLines: invoice.items.map((item, index) => ({
          description: item.name || item.productId,
          itemType: "GS1",
          itemCode: item.barcode || "10000000",
          unitType: "EA",
          quantity: item.quantity,
          internalCode: item.productId,
          salesTotal: item.price * item.quantity,
          totalAmount: item.price * item.quantity,
          valueDifference: 0,
          totalTaxableFees: 0,
          netTotal: item.price * item.quantity,
          itemsDiscount: 0,
          unitValue: {
            currencySold: "EGP",
            amountEGP: item.price,
          },
          taxableItems: [
            {
              taxType: "T1",
              amount: (item.price * item.quantity) * 0.14,
              subType: "V001",
              rate: 14,
            },
          ],
        })),
        totalDiscountAmount: 0,
        totalSalesAmount: invoice.totalAmount - invoice.taxAmount,
        netAmount: invoice.totalAmount - invoice.taxAmount,
        taxTotals: [
          {
            taxType: "T1",
            amount: invoice.taxAmount,
          },
        ],
        totalAmount: invoice.totalAmount,
        extraDiscountAmount: 0,
        totalItemsDiscountAmount: 0,
      };

      // 3. Sign Document
      const signedDoc = await signDocument(document);

      // 4. Submit to ETA
      const submissionUrl = `${credentials.apiUrl}/api/v1/documentsubmissions`;
      const response = await fetch(submissionUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ documents: [signedDoc] }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`ETA Submission Error: ${JSON.stringify(errorData)}`);
      }

      const result = await response.json();
      const etaUuid = result.acceptedDocuments?.[0]?.uuid || `ETA-MOCK-${Date.now()}`;

      // 5. Log to Firestore
      const etaCollection = collection(db, 'tenants', invoice.tenantId, 'eta_invoices');
      const docRef = await addDoc(etaCollection, {
        ...invoice,
        timestamp: serverTimestamp(),
        etaStatus: result.acceptedDocuments?.length > 0 ? 'submitted' : 'rejected',
        etaUuid: etaUuid,
        submissionDate: new Date().toISOString(),
        etaResponse: result
      });
      
      return { success: true, uuid: etaUuid, docId: docRef.id };
    });
  };

  try {
    return await retry(operation, { 
      maxAttempts: 3, 
      initialDelay: 1000,
      retryCondition: (error) => {
        // Retry on network errors or 5xx, but not on 4xx (validation errors)
        return !error.message.includes('400') && !error.message.includes('401');
      }
    });
  } catch (error) {
    console.error('Error submitting to ETA after retries:', error);
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
};

/**
 * Alias for taxService compatibility
 */
export const submitInvoice = async (tenantId: string, invoice: any) => {
  const result = await submitToETA({
    invoiceId: invoice.id,
    tenantId,
    type: 'SALE',
    totalAmount: invoice.totalAmount,
    taxAmount: invoice.totalAmount * 0.14,
    items: invoice.items,
  });
  
  return {
    accepted: result.success,
    uuid: result.uuid,
    errors: result.success ? [] : [result.error]
  };
};

/**
 * Fetches ETA submission history.
 */
export const getETASubmissions = async (tenantId: string, pageSize: number = 20) => {
  const etaCollection = collection(db, 'tenants', tenantId, 'eta_invoices');
  const q = query(etaCollection, orderBy('timestamp', 'desc'), limit(pageSize));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};
