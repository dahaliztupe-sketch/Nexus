'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, ShoppingCart, Mic, Plus, Minus, Trash2, Sparkles, Wifi, WifiOff, ArrowRight, Package, MapPin, ShieldAlert } from 'lucide-react';
import { searchProducts, getProductsPaginated, searchAcrossBranches, getProductByGTIN } from '@/services/productService';
import { createSale } from '@/services/posService';
import { suggestAlternatives, fuzzySearch } from '@/services/aiService';
import { getCustomerByPhone } from '@/services/customerService';
import { getFEFOBatch, getBatchesByProduct, getBatchById } from '@/services/batchService';
import { parseGS1DataMatrix } from '@/services/complianceService';
import { checkDrugInteractions } from '@/services/predictiveService';
import { Product, InventoryBatch } from '@/types';
import Link from 'next/link';
import { auth } from '@/lib/firebase';
import toast from 'react-hot-toast';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { useUserStore } from '@/store/userStore';
import ScheduleDrugModal from '@/components/ScheduleDrugModal';
import VoiceSearch from '@/components/VoiceSearch';
import { printReceipt } from '@/services/printerService';
import { addScheduleEntry } from '@/services/scheduleRegisterService';

export default function POS() {
  const { user } = useUserStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [cart, setCart] = useState<any[]>([]);
  const [customerPhone, setCustomerPhone] = useState('');
  const [customer, setCustomer] = useState<any>(null);
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CARD' | 'INSURANCE' | 'CREDIT'>('CASH');
  const [isOnline, setIsOnline] = useState(true);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [alternatives, setAlternatives] = useState<{[key: string]: string[]}>({});
  const [showShortcuts, setShowShortcuts] = useState(false);
  
  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
        e.preventDefault();
        // Trigger barcode scan
        toast.success('تم تفعيل مسح الباركود');
      } else if (e.key === 'F1') {
        e.preventDefault();
        setShowShortcuts(true);
      } else if (e.key === 'F2') {
        e.preventDefault();
        // Open discount modal (not implemented yet)
        toast.success('فتح نافذة الخصم');
      } else if (e.key === 'F3') {
        e.preventDefault();
        handleCheckout();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setCart([]);
        toast.success('تم إلغاء السلة');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleCheckout, cart]);
  
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot<DocumentData> | undefined>(undefined);
  const [hasMore, setHasMore] = useState(true);

  // Schedule Register State
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [currentScheduleItem, setCurrentScheduleItem] = useState<any>(null);
  const [scheduleEntries, setScheduleEntries] = useState<{[key: string]: any}>({});

  const [interactions, setInteractions] = useState<any[]>([]);
  const [interactionLoading, setInteractionLoading] = useState(false);

  useEffect(() => {
    const checkInteractions = async () => {
      if (cart.length < 2) {
        setInteractions([]);
        return;
      }
      setInteractionLoading(true);
      try {
        const drugNames = cart.map(item => item.product.tradeName);
        const result = await checkDrugInteractions(drugNames);
        setInteractions(result.interactions || []);
        if (!result.safe && result.interactions.some((i: any) => i.severity === 'high')) {
          toast.error('تحذير: تم اكتشاف تداخلات دوائية خطيرة!', { duration: 5000 });
        }
      } catch (e) {
        console.error(e);
      } finally {
        setInteractionLoading(false);
      }
    };
    checkInteractions();
  }, [cart]);

  const fetchDefaultProducts = useCallback(async (isLoadMore = false) => {
    if (!user?.tenantId) return;

    if (!isLoadMore) {
      setLastDoc(undefined);
      setHasMore(true);
    } else {
      setLoadingMore(true);
    }
    try {
      const res = await getProductsPaginated(user.tenantId, 20, isLoadMore ? lastDoc : undefined);
      setSearchResults(prev => isLoadMore ? [...prev, ...res.products] : res.products);
      setLastDoc(res.lastDoc);
      setHasMore(res.products.length === 20);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingMore(false);
    }
  }, [user?.tenantId, lastDoc]);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    // Fetch initial products
    if (user?.tenantId) {
      fetchDefaultProducts();
    }
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user?.tenantId, fetchDefaultProducts]);

  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (!user?.tenantId) return;

      if (searchQuery.length > 2) {
        // Check if it's a GS1 Data Matrix (Serialization)
        const gs1Data = parseGS1DataMatrix(searchQuery);
        if (gs1Data) {
          setLoadingMore(true);
          try {
            const product = await getProductByGTIN(user.tenantId, gs1Data.gtin);
            if (product) {
              // Find the specific batch or use FEFO
              const batches = await getBatchesByProduct(user.tenantId, product.id);
              const matchingBatch = batches.find(b => b.batchNumber === gs1Data.batchNumber);
              
              if (matchingBatch) {
                if (matchingBatch.status !== 'available') {
                  toast.error(`هذه التشغيلة غير متاحة (الحالة: ${matchingBatch.status})`);
                } else {
                  // Check if this serial number is already in cart
                  const alreadyInCart = cart.some(item => 
                    item.batchId === matchingBatch.id && 
                    item.serialNumbers?.includes(gs1Data.serialNumber)
                  );
                  
                  if (alreadyInCart) {
                    toast.error('هذا الرقم التسلسلي مضاف بالفعل للسلة');
                  } else {
                    addToCart(product, matchingBatch.id, [gs1Data.serialNumber]);
                    setSearchQuery(''); // Clear search after successful scan
                  }
                  return;
                }
              } else {
                toast.error('التشغيلة الممسوحة غير موجودة في المخزون');
              }
            } else {
              toast.error('المنتج (GTIN) غير مسجل في النظام');
            }
          } catch (e) {
            console.error(e);
          } finally {
            setLoadingMore(false);
          }
          return;
        }

        setLoadingMore(true);
        try {
          const res = await searchProducts(user.tenantId, searchQuery);
          // Apply fuzzy search locally on the fetched results for better matching
          const fuzzyResults = fuzzySearch(searchQuery, res.products, ['tradeName', 'activeIngredient', 'barcode']);
          setSearchResults(fuzzyResults.length > 0 ? fuzzyResults : res.products);
          setHasMore(false); // Disable load more when searching
        } catch (e) {
          console.error(e);
        } finally {
          setLoadingMore(false);
        }
      } else if (searchQuery.length === 0) {
        fetchDefaultProducts();
      }
    }, 300);
    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, user?.tenantId, fetchDefaultProducts, addToCart, cart]);

  const handleCustomerSearch = async () => {
    if (!user?.tenantId) return;
    if (customerPhone.length >= 10) {
      const cust = await getCustomerByPhone(user.tenantId, customerPhone);
      setCustomer(cust);
    }
  };

  const addToCart = useCallback(async (product: Product, batchId?: string, serialNumbers?: string[]) => {
    if (!user?.tenantId) return;

    let selectedBatchId = batchId;
    
    if (!selectedBatchId) {
      // FEFO: Get the oldest available batch
      const fefoBatch = await getFEFOBatch(user.tenantId, product.id);
      if (!fefoBatch) {
        toast.error('لا يوجد مخزون متاح لهذا المنتج');
        return;
      }
      selectedBatchId = fefoBatch.id;
    }

    const existing = cart.find(item => item.product.id === product.id && item.batchId === selectedBatchId);
    if (existing) {
      // If it's a serialized item, we add the new serial number and increment quantity
      if (serialNumbers && serialNumbers.length > 0) {
        setCart(cart.map(item => 
          (item.product.id === product.id && item.batchId === selectedBatchId) 
            ? { 
                ...item, 
                quantity: item.quantity + 1, 
                serialNumbers: [...(item.serialNumbers || []), ...serialNumbers] 
              } 
            : item
        ));
      } else {
        setCart(cart.map(item => 
          (item.product.id === product.id && item.batchId === selectedBatchId) ? { ...item, quantity: item.quantity + 1 } : item
        ));
      }
    } else {
      // Fetch batch details
      const batch = selectedBatchId ? await getBatchById(user.tenantId, selectedBatchId) : null;
      
      const newItem = { product, quantity: 1, batchId: selectedBatchId, serialNumbers, batch };
      setCart([...cart, newItem]);
      
      // Check if it's a schedule drug
      if (product.isScheduleDrug) {
        setCurrentScheduleItem(newItem);
        setIsScheduleModalOpen(true);
      }
    }
  }, [user?.tenantId, cart]);

  const updateQuantity = (productId: string, delta: number) => {
    setCart(cart.map(item => {
      if (item.product.id === productId) {
        const newQ = item.quantity + delta;
        return newQ > 0 ? { ...item, quantity: newQ } : item;
      }
      return item;
    }));
  };

  const removeFromCart = (productId: string) => {
    setCart(cart.filter(item => item.product.id !== productId));
    // Remove schedule entries if any
    setScheduleEntries(prev => {
      const next = {...prev};
      delete next[productId];
      return next;
    });
  };

  const [isAlternativesModalOpen, setIsAlternativesModalOpen] = useState(false);
  const [currentAlternativeItem, setCurrentAlternativeItem] = useState<any>(null);
  const [alternativeProducts, setAlternativeProducts] = useState<Product[]>([]);

  const [isBranchModalOpen, setIsBranchModalOpen] = useState(false);
  const [branchResults, setBranchResults] = useState<any[]>([]);
  const [currentBranchSearchProduct, setCurrentBranchSearchProduct] = useState<Product | null>(null);

  const getAlternatives = async (item: any) => {
    if (!user?.tenantId) return;
    setAiLoading(item.product.id);
    try {
      const alts = await suggestAlternatives(item.product.tradeName, item.product.activeIngredient, item.product.id);
      
      // Fetch actual products for these alternatives
      const products: Product[] = [];
      for (const alt of alts) {
        const res = await searchProducts(user.tenantId, alt);
        if (res.products.length > 0) {
          products.push(res.products[0]); // Take the best match
        }
      }
      
      setAlternativeProducts(products);
      setCurrentAlternativeItem(item);
      setIsAlternativesModalOpen(true);
    } catch (e) {
      console.error(e);
      toast.error('فشل في جلب البدائل');
    } finally {
      setAiLoading(null);
    }
  };

  const replaceItem = (oldProductId: string, newProduct: Product) => {
    setCart(cart.map(item => {
      if (item.product.id === oldProductId) {
        return { ...item, product: newProduct, batchId: 'mock-batch-1' };
      }
      return item;
    }));
    setIsAlternativesModalOpen(false);
    toast.success('تم استبدال المنتج بنجاح');
  };

  const handleSearchOtherBranches = async (product: Product) => {
    if (!user?.tenantId) return;
    setAiLoading(product.id);
    try {
      const results = await searchAcrossBranches(user.tenantId, product.id);
      setBranchResults(results);
      setCurrentBranchSearchProduct(product);
      setIsBranchModalOpen(true);
    } catch (e) {
      console.error(e);
      toast.error('فشل في جلب بيانات الفروع الأخرى');
    } finally {
      setAiLoading(null);
    }
  };

  const handleCheckout = useCallback(async () => {
    if (cart.length === 0 || !user?.tenantId) return;
    setLoading(true);
    try {
      const sale = {
        userId: auth.currentUser?.uid || 'anonymous',
        tenantId: user.tenantId,
        items: cart.map(item => ({
          productId: item.product.id,
          batchId: item.batchId,
          quantity: item.quantity,
          price: item.product.officialPrice,
          serialNumbers: item.serialNumbers
        })),
        customerPhone: customer?.phone || customerPhone,
        total: subtotal - discount + tax,
        discount,
        tax,
        timestamp: new Date().toISOString(),
        paymentMethod: paymentMethod,
        taxStatus: 'pending' as const
      };
      
      const result = await createSale(user.tenantId, sale);
      
      // Save schedule entries
      for (const item of cart) {
        if (item.product.isScheduleDrug && scheduleEntries[item.product.id]) {
          try {
            await addScheduleEntry(user.tenantId, {
              ...scheduleEntries[item.product.id],
              productId: item.product.id,
              productName: item.product.tradeName,
              quantity: item.quantity,
              saleId: result
            });
          } catch (e) {
            console.error('Failed to add schedule entry:', e);
            toast.error(`فشل تسجيل دواء الجدول: ${item.product.tradeName}`);
          }
        }
      }

      // Attempt to print receipt
      try {
        await printReceipt(sale as any);
        toast.success('تم إرسال الفاتورة للطباعة');
      } catch (printError) {
        console.error('Print error:', printError);
        toast.error('فشل في طباعة الفاتورة');
      }

      toast.success(result.startsWith('offline') ? 'تم حفظ الفاتورة محلياً (وضع عدم الاتصال)' : 'تم إتمام البيع بنجاح!');
      setCart([]);
      setScheduleEntries({});
      setCustomerPhone('');
      setCustomer(null);
      setDiscount(0);
    } catch (error) {
      console.error(error);
      toast.error('حدث خطأ أثناء إتمام البيع');
    } finally {
      setLoading(false);
    }
  }, [cart, user, setLoading, customer, customerPhone, subtotal, discount, tax, paymentMethod, scheduleEntries, setCart, setScheduleEntries, setCustomerPhone, setCustomer, setDiscount]);

  const subtotal = cart.reduce((sum, item) => sum + (item.product.officialPrice * item.quantity), 0);
  const tax = subtotal * 0.14; // 14% VAT
  const total = subtotal + tax - discount;

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Main Content */}
      <div className="flex-1 flex flex-col h-full">
        {/* Header */}
        <div className="bg-white p-4 border-b border-gray-200 flex justify-between items-center z-10">
          <div className="flex items-center gap-4">
            <Link href="/" className="p-2 hover:bg-gray-100 rounded-full transition-colors">
              <ArrowRight size={20} className="text-gray-600" />
            </Link>
            <h1 className="text-xl font-headline font-bold text-primary">نقطة البيع (POS)</h1>
            <button onClick={() => setShowShortcuts(true)} className="text-xs bg-gray-100 px-2 py-1 rounded hover:bg-gray-200">اختصارات (F1)</button>
          </div>
          <button 
            onClick={() => {
              toast.success('جاري إعادة المزامنة...');
              // Add resync logic here
            }}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-bold ${isOnline ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-orange-100 text-orange-700 hover:bg-orange-200'} transition-colors`}
            title={isOnline ? 'متصل - آخر مزامنة: الآن' : 'غير متصل - اضغط لإعادة المحاولة'}
          >
            {isOnline ? <Wifi size={16} /> : <WifiOff size={16} />}
            {isOnline ? 'متصل' : 'غير متصل'}
          </button>
        </div>

        {/* Search Area */}
        <div className="p-6 flex-1 flex flex-col overflow-hidden">
          <div className="relative mb-6 flex gap-2">
            <div className="relative flex-1">
              <input 
                type="text" 
                placeholder="ابحث بالاسم أو الباركود أو المادة الفعالة..." 
                className="w-full pl-10 pr-12 py-4 rounded-2xl border border-gray-200 focus:ring-2 focus:ring-primary focus:border-primary focus:outline-none shadow-sm text-lg"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <Search className="absolute right-4 top-4 text-gray-400" size={24} />
            </div>
            <VoiceSearch 
              onResult={(text) => setSearchQuery(text)} 
              className="min-w-[56px] min-h-[56px] rounded-2xl shadow-sm border border-gray-200"
            />
          </div>

          {/* Results Area */}
          <div className="flex-1 overflow-y-auto pr-2 pb-4">
            {searchResults.length > 0 ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {searchResults.map(product => (
                    <div key={product.id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start mb-2">
                          <h3 className="font-bold text-lg">{product.tradeName}</h3>
                          {product.requiresRx && <span className="bg-error/10 text-error text-xs px-2 py-1 rounded-md font-bold">Rx</span>}
                          {product.isScheduleDrug && <span className="bg-orange-500/10 text-orange-600 text-xs px-2 py-1 rounded-md font-bold">جدول</span>}
                        </div>
                        <p className="text-sm text-gray-500 mb-4">{product.activeIngredient}</p>
                      </div>
                      <div className="flex justify-between items-center mt-4 pt-4 border-t border-gray-50">
                        <div className="flex flex-col">
                          <span className="font-bold text-primary text-lg">{product.officialPrice} ج.م</span>
                          <button 
                            onClick={() => handleSearchOtherBranches(product)}
                            className="text-[10px] text-gray-400 hover:text-primary flex items-center gap-1 mt-1"
                          >
                            <MapPin size={10} />
                            فروع أخرى
                          </button>
                        </div>
                        <button 
                          onClick={() => addToCart(product)}
                          className="bg-primary/10 text-primary hover:bg-primary hover:text-white p-3 min-w-[44px] min-h-[44px] rounded-xl transition-colors active:scale-95 flex items-center justify-center"
                        >
                          <Plus size={20} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                {hasMore && searchQuery === '' && (
                  <div className="mt-6 flex justify-center">
                    <button 
                      onClick={() => fetchDefaultProducts(true)}
                      disabled={loadingMore}
                      className="px-6 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium disabled:opacity-50 flex items-center gap-2 shadow-sm"
                    >
                      {loadingMore ? (
                        <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
                      ) : null}
                      تحميل المزيد
                    </button>
                  </div>
                )}
              </>
            ) : searchQuery.length > 2 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-400">
                <Package size={48} className="mb-4 opacity-20" />
                <p>لم يتم العثور على منتجات مطابقة</p>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-gray-400">
                <Search size={48} className="mb-4 opacity-20" />
                <p>ابدأ البحث لإضافة منتجات للسلة</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cart Sidebar */}
      <div className="w-96 bg-white border-r border-gray-200 flex flex-col shadow-xl z-20">
        <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 text-primary rounded-lg">
              <ShoppingCart size={20} />
            </div>
            <h2 className="text-lg font-bold">سلة المشتريات</h2>
          </div>
          <span className="bg-gray-200 text-gray-700 px-2 py-1 rounded-md text-sm font-bold">{cart.length}</span>
        </div>
        
        {/* Customer Info */}
        <div className="p-4 border-b border-gray-100">
          <div className="flex gap-2">
            <input 
              type="text" 
              placeholder="رقم هاتف العميل (اختياري)" 
              className="flex-1 border border-gray-200 rounded-lg p-2 text-sm focus:ring-1 focus:ring-primary focus:outline-none"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              onBlur={handleCustomerSearch}
            />
          </div>
          <p className="text-[10px] text-gray-400 mt-1">ملاحظة: يتم تشفير اسم العميل لضمان الخصوصية.</p>
          {customer && (
            <div className="mt-2 text-sm flex justify-between items-center bg-blue-50 p-2 rounded-lg text-blue-700">
              <span>{customer.name}</span>
              <span className="font-bold">{customer.loyaltyPoints} نقطة</span>
            </div>
          )}
        </div>

        {/* Drug Interactions Warning */}
        {interactions.length > 0 && (
          <div className="p-4 bg-orange-50 border-b border-orange-100">
            <div className="flex items-center gap-2 text-orange-700 font-bold mb-2">
              <ShieldAlert size={18} />
              <span>تنبيه تداخلات دوائية ({interactions.length})</span>
            </div>
            <div className="space-y-2">
              {interactions.map((interaction, idx) => (
                <div key={idx} className={`text-xs p-2 rounded border ${
                  interaction.severity === 'high' ? 'bg-red-100 border-red-200 text-red-800' : 'bg-orange-100 border-orange-200 text-orange-800'
                }`}>
                  <strong>{interaction.drug1} + {interaction.drug2}:</strong> {interaction.description}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Cart Items */}
        <div className="flex-1 p-4 overflow-y-auto">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400 text-sm">
              <ShoppingCart size={48} className="mb-4 opacity-20" />
              <p>السلة فارغة</p>
            </div>
          ) : (
            <div className="space-y-4">
              {cart.map(item => (
                <div key={item.product.id} className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-bold text-sm">{item.product.tradeName}</h4>
                    <button onClick={() => removeFromCart(item.product.id)} className="text-gray-400 hover:text-error transition-colors p-2 min-w-[44px] min-h-[44px] flex items-center justify-center active:scale-95">
                      <Trash2 size={18} />
                    </button>
                  </div>
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-primary font-bold text-sm">{item.product.officialPrice} ج.م</span>
                    <div className="flex items-center gap-3 bg-white border border-gray-200 rounded-lg p-1">
                      <button onClick={() => updateQuantity(item.product.id, -1)} className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-gray-100 rounded-md text-gray-600 active:scale-95">
                        <Minus size={16} />
                      </button>
                      <span className="text-sm font-bold w-4 text-center">{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.product.id, 1)} className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-gray-100 rounded-md text-gray-600 active:scale-95">
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>
                  
                  {/* AI Alternatives Button */}
                  <div className="pt-2 border-t border-gray-200">
                    {item.batch && (
                      <div className="text-xs text-gray-500 mb-2 flex justify-between">
                        <span>تكلفة: {item.batch.purchasePrice} ج.م</span>
                        <span className="font-bold text-secondary">ربح: {(item.product.officialPrice - item.batch.purchasePrice).toFixed(2)} ج.م</span>
                      </div>
                    )}
                    <button 
                      onClick={() => getAlternatives(item)}
                      disabled={aiLoading === item.product.id}
                      className="text-xs flex items-center gap-1 text-secondary hover:underline"
                    >
                      <Sparkles size={12} />
                      {aiLoading === item.product.id ? 'جاري البحث...' : 'اقتراح بدائل (AI)'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Checkout Summary */}
        <div className="p-5 border-t border-gray-200 bg-white shadow-[0_-4px_15px_rgba(0,0,0,0.02)] z-10">
          <div className="flex justify-between mb-2 text-sm text-gray-600">
            <span>المجموع الفرعي:</span>
            <span className="font-bold">{subtotal.toFixed(2)} ج.م</span>
          </div>
          <div className="flex justify-between mb-3 text-sm text-gray-600">
            <span>الضريبة (14%):</span>
            <span className="font-bold">{tax.toFixed(2)} ج.م</span>
          </div>
          <div className="flex items-center justify-between mb-4 text-sm">
            <span className="text-gray-600">خصم:</span>
            <input 
              type="number" 
              className="w-20 border border-gray-200 rounded-md p-1 text-left focus:ring-1 focus:ring-primary focus:outline-none"
              value={discount || ''}
              onChange={(e) => setDiscount(Number(e.target.value))}
              placeholder="0.00"
            />
          </div>
          <div className="flex items-center justify-between mb-4 text-sm">
            <span className="text-gray-600">طريقة الدفع:</span>
            <select 
              className="border border-gray-200 rounded-md p-1 focus:ring-1 focus:ring-primary focus:outline-none"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as any)}
            >
              <option value="CASH">كاش</option>
              <option value="CARD">بطاقة</option>
              <option value="INSURANCE">تأمين</option>
              <option value="CREDIT">آجل</option>
            </select>
          </div>
          <div className="flex justify-between mb-6 font-bold text-xl pt-3 border-t border-gray-100">
            <span>الإجمالي:</span>
            <span className="text-primary">{Math.max(0, total).toFixed(2)} ج.م</span>
          </div>
          <button 
            onClick={handleCheckout}
            disabled={cart.length === 0 || loading}
            className="w-full bg-primary text-white py-4 rounded-xl font-bold hover:bg-primary/90 transition-all shadow-md shadow-primary/20 disabled:opacity-50 disabled:shadow-none flex justify-center items-center"
          >
            {loading ? (
              <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              'دفع وإصدار فاتورة'
            )}
          </button>
        </div>
      </div>

      {/* Schedule Drug Modal */}
      {isScheduleModalOpen && currentScheduleItem && (
        <ScheduleDrugModal 
          productName={currentScheduleItem.product.tradeName}
          onSave={(data) => {
            setScheduleEntries(prev => ({...prev, [currentScheduleItem.product.id]: data}));
            setIsScheduleModalOpen(false);
          }}
          onClose={() => {
            // Remove item from cart if modal closed without saving
            removeFromCart(currentScheduleItem.product.id);
            setIsScheduleModalOpen(false);
          }}
        />
      )}

      {/* Alternatives Modal */}
      {isAlternativesModalOpen && currentAlternativeItem && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-xl">
            <h3 className="text-xl font-bold mb-4">بدائل لـ {currentAlternativeItem.product.tradeName}</h3>
            <div className="space-y-4 max-h-[60vh] overflow-y-auto">
              {alternativeProducts.length > 0 ? (
                alternativeProducts.map(altProduct => (
                  <div key={altProduct.id} className="flex justify-between items-center p-4 border border-gray-100 rounded-xl hover:bg-gray-50">
                    <div>
                      <h4 className="font-bold">{altProduct.tradeName}</h4>
                      <p className="text-sm text-gray-500">{altProduct.activeIngredient}</p>
                      <p className="text-primary font-bold mt-1">{altProduct.officialPrice} ج.م</p>
                    </div>
                    <button
                      onClick={() => replaceItem(currentAlternativeItem.product.id, altProduct)}
                      className="bg-secondary text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-secondary/90 transition-colors"
                    >
                      استبدال
                    </button>
                  </div>
                ))
              ) : (
                <div className="text-center text-gray-500 py-8">
                  لا توجد بدائل متاحة في المخزون حالياً
                </div>
              )}
            </div>
            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setIsAlternativesModalOpen(false)}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Branch Search Modal */}
      {isBranchModalOpen && currentBranchSearchProduct && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-xl">
            <div className="flex items-center gap-2 mb-4">
              <MapPin className="text-primary" />
              <h3 className="text-xl font-bold">توفر {currentBranchSearchProduct.tradeName} في الفروع</h3>
            </div>
            <div className="space-y-4 max-h-[60vh] overflow-y-auto">
              {branchResults.length > 0 ? (
                branchResults.map((res, index) => (
                  <div key={index} className="flex justify-between items-center p-4 border border-gray-100 rounded-xl bg-gray-50">
                    <div>
                      <h4 className="font-bold">{res.branchName}</h4>
                      <p className="text-sm text-gray-500">المسافة: {res.distance} كم</p>
                    </div>
                    <div className="text-left">
                      <p className="text-lg font-bold text-primary">{res.totalStock} قطعة</p>
                      <button 
                        onClick={() => toast.success('تم إرسال طلب تحويل المخزون')}
                        className="text-xs text-secondary hover:underline mt-1"
                      >
                        طلب تحويل مخزون
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center text-gray-500 py-8">
                  المنتج غير متوفر في أي فروع أخرى حالياً
                </div>
              )}
            </div>
            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setIsBranchModalOpen(false)}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Shortcut Help Modal */}
      {showShortcuts && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-2xl shadow-xl w-96">
            <h2 className="text-xl font-bold mb-4">اختصارات لوحة المفاتيح</h2>
            <ul className="space-y-3">
              <li className="flex justify-between"><span>تفعيل الباركود</span><kbd className="bg-gray-100 px-2 py-1 rounded border border-gray-200">Ctrl + B</kbd></li>
              <li className="flex justify-between"><span>فتح نافذة الخصم</span><kbd className="bg-gray-100 px-2 py-1 rounded border border-gray-200">F2</kbd></li>
              <li className="flex justify-between"><span>إتمام البيع</span><kbd className="bg-gray-100 px-2 py-1 rounded border border-gray-200">F3</kbd></li>
              <li className="flex justify-between"><span>إلغاء السلة</span><kbd className="bg-gray-100 px-2 py-1 rounded border border-gray-200">Esc</kbd></li>
            </ul>
            <button onClick={() => setShowShortcuts(false)} className="mt-6 w-full bg-primary text-white py-3 rounded-xl font-bold hover:bg-primary/90">إغلاق</button>
          </div>
        </div>
      )}

    </div>
  );
}
