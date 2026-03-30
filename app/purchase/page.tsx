'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Upload, Camera, Plus, Trash2, Save, Search, AlertTriangle, Package, Percent } from 'lucide-react';
import { useUiStore } from '@/store/uiStore';
import { getProductByBarcode, searchProducts, updateProduct, getProductByGTIN } from '@/services/productService';
import { addBatch } from '@/services/batchService';
import { extractInvoiceData } from '@/services/aiService';
import { getSuppliers, calculateDiscountedPrice } from '@/services/supplierService';
import { parseGS1DataMatrix } from '@/services/complianceService';
import { Product, Supplier } from '@/types';
import { useUserStore } from '@/store/userStore';

interface InvoiceItem {
  id: string;
  productId?: string;
  tradeName: string;
  barcode: string;
  gtin?: string;
  serialNumbers?: string[];
  quantity: number;
  expiryDate: string;
  originalPrice: number;
  purchasePrice: number;
  officialPrice: number;
  appliedDiscount: number;
  supplierId?: string;
}

export default function Purchase() {
  const { user } = useUserStore();
  const { addToast } = useUiStore();
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  
  // Form State
  const [tradeName, setTradeName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [gtin, setGtin] = useState('');
  const [serialNumbers, setSerialNumbers] = useState<string[]>([]);
  const [quantity, setQuantity] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');
  const [additionalDiscount, setAdditionalDiscount] = useState('0');
  const [officialPrice, setOfficialPrice] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchSuppliers = useCallback(async () => {
    if (!user?.tenantId) return;
    try {
      const data = await getSuppliers(user.tenantId);
      setSuppliers(data);
    } catch (error) {
      console.error(error);
    }
  }, [user?.tenantId]);

  useEffect(() => {
    if (user?.tenantId) {
      fetchSuppliers();
    }
  }, [user?.tenantId, fetchSuppliers]);

  const currentDiscount = selectedSupplier ? selectedSupplier.defaultDiscount : 0;
  const totalDiscount = currentDiscount + Number(additionalDiscount);
  const purchasePrice = originalPrice ? calculateDiscountedPrice(Number(originalPrice), totalDiscount) : 0;

  const handleBarcodeSearch = async (code: string) => {
    if (!user?.tenantId) return;
    setBarcode(code);

    // Check for GS1 Data Matrix
    const gs1Data = parseGS1DataMatrix(code);
    if (gs1Data) {
      setGtin(gs1Data.gtin);
      setExpiryDate(gs1Data.expiryDate.split('T')[0]);
      setSerialNumbers([gs1Data.serialNumber]);
      setQuantity('1');
      
      const product = await getProductByGTIN(user.tenantId, gs1Data.gtin);
      if (product) {
        setSelectedProduct(product);
        setTradeName(product.tradeName);
        setOfficialPrice(product.officialPrice.toString());
      } else {
        addToast('المنتج (GTIN) غير مسجل، يرجى إدخال البيانات يدوياً', 'warning');
      }
      return;
    }

    if (code.length >= 3) {
      const product = await getProductByBarcode(code, user.tenantId);
      if (product) {
        setSelectedProduct(product);
        setTradeName(product.tradeName);
        setOfficialPrice(product.officialPrice.toString());
      }
    }
  };

  const handleAddItem = () => {
    if (!tradeName || !quantity || !expiryDate || !purchasePrice || !officialPrice) {
      addToast('يرجى تعبئة جميع الحقول المطلوبة', 'error');
      return;
    }

    const expDate = new Date(expiryDate);
    const today = new Date();
    if (expDate <= today) {
      addToast('لا يمكن إضافة منتج منتهي الصلاحية', 'error');
      return;
    }

    const newItem: InvoiceItem = {
      id: Math.random().toString(36).substr(2, 9),
      productId: selectedProduct?.id,
      tradeName,
      barcode,
      gtin,
      serialNumbers,
      quantity: Number(quantity),
      expiryDate,
      originalPrice: Number(originalPrice),
      purchasePrice: purchasePrice,
      officialPrice: Number(officialPrice),
      appliedDiscount: totalDiscount,
      supplierId: selectedSupplier?.id,
    };

    setItems([...items, newItem]);
    
    // Reset form
    setTradeName('');
    setBarcode('');
    setGtin('');
    setSerialNumbers([]);
    setQuantity('');
    setExpiryDate('');
    setOriginalPrice('');
    setAdditionalDiscount('0');
    setOfficialPrice('');
    setSelectedProduct(null);
  };

  const handleRemoveItem = (id: string) => {
    setItems(items.filter(item => item.id !== id));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64String = (reader.result as string).split(',')[1];
        const extractedData = await extractInvoiceData(base64String, file.type);
        
        if (extractedData && extractedData.length > 0) {
          const newItems: InvoiceItem[] = extractedData.map((item: any) => ({
            id: Math.random().toString(36).substr(2, 9),
            tradeName: item.tradeName || '',
            barcode: item.barcode || '',
            quantity: item.quantity || 1,
            expiryDate: item.expiryDate || '',
            purchasePrice: item.purchasePrice || 0,
            officialPrice: 0, // Needs manual input or DB lookup
          }));
          setItems([...items, ...newItems]);
          addToast('تم استخراج البيانات بنجاح، يرجى مراجعتها', 'success');
        } else {
          addToast('لم يتم العثور على منتجات في الفاتورة', 'warning');
        }
        setLoading(false);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error(error);
      addToast('فشل استخراج بيانات الفاتورة', 'error');
      setLoading(false);
    }
  };

  const handleSaveInvoice = async () => {
    if (items.length === 0 || !user?.tenantId) {
      addToast('الفاتورة فارغة', 'warning');
      return;
    }

    setLoading(true);
    try {
      for (const item of items) {
        let productId = item.productId;
        
        if (!productId) {
          // Create product if it doesn't exist
          // @ts-ignore
          productId = await updateProduct(user.tenantId, 'new', {
            tradeName: item.tradeName,
            barcode: item.barcode,
            gtin: item.gtin,
            officialPrice: item.officialPrice,
            category: 'عام',
            activeIngredient: 'غير محدد',
            requiresRx: false,
            minStockLevel: 10,
            tenantId: user.tenantId
          });
        } else if (item.gtin) {
          // Update GTIN if missing
          await updateProduct(user.tenantId, productId, { gtin: item.gtin });
        }

        await addBatch(user.tenantId, {
          productId: productId!,
          batchNumber: `B-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          quantity: item.quantity,
          expiryDate: new Date(item.expiryDate).toISOString(),
          purchasePrice: item.purchasePrice,
          supplierId: item.supplierId || 'default-supplier',
          appliedDiscount: item.appliedDiscount,
          branchId: 'main-branch', // Default for now
          serialNumbers: item.serialNumbers,
          status: 'available'
        });
      }
      addToast('تم حفظ الفاتورة بنجاح', 'success');
      setItems([]);
    } catch (error) {
      console.error(error);
      addToast('حدث خطأ أثناء حفظ الفاتورة', 'error');
    } finally {
      setLoading(false);
    }
  };

  const totalInvoice = items.reduce((sum, item) => sum + (item.purchasePrice * item.quantity), 0);

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-headline font-bold text-on-surface mb-2">فاتورة مشتريات جديدة</h1>
          <p className="text-gray-500">إدخال مخزون جديد من الموردين</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Action Cards */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center justify-center gap-4 cursor-pointer hover:bg-gray-50 transition-colors" onClick={() => addToast('ميزة مسح الباركود بالكاميرا قيد التطوير', 'info')}>
            <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center">
              <Camera size={32} />
            </div>
            <span className="font-bold text-lg">مسح الباركود</span>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center justify-center gap-4 cursor-pointer hover:bg-gray-50 transition-colors" onClick={() => fileInputRef.current?.click()}>
            <div className="w-16 h-16 bg-secondary/10 text-secondary rounded-full flex items-center justify-center">
              <Upload size={32} />
            </div>
            <span className="font-bold text-lg">رفع صورة الفاتورة</span>
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept="image/*"
              onChange={handleImageUpload}
            />
          </div>

          <div className="bg-primary text-white p-6 rounded-2xl shadow-sm flex flex-col justify-center">
            <h3 className="text-lg font-bold mb-2 opacity-90">إجمالي الفاتورة</h3>
            <p className="text-4xl font-bold">{totalInvoice.toFixed(2)} <span className="text-xl font-normal opacity-80">ج.م</span></p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Manual Entry Form */}
          <div className="lg:col-span-1 bg-white p-6 rounded-2xl shadow-sm border border-gray-100 h-fit">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <Plus size={20} className="text-primary" />
              إضافة منتج يدوياً
            </h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-label text-gray-700 mb-1.5">المورد</label>
                <select 
                  className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                  value={selectedSupplier?.id || ''}
                  onChange={(e) => setSelectedSupplier(suppliers.find(s => s.id === e.target.value) || null)}
                >
                  <option value="">اختر مورد...</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.name} ({s.defaultDiscount}%)</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-label text-gray-700 mb-1.5">الباركود</label>
                <div className="relative">
                  <input 
                    type="text" 
                    className="w-full border border-gray-200 rounded-xl p-3 pl-10 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                    value={barcode}
                    onChange={(e) => handleBarcodeSearch(e.target.value)}
                    dir="ltr"
                  />
                  <Search size={18} className="absolute left-3 top-3.5 text-gray-400" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-label text-gray-700 mb-1.5">اسم المنتج</label>
                <input 
                  type="text" 
                  className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                  value={tradeName}
                  onChange={(e) => setTradeName(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-label text-gray-700 mb-1.5">الكمية</label>
                  <input 
                    type="number" 
                    className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    min="1"
                  />
                </div>
                <div>
                  <label className="block text-sm font-label text-gray-700 mb-1.5">تاريخ الصلاحية</label>
                  <input 
                    type="date" 
                    className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-label text-gray-700 mb-1.5">السعر الأصلي</label>
                  <input 
                    type="number" 
                    className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(e.target.value)}
                    min="0"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-sm font-label text-gray-700 mb-1.5">خصم إضافي (%)</label>
                  <input 
                    type="number" 
                    className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                    value={additionalDiscount}
                    onChange={(e) => setAdditionalDiscount(e.target.value)}
                    min="0"
                    max="100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-label text-gray-700 mb-1.5">سعر الشراء النهائي</label>
                  <input 
                    type="number" 
                    className="w-full border border-gray-200 rounded-xl p-3 bg-gray-50 font-bold text-primary"
                    value={purchasePrice.toFixed(2)}
                    readOnly
                  />
                </div>
                <div>
                  <label className="block text-sm font-label text-gray-700 mb-1.5">سعر البيع (الرسمي)</label>
                  <input 
                    type="number" 
                    className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                    value={officialPrice}
                    onChange={(e) => setOfficialPrice(e.target.value)}
                    min="0"
                    step="0.01"
                  />
                </div>
              </div>

              {purchasePrice > 0 && officialPrice && (
                <div className="p-3 bg-green-50 border border-green-100 rounded-xl flex justify-between items-center">
                  <span className="text-sm text-green-800">هامش الربح المتوقع:</span>
                  <span className="font-bold text-green-700">
                    {(((Number(officialPrice) - purchasePrice) / purchasePrice) * 100).toFixed(1)}%
                  </span>
                </div>
              )}

              <button 
                onClick={handleAddItem}
                className="w-full bg-primary-container text-primary py-3 rounded-xl hover:bg-primary-container/80 transition-all font-bold mt-4"
              >
                إضافة للقائمة
              </button>
            </div>
          </div>

          {/* Invoice Items List */}
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col h-full">
            <h2 className="text-xl font-bold mb-6">المنتجات المضافة</h2>
            
            <div className="flex-1 overflow-auto">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400 py-12">
                  <Package size={48} className="mb-4 opacity-20" />
                  <p>لم يتم إضافة أي منتجات بعد</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right">
                    <thead>
                      <tr className="border-b border-gray-100 text-gray-500 text-sm">
                        <th className="pb-3 font-medium">المنتج</th>
                        <th className="pb-3 font-medium">الباركود</th>
                        <th className="pb-3 font-medium">الكمية</th>
                        <th className="pb-3 font-medium">سعر الشراء</th>
                        <th className="pb-3 font-medium">الصلاحية</th>
                        <th className="pb-3 font-medium">الإجمالي</th>
                        <th className="pb-3 font-medium"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => {
                        const isExpiringSoon = new Date(item.expiryDate) < new Date(new Date().setMonth(new Date().getMonth() + 3));
                        return (
                          <tr key={item.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                            <td className="py-4 font-bold text-sm">{item.tradeName}</td>
                            <td className="py-4 text-sm text-gray-500" dir="ltr">{item.barcode}</td>
                            <td className="py-4 text-sm">{item.quantity}</td>
                            <td className="py-4 text-sm">{item.purchasePrice.toFixed(2)}</td>
                            <td className="py-4 text-sm">
                              <span className={`px-2 py-1 rounded-md text-xs font-bold ${isExpiringSoon ? 'bg-error/10 text-error' : 'bg-gray-100 text-gray-700'}`}>
                                {item.expiryDate}
                              </span>
                            </td>
                            <td className="py-4 text-sm font-bold text-primary">{(item.purchasePrice * item.quantity).toFixed(2)}</td>
                            <td className="py-4 text-left">
                              <button 
                                onClick={() => handleRemoveItem(item.id)}
                                className="text-gray-400 hover:text-error transition-colors p-2 rounded-lg hover:bg-error/10"
                              >
                                <Trash2 size={18} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="mt-6 pt-6 border-t border-gray-100 flex justify-end">
              <button 
                onClick={handleSaveInvoice}
                disabled={items.length === 0 || loading}
                className="bg-primary text-white px-8 py-3 rounded-xl hover:bg-primary/90 transition-all font-bold shadow-md shadow-primary/20 disabled:opacity-50 flex items-center gap-2"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <>
                    <Save size={20} />
                    حفظ الفاتورة النهائية
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
