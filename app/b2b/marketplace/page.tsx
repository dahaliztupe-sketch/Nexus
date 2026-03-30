'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, ShoppingCart, Filter, ArrowRight, Package, TrendingUp, ShieldCheck, Loader2, Star } from 'lucide-react';
import { searchMarketplace, getSuppliers, placeMarketplaceOrder } from '@/services/supplierService';
import { Supplier } from '@/types';
import { useUserStore } from '@/store/userStore';
import Link from 'next/link';
import toast from 'react-hot-toast';

export default function B2BMarketplace() {
  const { user } = useUserStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [offers, setOffers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [cart, setCart] = useState<any[]>([]);
  const [isOrdering, setIsOrdering] = useState(false);

  const cartTotal = cart.reduce((sum, item) => sum + (item.price * (1 - item.discount/100) * item.quantity), 0);

  const addToCart = (offer: any) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === offer.id);
      if (existing) {
        return prev.map(item => item.id === offer.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...offer, quantity: 1 }];
    });
    toast.success(`تمت إضافة ${offer.productName} للسلة`);
  };

  const handlePlaceOrder = async () => {
    if (!user?.tenantId || cart.length === 0) return;
    setIsOrdering(true);
    try {
      // Group by supplier for simplicity in this demo, or just place one big order
      const supplierName = cart[0].supplierName;
      await placeMarketplaceOrder(user.tenantId, {
        supplierName,
        items: cart.map(item => ({
          productName: item.productName,
          quantity: item.quantity,
          price: item.price,
          discount: item.discount
        })),
        total: cartTotal
      });
      toast.success('تم إرسال الطلبية بنجاح للمورد');
      setCart([]);
    } catch (e) {
      console.error(e);
      toast.error('فشل في إرسال الطلبية');
    } finally {
      setIsOrdering(false);
    }
  };

  const fetchSuppliers = useCallback(async () => {
    if (!user?.tenantId) return;
    const data = await getSuppliers(user.tenantId);
    setSuppliers(data);
  }, [user?.tenantId]);

  const handleSearch = useCallback(async (query: string) => {
    if (!user?.tenantId) return;
    setLoading(true);
    try {
      const results = await searchMarketplace(user.tenantId, query);
      setOffers(results);
    } catch (e) {
      console.error(e);
      toast.error('فشل في جلب العروض');
    } finally {
      setLoading(false);
    }
  }, [user?.tenantId]);

  useEffect(() => {
    if (user?.tenantId) {
      fetchSuppliers();
      handleSearch('');
    }
  }, [user?.tenantId, fetchSuppliers, handleSearch]);

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div className="flex items-center gap-4">
            <Link href="/" className="p-2 hover:bg-gray-200 rounded-full transition-colors bg-white border border-gray-200">
              <ArrowRight size={20} className="text-gray-600" />
            </Link>
            <div>
              <h1 className="text-3xl font-headline font-bold text-on-surface">سوق الموردين (B2B)</h1>
              <p className="text-gray-500 text-sm mt-1">قارن الأسعار واطلب طلبياتك من كبار الموردين في مصر</p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-xl font-bold">
            <TrendingUp size={20} />
            <span>أفضل الخصومات اليوم: 25%</span>
          </div>
        </div>

        {/* Search & Stats */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
          <div className="lg:col-span-3 bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="relative flex-1">
              <input 
                type="text" 
                placeholder="ابحث عن دواء أو مورد..." 
                className="w-full pl-10 pr-12 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary focus:outline-none"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  handleSearch(e.target.value);
                }}
              />
              <Search className="absolute right-4 top-3.5 text-gray-400" size={20} />
            </div>
            <button className="bg-gray-50 p-3 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-100 transition-colors">
              <Filter size={20} />
            </button>
          </div>
          
          <div 
            onClick={() => cart.length > 0 && handlePlaceOrder()}
            className={`cursor-pointer p-4 rounded-2xl shadow-sm flex items-center justify-between transition-all ${cart.length > 0 ? 'bg-secondary text-white hover:bg-secondary/90' : 'bg-gray-100 text-gray-400'}`}
          >
            <div>
              <p className="text-xs opacity-80">{isOrdering ? 'جاري الطلب...' : 'سلة المشتريات'}</p>
              <p className="text-xl font-bold">{cartTotal.toFixed(2)} ج.م</p>
            </div>
            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${cart.length > 0 ? 'bg-white/20' : 'bg-gray-200'}`}>
              <ShoppingCart size={24} />
            </div>
          </div>
        </div>

        {/* Offers Grid */}
        {loading ? (
          <div className="flex justify-center p-12">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {offers.length === 0 ? (
              <div className="col-span-full text-center py-12 text-gray-400">
                <Package size={64} className="mx-auto mb-4 opacity-10" />
                <p>لا توجد عروض مطابقة لبحثك حالياً</p>
              </div>
            ) : (
              offers.map(offer => (
                <div key={offer.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-shadow group">
                  <div className="p-5">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="font-bold text-lg text-on-surface group-hover:text-primary transition-colors">{offer.productName}</h3>
                        <div className="flex items-center gap-1 text-xs text-gray-500 mt-1">
                          <Star size={12} className="text-yellow-400 fill-yellow-400" />
                          <span>4.8</span>
                          <span className="mx-1">•</span>
                          <span>{offer.supplierName}</span>
                        </div>
                      </div>
                      <span className="bg-green-50 text-green-700 text-xs px-2 py-1 rounded-lg font-bold">خصم {offer.discount}%</span>
                    </div>

                    <div className="flex items-end justify-between mb-6">
                      <div>
                        <p className="text-xs text-gray-400 line-through">{offer.price.toFixed(2)} ج.م</p>
                        <p className="text-2xl font-bold text-primary">{(offer.price * (1 - offer.discount/100)).toFixed(2)} <span className="text-sm font-normal">ج.م</span></p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-gray-500">المخزون: {offer.stock}</p>
                        <p className="text-xs text-green-600 font-bold">توصيل خلال 24 ساعة</p>
                      </div>
                    </div>

                    <button 
                      onClick={() => addToCart(offer)}
                      className="w-full bg-primary text-white py-3 rounded-xl font-bold hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
                    >
                      <ShoppingCart size={18} />
                      إضافة للطلبية
                    </button>
                  </div>
                  <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex items-center gap-2 text-xs text-gray-500">
                    <ShieldCheck size={14} className="text-green-600" />
                    <span>مورد معتمد من هيئة الدواء المصرية</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Marketplace Info */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center shrink-0">
              <TrendingUp size={24} />
            </div>
            <div>
              <h4 className="font-bold mb-1">أفضل الأسعار</h4>
              <p className="text-sm text-gray-500">نقوم بمقارنة الأسعار من أكثر من 50 مورد معتمد لضمان أعلى هامش ربح لصيدليتك.</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-green-100 text-green-600 rounded-2xl flex items-center justify-center shrink-0">
              <ShieldCheck size={24} />
            </div>
            <div>
              <h4 className="font-bold mb-1">ضمان الجودة</h4>
              <p className="text-sm text-gray-500">جميع الموردين في المنصة مسجلون رسمياً ويخضعون لرقابة هيئة الدواء المصرية.</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-orange-100 text-orange-600 rounded-2xl flex items-center justify-center shrink-0">
              <Package size={24} />
            </div>
            <div>
              <h4 className="font-bold mb-1">تتبع الطلبيات</h4>
              <p className="text-sm text-gray-500">تتبع شحناتك في الوقت الفعلي واحصل على إشعارات فور وصولها لصيدليتك.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
