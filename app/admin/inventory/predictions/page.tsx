'use client';

import { useState, useEffect } from 'react';
import { useUserStore } from '@/store/userStore';
import { getAllProducts } from '@/services/productService';
import { getSalesByRange } from '@/services/saleService';
import { predictInventoryNeeds, InventoryPrediction } from '@/services/aiService';
import { Brain, TrendingUp, AlertTriangle, ShoppingCart, Loader2, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function InventoryPredictionsPage() {
  const { user } = useUserStore();
  const [predictions, setPredictions] = useState<InventoryPrediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  const fetchDataAndPredict = async () => {
    if (!user?.tenantId) return;
    setAnalyzing(true);
    try {
      // 1. Fetch data
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(endDate.getDate() - 90);
      
      const [products, sales] = await Promise.all([
        getAllProducts(user.tenantId),
        getSalesByRange(user.tenantId, startDate, endDate)
      ]);

      // 2. Prepare data for AI
      // Simplify data to reduce tokens
      const simplifiedProducts = products.map(p => ({
        id: p.id,
        name: p.tradeName,
        currentStock: p.branchStock?.[user.branchId || 'main'] || 0,
        minStock: p.minStockLevel || 10
      }));

      const simplifiedSales = sales.map(s => ({
        date: s.timestamp.split('T')[0],
        items: s.items.map(i => ({ productId: i.productId, quantity: i.quantity }))
      }));

      // 3. Call AI
      const results = await predictInventoryNeeds(simplifiedSales, simplifiedProducts);
      setPredictions(results);
      toast.success("تم تحليل المخزون بنجاح");
    } catch (error) {
      console.error("Error in AI analysis:", error);
      toast.error("فشل في تحليل المخزون باستخدام الذكاء الاصطناعي");
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    if (user?.tenantId) {
      fetchDataAndPredict();
    }
  }, [user?.tenantId]);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2 flex items-center gap-2">
            <Brain className="text-primary" />
            توقعات المخزون الذكية
          </h1>
          <p className="text-gray-500">تحليل المبيعات التاريخية للتنبؤ بالاحتياجات المستقبلية واقتراح طلبات الشراء.</p>
        </div>
        <button
          onClick={fetchDataAndPredict}
          disabled={analyzing}
          className="bg-primary text-white px-6 py-3 rounded-xl font-bold hover:bg-primary/90 transition-all flex items-center gap-2 disabled:opacity-50"
        >
          {analyzing ? <Loader2 className="animate-spin" size={20} /> : <TrendingUp size={20} />}
          {analyzing ? 'جاري التحليل...' : 'تحديث التحليل'}
        </button>
      </div>

      {analyzing ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-dashed border-gray-200">
          <Loader2 className="animate-spin text-primary mb-4" size={48} />
          <p className="text-lg font-medium text-gray-600">يقوم Nexus AI بتحليل بيانات المبيعات والمخزون...</p>
          <p className="text-sm text-gray-400 mt-2">قد يستغرق هذا بضع ثوانٍ</p>
        </div>
      ) : predictions.length > 0 ? (
        <div className="grid grid-cols-1 gap-6">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="p-4 font-bold text-gray-700">المنتج</th>
                    <th className="p-4 font-bold text-gray-700 text-center">المخزون الحالي</th>
                    <th className="p-4 font-bold text-gray-700 text-center">الطلب المتوقع (30 يوم)</th>
                    <th className="p-4 font-bold text-gray-700 text-center">الكمية المقترحة</th>
                    <th className="p-4 font-bold text-gray-700 text-center">الثقة</th>
                    <th className="p-4 font-bold text-gray-700">السبب والتحليل</th>
                    <th className="p-4 font-bold text-gray-700">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {predictions.map((p) => (
                    <tr key={p.productId} className="hover:bg-gray-50 transition-colors">
                      <td className="p-4 font-medium text-gray-900">{p.productName}</td>
                      <td className="p-4 text-center">
                        <span className={`font-bold ${p.currentStock < 10 ? 'text-red-600' : 'text-gray-700'}`}>
                          {p.currentStock}
                        </span>
                      </td>
                      <td className="p-4 text-center font-bold text-blue-600">{p.predictedDemandNext30Days}</td>
                      <td className="p-4 text-center">
                        <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full font-bold text-sm">
                          +{p.suggestedOrderQuantity}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <div className="w-16 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div 
                              className={`h-full ${p.confidence > 0.8 ? 'bg-green-500' : p.confidence > 0.5 ? 'bg-yellow-500' : 'bg-red-500'}`}
                              style={{ width: `${p.confidence * 100}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold text-gray-500">{Math.round(p.confidence * 100)}%</span>
                        </div>
                      </td>
                      <td className="p-4 text-sm text-gray-600 max-w-xs">{p.reasoning}</td>
                      <td className="p-4">
                        <button
                          onClick={() => toast.success(`تم إضافة ${p.productName} إلى مسودة طلب الشراء`)}
                          className="text-primary hover:bg-primary/10 p-2 rounded-lg transition-colors flex items-center gap-1"
                        >
                          <ShoppingCart size={18} />
                          <span className="text-sm font-bold">طلب</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          
          <div className="bg-blue-50 border border-blue-100 rounded-2xl p-6 flex items-start gap-4">
            <div className="bg-blue-100 p-3 rounded-xl text-blue-600">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <h3 className="font-bold text-blue-900 mb-1">نصيحة Nexus AI</h3>
              <p className="text-blue-700 text-sm leading-relaxed">
                تعتمد هذه التوقعات على أنماط المبيعات في الـ 90 يوماً الماضية. نوصي بمراجعة الكميات المقترحة قبل تأكيد طلبات الشراء، خاصة للأدوية الموسمية.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-dashed border-gray-200">
          <AlertTriangle className="text-yellow-500 mb-4" size={48} />
          <p className="text-lg font-medium text-gray-600">لا توجد توقعات متاحة حالياً</p>
          <p className="text-sm text-gray-400 mt-2">اضغط على &quot;تحديث التحليل&quot; للبدء</p>
        </div>
      )}
    </div>
  );
}
