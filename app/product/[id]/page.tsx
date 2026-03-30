'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Package, ArrowRight, AlertTriangle, Activity, Link as LinkIcon, ShieldAlert, Edit3 } from 'lucide-react';
import { getProductById } from '@/services/productService';
import { getBatchesByProduct, quarantineBatch, adjustStock } from '@/services/batchService';
import { suggestAlternatives, suggestCrossSell } from '@/services/aiService';
import { predictDemand } from '@/services/predictiveService';
import { Product, InventoryBatch } from '@/types';
import { format } from 'date-fns';
import Link from 'next/link';
import { useUserStore } from '@/store/userStore';
import { useUiStore } from '@/store/uiStore';

export default function ProductDetails() {
  const { user } = useUserStore();
  const { addToast } = useUiStore();
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [product, setProduct] = useState<Product | null>(null);
  const [batches, setBatches] = useState<InventoryBatch[]>([]);
  const [alternatives, setAlternatives] = useState<string[]>([]);
  const [crossSells, setCrossSells] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [demandPrediction, setDemandPrediction] = useState<any>(null);
  const [predictionLoading, setPredictionLoading] = useState(false);

  const fetchProductData = useCallback(async () => {
    if (!id || !user?.tenantId) return;
    try {
      const prod = await getProductById(id, user.tenantId);
      if (prod) {
        setProduct(prod);
        const prodBatches = await getBatchesByProduct(id, user.tenantId);
        setBatches(prodBatches);

        // Fetch AI suggestions
        const alts = await suggestAlternatives(prod.tradeName, prod.activeIngredient, prod.id);
        setAlternatives(alts);

        const cross = await suggestCrossSell([prod.tradeName]);
        setCrossSells(cross);

        // Fetch demand prediction
        setPredictionLoading(true);
        const prediction = await predictDemand(user.tenantId, id, 7);
        setDemandPrediction(prediction);
        setPredictionLoading(false);
      }
    } catch (error) {
      console.error('Error fetching product details:', error);
    } finally {
      setLoading(false);
      setPredictionLoading(false);
    }
  }, [id, user?.tenantId]);

  useEffect(() => {
    fetchProductData();
  }, [fetchProductData]);

  const handleQuarantine = async (batchId: string) => {
    const reason = prompt('سبب الحجر الصحي:');
    if (!reason || !user?.tenantId) return;
    
    try {
      await quarantineBatch(user.tenantId, batchId, reason);
      addToast('تم نقل الدفعة للحجر الصحي بنجاح', 'success');
      fetchProductData();
    } catch (error) {
      addToast('فشل نقل الدفعة للحجر الصحي', 'error');
    }
  };

  const handleAdjustStock = async (batchId: string, currentQty: number) => {
    const newQtyStr = prompt('الكمية الجديدة:', currentQty.toString());
    if (newQtyStr === null) return;
    const newQty = parseInt(newQtyStr, 10);
    if (isNaN(newQty) || !user?.tenantId) return;

    const reason = prompt('سبب التعديل:');
    if (!reason) return;

    try {
      await adjustStock(user.tenantId, batchId, newQty, reason);
      addToast('تم تعديل المخزون بنجاح', 'success');
      fetchProductData();
    } catch (error) {
      addToast('فشل تعديل المخزون', 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-10 h-10 border-4 border-primary/30 border-t-primary rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4">
        <AlertTriangle size={48} className="text-error mb-4" />
        <h1 className="text-2xl font-bold mb-2">المنتج غير موجود</h1>
        <button onClick={() => router.back()} className="text-primary hover:underline">العودة للسابق</button>
      </div>
    );
  }

  const totalQuantity = batches.reduce((sum, batch) => sum + batch.quantity, 0);

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        <button 
          onClick={() => router.back()}
          className="flex items-center gap-2 text-gray-500 hover:text-primary transition-colors mb-6"
        >
          <ArrowRight size={20} />
          <span>العودة للمخزون</span>
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Product Info */}
          <div className="lg:col-span-2 space-y-8">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
              <div className="flex items-start justify-between mb-6">
                <div>
                  <h1 className="text-3xl font-headline font-bold text-on-surface mb-2">{product.tradeName}</h1>
                  <p className="text-gray-500 flex items-center gap-2">
                    <Activity size={16} />
                    المادة الفعالة: <span className="font-bold text-gray-700">{product.activeIngredient}</span>
                  </p>
                </div>
                <div className="bg-primary/10 text-primary p-4 rounded-xl text-center min-w-[100px]">
                  <p className="text-xs font-bold mb-1">السعر الرسمي</p>
                  <p className="text-2xl font-bold">{product.officialPrice.toFixed(2)}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <p className="text-xs text-gray-500 mb-1">الباركود</p>
                  <p className="font-bold text-sm" dir="ltr">{product.barcode}</p>
                </div>
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <p className="text-xs text-gray-500 mb-1">إجمالي الكمية</p>
                  <p className={`font-bold text-lg ${totalQuantity < 10 ? 'text-error' : 'text-on-surface'}`}>
                    {totalQuantity} وحدة
                  </p>
                </div>
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <p className="text-xs text-gray-500 mb-1">النوع</p>
                  <p className="font-bold text-sm">{product.category || 'غير محدد'}</p>
                </div>
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <p className="text-xs text-gray-500 mb-1">الوصفة الطبية</p>
                  <p className="font-bold text-sm">{product.requiresRx ? 'مطلوبة' : 'غير مطلوبة'}</p>
                </div>
              </div>
            </div>

            {/* Batches Table */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                <Package size={20} className="text-primary" />
                الدفعات المتوفرة (Batches)
              </h2>
              
              {batches.length === 0 ? (
                <p className="text-center text-gray-500 py-8">لا توجد دفعات متوفرة حالياً</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right">
                    <thead>
                      <tr className="border-b border-gray-100 text-gray-500 text-sm">
                        <th className="pb-3 font-medium">رقم الدفعة</th>
                        <th className="pb-3 font-medium">تاريخ الصلاحية</th>
                        <th className="pb-3 font-medium">الكمية</th>
                        <th className="pb-3 font-medium">سعر الشراء</th>
                        <th className="pb-3 font-medium text-left">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {batches.map((batch) => {
                        const isExpiringSoon = new Date(batch.expiryDate) < new Date(new Date().setMonth(new Date().getMonth() + 3));
                        const isExpired = new Date(batch.expiryDate) < new Date();
                        const isQuarantined = batch.status === 'quarantine';
                        
                        return (
                          <tr key={batch.id} className={`border-b border-gray-50 hover:bg-gray-50/50 transition-colors ${isQuarantined ? 'opacity-60 bg-gray-50' : ''}`}>
                            <td className="py-4 font-bold text-sm" dir="ltr">
                              {batch.batchNumber}
                              {isQuarantined && <span className="mr-2 text-[10px] bg-error text-white px-1.5 py-0.5 rounded uppercase">حجر صحي</span>}
                            </td>
                            <td className="py-4 text-sm">
                              <span className={`px-2 py-1 rounded-md text-xs font-bold ${
                                isExpired ? 'bg-error/10 text-error' : 
                                isExpiringSoon ? 'bg-orange-100 text-orange-700' : 
                                'bg-gray-100 text-gray-700'
                              }`}>
                                {format(new Date(batch.expiryDate), 'dd/MM/yyyy')}
                              </span>
                            </td>
                            <td className="py-4 text-sm font-bold">{batch.quantity}</td>
                            <td className="py-4 text-sm">{batch.purchasePrice?.toFixed(2) || '-'}</td>
                            <td className="py-4 text-sm text-left">
                              <div className="flex items-center justify-end gap-2">
                                <button 
                                  onClick={() => handleAdjustStock(batch.id, batch.quantity)}
                                  className="p-1.5 hover:bg-primary/10 rounded-lg text-primary transition-colors"
                                  title="تعديل الكمية"
                                >
                                  <Edit3 size={16} />
                                </button>
                                {!isQuarantined && (
                                  <button 
                                    onClick={() => handleQuarantine(batch.id)}
                                    className="p-1.5 hover:bg-error/10 rounded-lg text-error transition-colors"
                                    title="نقل للحجر الصحي"
                                  >
                                    <ShieldAlert size={16} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* AI Suggestions Sidebar */}
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
              <h3 className="font-bold mb-4 flex items-center gap-2 text-primary">
                <Activity size={18} />
                توقعات الطلب (AI)
              </h3>
              {predictionLoading ? (
                <div className="flex items-center justify-center p-4 bg-gray-50 rounded-xl">
                  <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin"></div>
                </div>
              ) : demandPrediction ? (
                <div className="p-4 bg-primary/5 border border-primary/10 rounded-xl">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-gray-600">الطلب المتوقع (7 أيام):</span>
                    <span className="text-xl font-bold text-primary">{demandPrediction.predictedQuantity} وحدة</span>
                  </div>
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-sm font-medium text-gray-600">مستوى الثقة:</span>
                    <span className="text-sm font-bold text-secondary">{(demandPrediction.confidence * 100).toFixed(0)}%</span>
                  </div>
                  <p className="text-xs text-gray-500 italic">&quot;{demandPrediction.reasoning}&quot;</p>
                </div>
              ) : (
                <p className="text-sm text-gray-500 text-center">لا توجد بيانات كافية للتوقع</p>
              )}
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
              <h3 className="font-bold mb-4 flex items-center gap-2 text-secondary">
                <Activity size={18} />
                بدائل مقترحة (AI)
              </h3>
              {alternatives.length > 0 ? (
                <ul className="space-y-2">
                  {alternatives.map((alt, idx) => (
                    <li key={idx} className="p-3 bg-secondary/5 border border-secondary/10 rounded-xl text-sm font-medium text-secondary-700">
                      {alt}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex items-center justify-center p-4 bg-gray-50 rounded-xl">
                  <div className="w-5 h-5 border-2 border-secondary/30 border-t-secondary rounded-full animate-spin"></div>
                </div>
              )}
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
              <h3 className="font-bold mb-4 flex items-center gap-2 text-primary">
                <LinkIcon size={18} />
                منتجات مرتبطة (Cross-sell)
              </h3>
              {crossSells.length > 0 ? (
                <ul className="space-y-2">
                  {crossSells.map((item, idx) => (
                    <li key={idx} className="p-3 bg-primary/5 border border-primary/10 rounded-xl text-sm font-medium text-primary-700">
                      {item}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex items-center justify-center p-4 bg-gray-50 rounded-xl">
                  <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin"></div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
