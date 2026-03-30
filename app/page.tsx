'use client';

import { Suspense, lazy } from 'react';
import Link from 'next/link';
import { Activity, Package, ShoppingCart, TrendingUp, Calendar, ShieldCheck, Sparkles, FileText, ShoppingBag, BrainCircuit } from 'lucide-react';

import SkeletonStats from '@/components/skeletons/SkeletonStats';
import SkeletonChart from '@/components/skeletons/SkeletonChart';
import SkeletonProductList from '@/components/skeletons/SkeletonProductList';

const StatsCards = lazy(() => import('@/components/dashboard/StatsCards'));
const SalesChart = lazy(() => import('@/components/dashboard/SalesChart'));
const TopProducts = lazy(() => import('@/components/dashboard/TopProducts'));
const SmartAlerts = lazy(() => import('@/components/dashboard/SmartAlerts'));

export default function Dashboard() {
  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Stats Cards */}
        <div id="stats-overview" className="mb-8">
          <Suspense fallback={<SkeletonStats />}>
            <StatsCards />
          </Suspense>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
          {/* Chart */}
          <div id="sales-chart" className="lg:col-span-2">
            <Suspense fallback={<SkeletonChart />}>
              <SalesChart />
            </Suspense>
          </div>

          {/* Top Products */}
          <div id="top-products">
            <Suspense fallback={<SkeletonProductList />}>
              <TopProducts />
            </Suspense>
          </div>
        </div>

        {/* Alerts & Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          <div id="alerts-section">
            <Suspense fallback={<SkeletonProductList />}>
              <SmartAlerts />
            </Suspense>
          </div>

          <div id="quick-actions" className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Activity size={20} className="text-primary" />
              إجراءات سريعة
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <Link href="/pos" className="bg-primary/5 text-primary p-4 rounded-xl text-center hover:bg-primary hover:text-white transition-all group flex flex-col items-center gap-2 border border-primary/10">
                <ShoppingCart size={24} className="group-hover:scale-110 transition-transform" />
                <span className="font-bold text-sm">نقطة البيع</span>
              </Link>
              <Link href="/inventory" className="bg-secondary/5 text-secondary p-4 rounded-xl text-center hover:bg-secondary hover:text-white transition-all group flex flex-col items-center gap-2 border border-secondary/10">
                <Package size={24} className="group-hover:scale-110 transition-transform" />
                <span className="font-bold text-sm">المخزون</span>
              </Link>
              <Link href="/purchase" className="bg-gray-50 text-gray-700 p-4 rounded-xl text-center hover:bg-gray-100 transition-all group flex flex-col items-center gap-2 border border-gray-200">
                <Calendar size={24} className="group-hover:scale-110 transition-transform" />
                <span className="font-bold text-sm">المشتريات</span>
              </Link>
              <Link href="/prescriptions" className="bg-blue-50 text-blue-700 p-4 rounded-xl text-center hover:bg-blue-600 hover:text-white transition-all group flex flex-col items-center gap-2 border border-blue-100">
                <Sparkles size={24} className="group-hover:scale-110 transition-transform" />
                <span className="font-bold text-sm">تحليل الروشتات</span>
              </Link>
              <Link href="/b2b/marketplace" className="bg-orange-50 text-orange-700 p-4 rounded-xl text-center hover:bg-orange-600 hover:text-white transition-all group flex flex-col items-center gap-2 border border-orange-100">
                <TrendingUp size={24} className="group-hover:scale-110 transition-transform" />
                <span className="font-bold text-sm">سوق الموردين</span>
              </Link>
              <Link href="/inventory/compliance" className="bg-error/5 text-error p-4 rounded-xl text-center hover:bg-error hover:text-white transition-all group flex flex-col items-center gap-2 border border-error/10">
                <ShieldCheck size={24} className="group-hover:scale-110 transition-transform" />
                <span className="font-bold text-sm">إدارة الامتثال</span>
              </Link>
              <Link href="/admin/tax" className="bg-green-50 text-green-700 p-4 rounded-xl text-center hover:bg-green-600 hover:text-white transition-all group flex flex-col items-center gap-2 border border-green-100">
                <FileText size={24} className="group-hover:scale-110 transition-transform" />
                <span className="font-bold text-sm">الضرائب (ETA)</span>
              </Link>
              <Link href="/orders" className="bg-purple-50 text-purple-700 p-4 rounded-xl text-center hover:bg-purple-600 hover:text-white transition-all group flex flex-col items-center gap-2 border border-purple-100">
                <ShoppingBag size={24} className="group-hover:scale-110 transition-transform" />
                <span className="font-bold text-sm">طلبات العملاء</span>
              </Link>
              <Link href="/admin/ai" className="bg-secondary/5 text-secondary p-4 rounded-xl text-center hover:bg-secondary hover:text-white transition-all group flex flex-col items-center gap-2 border border-secondary/10">
                <BrainCircuit size={24} className="group-hover:scale-110 transition-transform" />
                <span className="font-bold text-sm">رؤى الذكاء الاصطناعي</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
