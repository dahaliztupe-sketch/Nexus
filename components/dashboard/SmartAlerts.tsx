'use client';

import { useState, useEffect } from 'react';
import { AlertTriangle, Clock, TrendingDown, Sparkles } from 'lucide-react';
import { getExpiringBatches } from '@/services/batchService';
import { getLowStockProducts } from '@/services/productService';
import { predictInventoryNeeds } from '@/services/aiService';
import { useUserStore } from '@/store/userStore';
import { format } from 'date-fns';
import Link from 'next/link';

export default function SmartAlerts() {
  const { user } = useUserStore();
  const [expiringBatches, setExpiringBatches] = useState<any[]>([]);
  const [lowStock, setLowStock] = useState<any[]>([]);
  const [predictions, setPredictions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      if (!user?.tenantId) return;
      try {
        const [expiring, low] = await Promise.all([
          getExpiringBatches(user.tenantId, 30),
          getLowStockProducts(user.tenantId)
        ]);
        
        // Handle the paginated result from getExpiringBatches
        const expiringList = 'batches' in expiring ? expiring.batches : expiring;
        setExpiringBatches(expiringList);
        setLowStock(low);
        
        // Fetch AI predictions for low stock items
        if (low.length > 0) {
          const aiPredictions = await predictInventoryNeeds([], low);
          setPredictions(aiPredictions);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [user?.tenantId]);

  if (loading) return <div className="h-48 bg-gray-50 animate-pulse rounded-2xl"></div>;

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 h-full">
      <h2 className="text-lg font-bold mb-4 flex items-center gap-2 text-error">
        <AlertTriangle size={20} />
        تنبيهات ذكية
      </h2>
      <div className="space-y-3">
        {/* Predictive Alerts */}
        {predictions.filter(p => p.suggestedOrderQuantity > 0).map((p, idx) => (
          <div key={`pred-${idx}`} className="p-3 bg-primary/5 border border-primary/10 rounded-xl flex items-start gap-3">
            <div className="p-2 bg-primary/10 text-primary rounded-lg">
              <Sparkles size={16} />
            </div>
            <div>
              <h4 className="font-bold text-xs text-primary">توقع طلب مرتفع: {p.productName}</h4>
              <p className="text-[10px] text-gray-600 mt-1">
                يُنصح بطلب {p.suggestedOrderQuantity} وحدة لتغطية الطلب المتوقع.
              </p>
            </div>
          </div>
        ))}

        {/* Expiry Alerts */}
        {expiringBatches.length > 0 ? (
          expiringBatches.slice(0, 3).map(batch => (
            <div key={batch.id} className="p-3 bg-error/5 border border-error/10 rounded-xl flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-error/10 text-error rounded-lg">
                  <Clock size={16} />
                </div>
                <div>
                  <p className="font-bold text-sm text-error">صلاحية قريبة: {batch.batchNumber || batch.productName}</p>
                  <p className="text-xs text-gray-600">ينتهي في {format(new Date(batch.expiryDate), 'dd/MM/yyyy')}</p>
                </div>
              </div>
              <span className="text-xs font-bold bg-white px-2 py-1 rounded-md text-error shadow-sm">الكمية: {batch.quantity}</span>
            </div>
          ))
        ) : null}
        
        {/* Low Stock Alerts */}
        {lowStock.length > 0 && (
          lowStock.slice(0, 2).map(product => (
            <div key={product.id} className="p-3 bg-orange-50 border border-orange-100 rounded-xl flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-orange-100 text-orange-700 rounded-lg">
                  <TrendingDown size={16} />
                </div>
                <div>
                  <p className="font-bold text-sm text-orange-700">نواقص: {product.tradeName}</p>
                </div>
              </div>
              <span className="text-xs font-bold bg-white px-2 py-1 rounded-md text-orange-700 shadow-sm">متبقي: {product.quantity}</span>
            </div>
          ))
        )}

        {expiringBatches.length === 0 && lowStock.length === 0 && predictions.length === 0 && (
          <p className="text-sm text-gray-500 text-center py-4">لا توجد تنبيهات حالياً.</p>
        )}
      </div>
    </div>
  );
}
