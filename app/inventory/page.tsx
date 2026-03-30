'use client';

import { useState, useEffect, useMemo } from 'react';
import { Search, Filter, AlertTriangle, Package, ArrowRight, Eye, Loader2, ShieldCheck, History, ArrowLeftRight } from 'lucide-react';
import { searchProducts, getProductsPaginated } from '@/services/productService';
import { getExpiredBatches, getExpiringBatches } from '@/services/batchService';
import { Product } from '@/types';
import Link from 'next/link';
import { useUserStore } from '@/store/userStore';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useInView } from 'react-intersection-observer';
import BranchTree from '@/components/BranchTree';

const PAGE_SIZE = 20;

export default function Inventory() {
  const { user } = useUserStore();
  const { ref, inView } = useInView();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'expired' | 'expiring' | 'low_stock'>('all');
  const [advancedFilters, setAdvancedFilters] = useState({
    category: '',
    minPrice: '',
    maxPrice: '',
    stockLevel: '',
    expiryFrom: '',
    expiryTo: ''
  });
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState('all');

  // Mock branches
  const branches = [
    { id: 'all', name: 'جميع الفروع' },
    { id: 'branch1', name: 'فرع القاهرة' },
    { id: 'branch2', name: 'فرع الإسكندرية' },
  ];

  // Infinite Query for Products
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    status,
    refetch
  } = useInfiniteQuery({
    queryKey: ['inventory', user?.tenantId, filter, searchQuery],
    queryFn: async ({ pageParam }) => {
      if (!user?.tenantId) return { products: [], lastDoc: null };

      if (filter === 'all') {
        if (searchQuery.trim() !== '') {
          const res = await searchProducts(user.tenantId, searchQuery);
          return { products: res.products, lastDoc: null };
        } else {
          const res = await getProductsPaginated(user.tenantId, PAGE_SIZE, pageParam);
          return res;
        }
      } else if (filter === 'expired') {
        const res = await getExpiredBatches(user.tenantId, PAGE_SIZE, pageParam);
        const mappedProducts = res.batches.map(b => ({ 
          id: b.productId, 
          tradeName: `Batch: ${b.batchNumber}`, 
          activeIngredient: `Expiry: ${b.expiryDate}`, 
          officialPrice: b.purchasePrice, 
          requiresRx: false, 
          category: 'Expired', 
          barcode: '', 
          avgDailySales: 0 
        } as Product));
        return { products: mappedProducts, lastDoc: res.lastDoc };
      } else if (filter === 'expiring') {
        const res = await getExpiringBatches(user.tenantId, 30, PAGE_SIZE, pageParam);
        const mappedProducts = res.batches.map(b => ({ 
          id: b.productId, 
          tradeName: `Batch: ${b.batchNumber}`, 
          activeIngredient: `Expiry: ${b.expiryDate}`, 
          officialPrice: b.purchasePrice, 
          requiresRx: false, 
          category: 'Expiring', 
          barcode: '', 
          avgDailySales: 0 
        } as Product));
        return { products: mappedProducts, lastDoc: res.lastDoc };
      }
      
      return { products: [], lastDoc: null };
    },
    initialPageParam: undefined as any,
    getNextPageParam: (lastPage) => lastPage.lastDoc || undefined,
    enabled: !!user?.tenantId,
  });

  useEffect(() => {
    if (inView && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const allProducts = useMemo(() => {
    return data?.pages.flatMap(page => page.products) || [];
  }, [data]);

  const filteredProducts = allProducts.filter(product => {
    if (advancedFilters.category && product.category !== advancedFilters.category) return false;
    if (advancedFilters.minPrice && product.officialPrice < parseFloat(advancedFilters.minPrice)) return false;
    if (advancedFilters.maxPrice && product.officialPrice > parseFloat(advancedFilters.maxPrice)) return false;
    
    if (advancedFilters.stockLevel) {
      const totalStock = Object.values(product.branchStock || {}).reduce((a, b) => a + b, 0);
      if (advancedFilters.stockLevel === 'low' && totalStock >= 10) return false;
      if (advancedFilters.stockLevel === 'medium' && (totalStock < 10 || totalStock > 50)) return false;
      if (advancedFilters.stockLevel === 'high' && totalStock <= 50) return false;
    }
    
    return true;
  });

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
              <h1 className="text-3xl font-headline font-bold text-on-surface">إدارة المخزون</h1>
              <p className="text-gray-500 text-sm mt-1">مراقبة وتحديث كميات الأدوية والصلاحيات</p>
            </div>
          </div>
          <div className="flex gap-3">
            <Link href="/inventory/compliance" className="bg-orange-500 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-orange-600 transition-colors shadow-sm flex items-center gap-2">
              <ShieldCheck size={20} />
              إدارة الامتثال (EDA)
            </Link>
            <Link href="/inventory/traceability" className="bg-secondary text-white px-6 py-2.5 rounded-xl font-bold hover:bg-secondary/90 transition-colors shadow-sm flex items-center gap-2">
              <History size={20} />
              سجل التتبع
            </Link>
            <Link href="/purchase" className="bg-primary text-white px-6 py-2.5 rounded-xl font-bold hover:bg-primary/90 transition-colors shadow-sm">
              إضافة مشتريات جديدة
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
              <h2 className="font-bold mb-4">الفروع</h2>
              <BranchTree branches={branches} onSelect={setSelectedBranch} />
            </div>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3">
            {/* Filters & Search */}
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 mb-6">
          <div className="flex flex-col md:flex-row gap-4 mb-4">
            <div className="relative flex-1">
              <input 
                type="text" 
                placeholder="ابحث بالاسم أو الباركود..." 
                className="w-full pl-10 pr-12 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary focus:outline-none"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <Search className="absolute right-4 top-3.5 text-gray-400" size={20} />
            </div>
            
            <button 
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className={`px-4 py-3 rounded-xl border transition-colors flex items-center gap-2 font-bold ${showAdvancedFilters ? 'bg-primary/10 border-primary text-primary' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}
            >
              <Filter size={20} />
              فلاتر متقدمة
            </button>
          </div>

          {showAdvancedFilters && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-gray-100 mb-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">الفئة</label>
                <select 
                  className="w-full p-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary focus:outline-none"
                  value={advancedFilters.category}
                  onChange={(e) => setAdvancedFilters({...advancedFilters, category: e.target.value})}
                >
                  <option value="">الكل</option>
                  <option value="مسكنات">مسكنات</option>
                  <option value="مضادات حيوية">مضادات حيوية</option>
                  <option value="فيتامينات">فيتامينات</option>
                  <option value="أدوية قلب">أدوية قلب</option>
                </select>
              </div>
              
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">السعر (ج.م)</label>
                <div className="flex items-center gap-2">
                  <input 
                    type="number" 
                    placeholder="من" 
                    className="w-full p-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary focus:outline-none"
                    value={advancedFilters.minPrice}
                    onChange={(e) => setAdvancedFilters({...advancedFilters, minPrice: e.target.value})}
                  />
                  <span className="text-gray-400">-</span>
                  <input 
                    type="number" 
                    placeholder="إلى" 
                    className="w-full p-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary focus:outline-none"
                    value={advancedFilters.maxPrice}
                    onChange={(e) => setAdvancedFilters({...advancedFilters, maxPrice: e.target.value})}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">مستوى المخزون</label>
                <select 
                  className="w-full p-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary focus:outline-none"
                  value={advancedFilters.stockLevel}
                  onChange={(e) => setAdvancedFilters({...advancedFilters, stockLevel: e.target.value})}
                >
                  <option value="">الكل</option>
                  <option value="low">منخفض (أقل من 10)</option>
                  <option value="medium">متوسط (10 - 50)</option>
                  <option value="high">مرتفع (أكثر من 50)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">تاريخ الصلاحية</label>
                <div className="flex items-center gap-2">
                  <input 
                    type="date" 
                    className="w-full p-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary focus:outline-none text-sm"
                    value={advancedFilters.expiryFrom}
                    onChange={(e) => setAdvancedFilters({...advancedFilters, expiryFrom: e.target.value})}
                  />
                  <span className="text-gray-400">-</span>
                  <input 
                    type="date" 
                    className="w-full p-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary focus:outline-none text-sm"
                    value={advancedFilters.expiryTo}
                    onChange={(e) => setAdvancedFilters({...advancedFilters, expiryTo: e.target.value})}
                  />
                </div>
              </div>
              
              <div className="lg:col-span-4 flex justify-end">
                <button 
                  onClick={() => setAdvancedFilters({category: '', minPrice: '', maxPrice: '', stockLevel: '', expiryFrom: '', expiryTo: ''})}
                  className="text-sm text-gray-500 hover:text-error transition-colors px-4 py-2"
                >
                  مسح الفلاتر
                </button>
              </div>
            </div>
          )}
          
          <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0">
            <button 
              onClick={() => setFilter('all')}
              className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-colors ${filter === 'all' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              الكل
            </button>
            <button 
              onClick={() => setFilter('low_stock')}
              className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${filter === 'low_stock' ? 'bg-orange-500 text-white' : 'bg-orange-50 text-orange-700 hover:bg-orange-100'}`}
            >
              <Package size={16} />
              نواقص
            </button>
            <button 
              onClick={() => setFilter('expiring')}
              className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${filter === 'expiring' ? 'bg-yellow-500 text-white' : 'bg-yellow-50 text-yellow-700 hover:bg-yellow-100'}`}
            >
              <AlertTriangle size={16} />
              قريب الانتهاء
            </button>
            <button 
              onClick={() => setFilter('expired')}
              className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${filter === 'expired' ? 'bg-error text-white' : 'bg-error/10 text-error hover:bg-error/20'}`}
            >
              <AlertTriangle size={16} />
              منتهي الصلاحية
            </button>
          </div>
        </div>

        {/* Inventory Table/Grid */}
        {status === 'pending' ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 flex justify-center">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 flex flex-col items-center justify-center text-gray-400">
            <Package size={48} className="mb-4 opacity-20" />
            <p className="text-lg">لا توجد منتجات تطابق معايير البحث</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 text-sm font-label">
                  <tr>
                    <th className="p-4 font-normal">المنتج</th>
                    <th className="p-4 font-normal">الباركود</th>
                    <th className="p-4 font-normal">السعر الرسمي</th>
                    <th className="p-4 font-normal">الصلاحية</th>
                    <th className="p-4 font-normal">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredProducts.map(product => (
                    <tr key={product.id} className="hover:bg-gray-50 transition-colors">
                      <td className="p-4">
                        <div className="font-bold text-on-surface">{product.tradeName}</div>
                        <div className="text-xs text-gray-500">{product.activeIngredient}</div>
                      </td>
                      <td className="p-4 text-sm font-mono text-gray-600">{product.barcode || '---'}</td>
                      <td className="p-4 font-bold text-primary">{product.officialPrice} ج.م</td>
                      <td className="p-4">
                        {/* Expiry Progress Bar */}
                        <div className="w-24 h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full bg-green-500" style={{ width: '70%' }}></div>
                        </div>
                        <span className="text-xs text-gray-500 mt-1">متبقي 6 أشهر</span>
                      </td>
                      <td className="p-4 flex gap-2">
                        <Link href={`/product/${product.id}`} className="text-secondary hover:underline text-sm flex items-center gap-1">
                          <Eye size={14} />
                          التفاصيل
                        </Link>
                        <button 
                          onClick={() => alert(`تحويل المنتج: ${product.tradeName}`)}
                          className="text-primary hover:underline text-sm flex items-center gap-1"
                        >
                          <ArrowLeftRight size={14} />
                          تحويل
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            {/* Infinite Scroll Trigger */}
            <div ref={ref} className="p-8 flex justify-center">
              {isFetchingNextPage ? (
                <Loader2 className="w-6 h-6 text-primary animate-spin" />
              ) : hasNextPage ? (
                <span className="text-gray-400 text-sm">اسحب للمزيد...</span>
              ) : (
                <span className="text-gray-400 text-sm">نهاية القائمة</span>
              )}
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  </div>
  );
}
