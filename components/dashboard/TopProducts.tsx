'use client';

import { useState, useEffect } from 'react';
import { Package } from 'lucide-react';
import { getTopSellingProducts } from '@/services/reportService';

export default function TopProducts() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const data = await getTopSellingProducts(5);
        setProducts(data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  if (loading) return null;

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 h-full">
      <h2 className="text-lg font-bold mb-6 flex items-center gap-2">
        <Package size={20} className="text-secondary" />
        الأكثر مبيعاً
      </h2>
      <div className="space-y-4">
        {products.map((product, index) => (
          <div key={product.id} className="flex items-center justify-between p-3 hover:bg-gray-50 rounded-xl transition-colors">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-sm font-bold text-gray-500">
                {index + 1}
              </div>
              <div>
                <p className="font-bold text-sm">{product.name}</p>
                <p className="text-xs text-gray-500">{product.sales} وحدة مباعة</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
