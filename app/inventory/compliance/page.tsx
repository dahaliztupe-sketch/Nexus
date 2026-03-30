'use client';

import { useState, useEffect, useCallback } from 'react';
import { ArrowRight, AlertTriangle, Trash2, RotateCcw, ShieldCheck, Loader2, History, CheckCircle2, XCircle } from 'lucide-react';
import { getExpiredBatches, getQuarantinedBatches, updateBatchStatus, checkAndExpireBatches } from '@/services/batchService';
import { InventoryBatch } from '@/types';
import Link from 'next/link';
import { useUserStore } from '@/store/userStore';
import toast from 'react-hot-toast';
import { collection, query, where, limit, getDocs, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export default function ComplianceManagement() {
  const { user } = useUserStore();
  const [expiredBatches, setExpiredBatches] = useState<InventoryBatch[]>([]);
  const [quarantinedBatches, setQuarantinedBatches] = useState<InventoryBatch[]>([]);
  const [historyBatches, setHistoryBatches] = useState<InventoryBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    if (!user?.tenantId) return;
    try {
      const q = query(
        collection(db, 'tenants', user.tenantId, 'batches'),
        where('status', 'in', ['returned', 'destroyed']),
        orderBy('expiryDate', 'desc'),
        limit(20)
      );
      const snapshot = await getDocs(q);
      setHistoryBatches(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InventoryBatch)));
    } catch (e) {
      console.error('Error fetching history:', e);
    }
  }, [user?.tenantId]);

  const fetchData = useCallback(async () => {
    if (!user?.tenantId) return;
    setLoading(true);
    try {
      // First, run the auto-expire check
      await checkAndExpireBatches(user.tenantId);
      
      const [expired, quarantined] = await Promise.all([
        getExpiredBatches(user.tenantId, 100),
        getQuarantinedBatches(user.tenantId, 100)
      ]);
      
      setExpiredBatches(expired.batches);
      setQuarantinedBatches(quarantined.batches);
      await fetchHistory();
    } catch (e) {
      console.error(e);
      toast.error('فشل في جلب بيانات الامتثال');
    } finally {
      setLoading(false);
    }
  }, [user?.tenantId, fetchHistory]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleStatusChange = async (batchId: string, newStatus: InventoryBatch['status']) => {
    if (!user?.tenantId) return;
    setProcessing(batchId);
    try {
      await updateBatchStatus(user.tenantId, batchId, newStatus);
      toast.success(`تم تحديث حالة التشغيلة إلى: ${newStatus}`);
      fetchData();
    } catch (e) {
      console.error(e);
      toast.error('فشل في تحديث الحالة');
    } finally {
      setProcessing(null);
    }
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/inventory" className="p-2 hover:bg-gray-200 rounded-full transition-colors bg-white border border-gray-200">
            <ArrowRight size={20} className="text-gray-600" />
          </Link>
          <div>
            <h1 className="text-3xl font-headline font-bold text-on-surface">إدارة الامتثال (EDA)</h1>
            <p className="text-gray-500 text-sm mt-1">إدارة الأدوية منتهية الصلاحية والمحجوزة (قرار 47/2025)</p>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center p-12">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Expired Batches */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-5 bg-error/5 border-b border-error/10 flex items-center justify-between">
                <div className="flex items-center gap-2 text-error">
                  <AlertTriangle size={20} />
                  <h2 className="font-bold">أدوية منتهية الصلاحية</h2>
                </div>
                <span className="bg-error text-white text-xs px-2 py-1 rounded-full font-bold">{expiredBatches.length}</span>
              </div>
              <div className="p-4 space-y-4 max-h-[60vh] overflow-y-auto">
                {expiredBatches.length === 0 ? (
                  <p className="text-center text-gray-400 py-8">لا توجد أدوية منتهية الصلاحية حالياً</p>
                ) : (
                  expiredBatches.map(batch => (
                    <div key={batch.id} className="p-4 border border-gray-100 rounded-xl hover:bg-gray-50 transition-colors">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h3 className="font-bold text-sm">رقم التشغيلة: {batch.batchNumber}</h3>
                          <p className="text-xs text-gray-500">تاريخ الانتهاء: {batch.expiryDate}</p>
                        </div>
                        <span className="text-xs font-bold text-error">منتهية</span>
                      </div>
                      <div className="flex gap-2 mt-4">
                        <button 
                          onClick={() => handleStatusChange(batch.id, 'returned')}
                          disabled={!!processing}
                          className="flex-1 flex items-center justify-center gap-2 bg-blue-50 text-blue-700 py-2 rounded-lg text-xs font-bold hover:bg-blue-100 transition-colors"
                        >
                          <RotateCcw size={14} />
                          إرجاع للمورد
                        </button>
                        <button 
                          onClick={() => handleStatusChange(batch.id, 'destroyed')}
                          disabled={!!processing}
                          className="flex-1 flex items-center justify-center gap-2 bg-error/10 text-error py-2 rounded-lg text-xs font-bold hover:bg-error/20 transition-colors"
                        >
                          <Trash2 size={14} />
                          إعدام
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Quarantined Batches */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-5 bg-orange-50 border-b border-orange-100 flex items-center justify-between">
                <div className="flex items-center gap-2 text-orange-700">
                  <ShieldCheck size={20} />
                  <h2 className="font-bold">أدوية محجوزة (Quarantine)</h2>
                </div>
                <span className="bg-orange-500 text-white text-xs px-2 py-1 rounded-full font-bold">{quarantinedBatches.length}</span>
              </div>
              <div className="p-4 space-y-4 max-h-[60vh] overflow-y-auto">
                {quarantinedBatches.length === 0 ? (
                  <p className="text-center text-gray-400 py-8">لا توجد أدوية محجوزة حالياً</p>
                ) : (
                  quarantinedBatches.map(batch => (
                    <div key={batch.id} className="p-4 border border-gray-100 rounded-xl hover:bg-gray-50 transition-colors">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h3 className="font-bold text-sm">رقم التشغيلة: {batch.batchNumber}</h3>
                          <p className="text-xs text-gray-500">الكمية: {batch.quantity}</p>
                        </div>
                        <span className="text-xs font-bold text-orange-600">محجوزة</span>
                      </div>
                      <div className="flex gap-2 mt-4">
                        <button 
                          onClick={() => handleStatusChange(batch.id, 'available')}
                          disabled={!!processing}
                          className="flex-1 flex items-center justify-center gap-2 bg-green-50 text-green-700 py-2 rounded-lg text-xs font-bold hover:bg-green-100 transition-colors"
                        >
                          <ShieldCheck size={14} />
                          إفراج (Available)
                        </button>
                        <button 
                          onClick={() => handleStatusChange(batch.id, 'returned')}
                          disabled={!!processing}
                          className="flex-1 flex items-center justify-center gap-2 bg-blue-50 text-blue-700 py-2 rounded-lg text-xs font-bold hover:bg-blue-100 transition-colors"
                        >
                          <RotateCcw size={14} />
                          إرجاع للمورد
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Info Box */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-5 bg-gray-50 border-b border-gray-100 flex items-center gap-2 text-gray-700">
              <History size={20} />
              <h2 className="font-bold">سجل العمليات الأخير (إرجاع / إعدام)</h2>
            </div>
            <div className="p-4">
              {historyBatches.length === 0 ? (
                <p className="text-center text-gray-400 py-8">لا يوجد سجل عمليات حالياً</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-right">
                    <thead>
                      <tr className="text-gray-500 border-b border-gray-100">
                        <th className="pb-3 font-medium">رقم التشغيلة</th>
                        <th className="pb-3 font-medium">الحالة</th>
                        <th className="pb-3 font-medium">تاريخ الانتهاء</th>
                        <th className="pb-3 font-medium">الكمية</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {historyBatches.map(batch => (
                        <tr key={batch.id} className="hover:bg-gray-50 transition-colors">
                          <td className="py-3 font-bold">{batch.batchNumber}</td>
                          <td className="py-3">
                            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold ${
                              batch.status === 'returned' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700'
                            }`}>
                              {batch.status === 'returned' ? <RotateCcw size={10} /> : <XCircle size={10} />}
                              {batch.status === 'returned' ? 'تم الإرجاع' : 'تم الإعدام'}
                            </span>
                          </td>
                          <td className="py-3 text-gray-500">{batch.expiryDate}</td>
                          <td className="py-3 font-bold">{batch.quantity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="bg-primary/5 border border-primary/10 p-6 rounded-2xl h-fit">
            <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
              <ShieldCheck size={20} />
              تعليمات هيئة الدواء المصرية (EDA)
            </h3>
            <ul className="text-sm text-gray-600 space-y-3 list-disc list-inside">
              <li>يجب عزل الأدوية منتهية الصلاحية فوراً ومنع تداولها (قرار 47/2025).</li>
              <li>يتم تسجيل عمليات الإعدام بمحاضر رسمية ورفعها على منصة التتبع.</li>
              <li>الأدوية المحجوزة لا تظهر في قائمة البيع (POS) حتى يتم الإفراج عنها.</li>
              <li>يجب الاحتفاظ بسجلات التتبع (EPCIS) لمدة 5 سنوات على الأقل.</li>
              <li>يجب الإبلاغ عن أي نقص في الأدوية الأساسية قبل حدوثه بـ 3 أشهر.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
