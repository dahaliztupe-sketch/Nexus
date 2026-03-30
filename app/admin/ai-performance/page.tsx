'use client';

import { useState, useEffect } from 'react';
import { db } from '@/lib/firebase';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { useUserStore } from '@/store/userStore';

export default function AiPerformancePage() {
  const { user } = useUserStore();
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    const fetchStats = async () => {
      if (!user?.tenantId) return;
      const auditSnapshot = await getDocs(collection(db, 'tenants', user.tenantId, 'audit_logs'));
      const aiLogs = auditSnapshot.docs.filter(doc => doc.data().service === 'ai_service');
      
      const total = aiLogs.length;
      const errors = aiLogs.filter(doc => doc.data().action === 'error').length;
      
      setStats({
        totalRequests: total,
        errorRate: total > 0 ? (errors / total * 100).toFixed(1) : 0,
        accuracy: '92%' // Mocked for now
      });
    };
    fetchStats();
  }, [user?.tenantId]);

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">أداء الذكاء الاصطناعي</h1>
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-xl border">
            <h3 className="text-gray-500">إجمالي الطلبات</h3>
            <p className="text-3xl font-bold">{stats.totalRequests}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border">
            <h3 className="text-gray-500">معدل الخطأ</h3>
            <p className="text-3xl font-bold">{stats.errorRate}%</p>
          </div>
          <div className="bg-white p-4 rounded-xl border">
            <h3 className="text-gray-500">دقة الاستخراج</h3>
            <p className="text-3xl font-bold">{stats.accuracy}</p>
          </div>
        </div>
      )}
    </div>
  );
}
