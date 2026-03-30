export interface Product {
  id: string;
  tenantId: string;
  barcode: string;
  tradeName: string;
  activeIngredient: string;
  officialPrice: number;
  requiresRx: boolean;
  category: string;
  avgDailySales: number;
  gtin?: string; // Global Trade Item Number for Serialization
  minStockLevel?: number;
  branchStock?: { [branchId: string]: number }; // Quick aggregation
  manufacturer?: string; // Added for ETA/EDA reports
  isScheduleDrug?: boolean; // Added for Egyptian "Schedule" (أدوية جدول) compliance
  scheduleType?: '1' | '2' | '3'; // Schedule 1, 2, or 3
}

export interface InventoryBatch {
  id: string;
  tenantId: string;
  productId: string;
  batchNumber: string;
  expiryDate: string; // ISO string
  quantity: number;
  purchasePrice: number;
  supplierId?: string;
  branchId: string; // Added
  appliedDiscount?: number; // Added
  bonusQuantity?: number; // Added for B2B "Bonus" (بونص)
  serialNumbers?: string[]; // Unique serial numbers for each unit (Serialization)
  status: 'available' | 'expired' | 'quarantine' | 'returned' | 'destroyed';
}

export interface Branch {
  id: string;
  name: string;
  address: string;
  phone: string;
  tenantId: string;
}

export interface Supplier {
  id: string;
  name: string;
  contact: string;
  defaultDiscount: number;
  tenantId: string;
}

export interface SaleItem {
  productId: string;
  batchId: string;
  quantity: number;
  price: number;
  serialNumbers?: string[]; // Added for serialization
}

export interface Sale {
  id: string;
  tenantId: string;
  userId: string;
  items: SaleItem[];
  customerPhone?: string;
  total: number;
  discount: number;
  tax: number;
  timestamp: string; // ISO string
  paymentMethod: 'CASH' | 'CARD' | 'INSURANCE' | 'CREDIT'; // Added for Egyptian market
  insuranceProviderId?: string; // Added
  taxStatus: 'pending' | 'submitted' | 'failed';
  taxError?: string;
  syncStatus?: 'pending' | 'synced' | 'failed';
}

export interface Customer {
  id: string;
  tenantId: string;
  phone: string;
  name: string;
  loyaltyPoints: number;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  action: 'SALE' | 'PURCHASE' | 'STOCK_ADJUST' | 'PRICE_CHANGE' | 'LOGIN' | 'RETURN' | 'BRANCH_TRANSFER';
  details: string;
  timestamp: string;
  tenantId: string;
}

export interface Invoice {
  id: string;
  date: string;
  totalAmount: number;
  items: {
    productId: string;
    name: string;
    price: number;
    quantity: number;
    barcode: string;
  }[];
  customerName?: string;
}

export interface ScheduleRegisterEntry {
  id: string;
  tenantId: string;
  productId: string;
  batchId: string;
  quantity: number;
  patientName: string;
  patientNationalId: string;
  doctorName: string;
  timestamp: string; // ISO string
  saleId: string;
}
