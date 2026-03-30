'use client';

import { useState, useEffect } from 'react';
import { ShoppingCart, TrendingUp, ShieldCheck, Activity, AlertTriangle } from 'lucide-react';
import { getProfitLossReport } from '@/services/reportService';
import { getExpiringBatches } from '@/services/batchService';
import SystemHealth from '@/components/SystemHealth';

export default function StatsCards() {
  const [stats, setStats] = useState({ totalSales: 0, totalProfit: 0, invoiceCount: 0 });
  const [expiringCount, setExpiringCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const report = await getProfitLossReport(new Date(), new Date());
        setStats({
          totalSales: report.totalSales,
          totalProfit: report.totalProfit,
          invoiceCount: report.invoiceCount
        });
        const expiring = await getExpiringBatches(30);
        setExpiringCount(expiring.length);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  if (loading) return null; // Suspense will handle this if we use a better pattern, but for now let's just render

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4 h-full">
        <div className="p-4 bg-primary-container/10 text-primary rounded-xl">
          <ShoppingCart size={28} />
        </div>
        <div>
          <p className="text-sm font-label text-gray-500 mb-1">مبيعات اليوم</p>
          <p className="text-2xl font-bold text-on-surface">{stats.totalSales.toFixed(2)} ج.م</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4 h-full">
        <div className="p-4 bg-secondary/10 text-secondary rounded-xl">
          <TrendingUp size={28} />
        </div>
        <div>
          <p className="text-sm font-label text-gray-500 mb-1">الأرباح المقدرة</p>
          <p className="text-2xl font-bold text-on-surface">{stats.totalProfit.toFixed(2)} ج.م</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4 h-full">
        <div className="p-4 bg-blue-100 text-blue-600 rounded-xl">
          <Activity size={28} />
        </div>
        <div>
          <p className="text-sm font-label text-gray-500 mb-1">عدد الفواتير</p>
          <p className="text-2xl font-bold text-on-surface">{stats.invoiceCount}</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4 h-full">
        <div className="p-4 bg-error/10 text-error rounded-xl">
          <AlertTriangle size={28} />
        </div>
        <div>
          <p className="text-sm font-label text-gray-500 mb-1">أدوية منتهية الصلاحية</p>
          <p className="text-2xl font-bold text-on-surface">{expiringCount}</p>
        </div>
      </div>
    </div>
  );
}
