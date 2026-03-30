'use client';

import { useState, useEffect } from 'react';
import { useUiStore } from '@/store/uiStore';
import { forecastDemand } from '@/services/aiService';
import { getProductsPaginated } from '@/services/productService';
import { TrendingUp, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { useUserStore } from '@/store/userStore';

export default function ForecastPage() {
  const { user } = useUserStore();
  const [forecasts, setForecasts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { showError } = useUiStore();

  useEffect(() => {
    const fetchForecasts = async () => {
      if (!user?.tenantId) return;
      try {
        const { products } = await getProductsPaginated(user.tenantId, 10);
        
        const results = await Promise.all(products.map(async (p) => {
          const f = await forecastDemand(p.id, 30);
          return { ...p, name: p.tradeName, stock: 0, ...f }; // stock needs batch calculation in real app
        }));

        setForecasts(results);
      } catch (e) {
        showError('فشل تحميل التوقعات');
      } finally {
        setLoading(false);
      }
    };

    fetchForecasts();
  }, [showError, user?.tenantId]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="animate-spin text-primary" size={48} />
        <p className="text-muted-foreground">جاري تحليل البيانات وتوقع الطلب...</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <header className="mb-8">
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <TrendingUp className="text-primary" />
          توقع الطلب على الأدوية
        </h1>
        <p className="text-muted-foreground mt-2">تحليل المبيعات التاريخية باستخدام Gemini للتنبؤ بالاحتياجات المستقبلية.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {forecasts.map((item, idx) => {
          const isLowStock = item.forecast > item.stock;
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className={`p-6 rounded-2xl border-2 transition-all ${isLowStock ? 'border-error/20 bg-error/5' : 'border-border bg-card'}`}
            >
              <div className="flex justify-between items-start mb-4">
                <h3 className="font-bold text-lg">{item.name}</h3>
                {isLowStock ? (
                  <AlertCircle className="text-error" size={24} />
                ) : (
                  <CheckCircle className="text-success" size={24} />
                )}
              </div>

              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">المخزون الحالي:</span>
                  <span className="font-mono font-bold">{item.stock}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">الطلب المتوقع (30 يوم):</span>
                  <span className="font-mono font-bold text-primary">{item.forecast}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">نسبة الثقة:</span>
                  <span className="font-mono font-bold">{(item.confidence * 100).toFixed(0)}%</span>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-border/50">
                <p className="text-xs text-muted-foreground italic">
                  {item.reasoning || 'تحليل بناءً على أنماط الشراء الموسمية والنمو الأخير.'}
                </p>
              </div>

              {isLowStock && (
                <button className="w-full mt-4 py-2 bg-error text-white rounded-xl font-bold text-sm hover:bg-error/90 transition-colors">
                  طلب كمية إضافية الآن
                </button>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
