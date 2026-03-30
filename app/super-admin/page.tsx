'use client';

import { useState, useEffect } from 'react';
import { 
  Users, 
  Building2, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  TrendingUp, 
  ChevronRight,
  ShieldCheck,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react';
import Link from 'next/link';
import { getRegistrationRequests } from '@/services/registrationService';
import { RegistrationRequest } from '@/types';
import { motion } from 'motion/react';

export default function SuperAdminDashboard() {
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  });
  const [recentRequests, setRecentRequests] = useState<RegistrationRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const allRequests = await getRegistrationRequests();
      setStats({
        total: allRequests.length,
        pending: allRequests.filter(r => r.status === 'pending').length,
        approved: allRequests.filter(r => r.status === 'approved').length,
        rejected: allRequests.filter(r => r.status === 'rejected').length,
      });
      setRecentRequests(allRequests.slice(0, 5));
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 md:p-8" dir="rtl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-headline flex items-center gap-2">
            <ShieldCheck className="text-primary" size={28} />
            لوحة تحكم المشرف العام
          </h1>
          <p className="text-gray-500">إدارة النظام، الصيدليات، والطلبات الجديدة</p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        <StatCard 
          title="إجمالي الطلبات" 
          value={stats.total} 
          icon={<Users size={24} />} 
          color="bg-blue-50 text-blue-600" 
          trend="+12%" 
          trendUp={true}
        />
        <StatCard 
          title="طلبات معلقة" 
          value={stats.pending} 
          icon={<Clock size={24} />} 
          color="bg-amber-50 text-amber-600" 
          trend="8 طلبات" 
          trendUp={true}
        />
        <StatCard 
          title="صيدليات نشطة" 
          value={stats.approved} 
          icon={<Building2 size={24} />} 
          color="bg-green-50 text-green-600" 
          trend="+5" 
          trendUp={true}
        />
        <StatCard 
          title="طلبات مرفوضة" 
          value={stats.rejected} 
          icon={<XCircle size={24} />} 
          color="bg-red-50 text-red-600" 
          trend="-2" 
          trendUp={false}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Requests */}
        <div className="lg:col-span-2 bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-gray-900">أحدث طلبات التسجيل</h2>
            <Link href="/admin/registrations" className="text-primary font-bold text-sm flex items-center gap-1 hover:underline">
              عرض الكل
              <ChevronRight size={16} />
            </Link>
          </div>

          <div className="space-y-4">
            {recentRequests.map((req) => (
              <Link 
                key={req.id} 
                href={`/admin/registrations/${req.id}`}
                className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-100 hover:border-primary/30 hover:bg-primary/5 transition-all group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-gray-400 group-hover:text-primary shadow-sm">
                    <Building2 size={24} />
                  </div>
                  <div>
                    <p className="font-bold text-gray-900">{req.pharmacyName}</p>
                    <p className="text-xs text-gray-500">{req.pharmacistName} • {req.city}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                    req.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                    req.status === 'approved' ? 'bg-green-100 text-green-700' :
                    'bg-red-100 text-red-700'
                  }`}>
                    {req.status === 'pending' ? 'معلق' : req.status === 'approved' ? 'مقبول' : 'مرفوض'}
                  </span>
                  <ChevronRight size={20} className="text-gray-300 group-hover:text-primary" />
                </div>
              </Link>
            ))}
            {recentRequests.length === 0 && !loading && (
              <div className="text-center py-12 text-gray-400">لا توجد طلبات حديثة</div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="space-y-6">
          <div className="bg-primary rounded-3xl p-8 text-white shadow-xl shadow-primary/20">
            <h3 className="text-xl font-bold mb-4">إدارة النظام</h3>
            <p className="text-primary-foreground/80 text-sm mb-6 leading-relaxed">
              يمكنك من هنا مراجعة التراخيص، إدارة المستأجرين، ومراقبة أداء النظام بشكل عام.
            </p>
            <Link 
              href="/admin/registrations" 
              className="block w-full py-3 bg-white text-primary rounded-xl font-bold text-center hover:bg-gray-50 transition-colors"
            >
              مراجعة الطلبات المعلقة
            </Link>
          </div>

          <div className="bg-white rounded-3xl p-8 border border-gray-100 shadow-sm">
            <h3 className="font-bold text-gray-900 mb-4">تنبيهات النظام</h3>
            <div className="space-y-4">
              <AlertItem 
                title="تراخيص تنتهي قريباً" 
                count={3} 
                color="text-amber-600" 
                bg="bg-amber-50" 
              />
              <AlertItem 
                title="فشل في الإرسال الضريبي" 
                count={12} 
                color="text-red-600" 
                bg="bg-red-50" 
              />
              <AlertItem 
                title="طلبات دعم فني" 
                count={5} 
                color="text-blue-600" 
                bg="bg-blue-50" 
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, color, trend, trendUp }: any) {
  return (
    <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${color}`}>
          {icon}
        </div>
        <div className={`flex items-center gap-1 text-xs font-bold ${trendUp ? 'text-green-600' : 'text-red-600'}`}>
          {trend}
          {trendUp ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
        </div>
      </div>
      <p className="text-gray-500 text-sm font-bold mb-1">{title}</p>
      <p className="text-3xl font-bold text-gray-900">{value}</p>
    </div>
  );
}

function AlertItem({ title, count, color, bg }: any) {
  return (
    <div className={`flex items-center justify-between p-3 rounded-2xl ${bg}`}>
      <span className={`text-sm font-bold ${color}`}>{title}</span>
      <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold bg-white ${color}`}>
        {count}
      </span>
    </div>
  );
}
