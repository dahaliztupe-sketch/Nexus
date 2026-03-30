'use client';

import { useState, useEffect, useCallback } from 'react';
import { ArrowRight, ShieldCheck, Loader2, Search, Filter, CheckCircle2, AlertCircle, Clock, ExternalLink } from 'lucide-react';
import { getEPCISEvents } from '@/services/complianceService';
import { useUserStore } from '@/store/userStore';
import Link from 'next/link';
import { format } from 'date-fns';

export default function TraceabilityLog() {
  const { user } = useUserStore();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchEvents = useCallback(async () => {
    if (!user?.tenantId) return;
    setLoading(true);
    try {
      const res = await getEPCISEvents(user.tenantId);
      setEvents(res.events);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [user?.tenantId]);

  useEffect(() => {
    fetchEvents();
  }, [user?.tenantId, fetchEvents]);

  const getEventIcon = (type: string) => {
    switch (type) {
      case 'SALE': return <CheckCircle2 className="text-green-500" size={18} />;
      case 'RECEIVE': return <Clock className="text-blue-500" size={18} />;
      case 'DESTROY': return <AlertCircle className="text-error" size={18} />;
      default: return <ExternalLink className="text-gray-400" size={18} />;
    }
  };

  const getEventLabel = (type: string) => {
    switch (type) {
      case 'SALE': return 'عملية بيع';
      case 'RECEIVE': return 'استلام مخزون';
      case 'DESTROY': return 'إعدام أدوية';
      case 'RETURN': return 'إرجاع للمورد';
      case 'TRANSFER': return 'تحويل بين الفروع';
      default: return type;
    }
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/inventory" className="p-2 hover:bg-gray-200 rounded-full transition-colors bg-white border border-gray-200">
            <ArrowRight size={20} className="text-gray-600" />
          </Link>
          <div>
            <h1 className="text-3xl font-headline font-bold text-on-surface">سجل التتبع (EPCIS)</h1>
            <p className="text-gray-500 text-sm mt-1">سجل العمليات المبلغة لمنصة هيئة الدواء المصرية</p>
          </div>
        </div>

        {/* Stats & Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="p-3 bg-green-50 text-green-600 rounded-xl">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <p className="text-xs text-gray-400">عمليات مبلغة بنجاح</p>
              <p className="text-xl font-bold">{events.length}</p>
            </div>
          </div>
          <div className="md:col-span-2 bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="relative flex-1">
              <input 
                type="text" 
                placeholder="ابحث برقم السيريال أو الكود..." 
                className="w-full pl-10 pr-12 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary focus:outline-none"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <Search className="absolute right-4 top-3.5 text-gray-400" size={20} />
            </div>
            <button className="bg-gray-50 p-3 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-100 transition-colors">
              <Filter size={20} />
            </button>
          </div>
        </div>

        {/* Events Table */}
        {loading ? (
          <div className="flex justify-center p-12">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : events.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 flex flex-col items-center justify-center shadow-sm border border-gray-100 text-gray-300">
            <ShieldCheck size={64} className="mb-4 opacity-10" />
            <p>لا توجد عمليات مبلغة حالياً</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 text-sm">
                  <tr>
                    <th className="p-4 font-medium">نوع العملية</th>
                    <th className="p-4 font-medium">التوقيت</th>
                    <th className="p-4 font-medium">عدد القطع</th>
                    <th className="p-4 font-medium">كود الاستجابة (EDA)</th>
                    <th className="p-4 font-medium">الحالة</th>
                    <th className="p-4 font-medium"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {events.map(event => (
                    <tr key={event.id} className="hover:bg-gray-50 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          {getEventIcon(event.type)}
                          <span className="font-bold text-sm">{getEventLabel(event.type)}</span>
                        </div>
                      </td>
                      <td className="p-4 text-sm text-gray-500">
                        {event.timestamp?.toDate ? format(event.timestamp.toDate(), 'dd/MM/yyyy HH:mm') : '---'}
                      </td>
                      <td className="p-4 text-sm font-bold">{event.items?.length || 0}</td>
                      <td className="p-4 text-xs font-mono text-gray-400">{event.edaResponseId}</td>
                      <td className="p-4">
                        <span className="bg-green-50 text-green-700 text-xs px-2 py-1 rounded-full font-bold">مبلغ (Reported)</span>
                      </td>
                      <td className="p-4">
                        <button className="text-secondary hover:underline text-xs">التفاصيل</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Compliance Warning */}
        <div className="mt-8 bg-orange-50 border border-orange-100 p-6 rounded-2xl flex items-start gap-4">
          <AlertCircle className="text-orange-600 shrink-0" size={24} />
          <div>
            <h4 className="font-bold text-orange-800 mb-1">تنبيه قانوني</h4>
            <p className="text-sm text-orange-700 leading-relaxed">
              وفقاً لقرار هيئة الدواء المصرية، يجب الإبلاغ عن جميع حركات الأدوية المسلسلة (Serialized) خلال 24 ساعة من وقوعها. هذا السجل يعتبر مرجعاً رسمياً في حالة التفتيش الصيدلي.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
