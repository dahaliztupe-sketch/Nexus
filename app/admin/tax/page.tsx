'use client';

import { useState, useEffect } from 'react';
import { ArrowRight, ShieldCheck, Loader2, Search, Filter, CheckCircle2, AlertCircle, FileText, ExternalLink, RefreshCw } from 'lucide-react';
import { getETASubmissions } from '@/services/etaService';
import { useUserStore } from '@/store/userStore';
import Link from 'next/link';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

export default function TaxCompliance() {
  const { user } = useUserStore();
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchSubmissions = useCallback(async () => {
    if (!user?.tenantId) return;
    setLoading(true);
    try {
      const data = await getETASubmissions(user.tenantId);
      setSubmissions(data);
    } catch (e) {
      console.error(e);
      toast.error('فشل في جلب بيانات الضرائب');
    } finally {
      setLoading(false);
    }
  }, [user?.tenantId]);

  useEffect(() => {
    fetchSubmissions();
  }, [user?.tenantId, fetchSubmissions]);

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-4">
            <Link href="/admin" className="p-2 hover:bg-gray-200 rounded-full transition-colors bg-white border border-gray-200">
              <ArrowRight size={20} className="text-gray-600" />
            </Link>
            <div>
              <h1 className="text-3xl font-headline font-bold text-on-surface">الفاتورة الإلكترونية (ETA)</h1>
              <p className="text-gray-500 text-sm mt-1">متابعة إرسال الفواتير لمصلحة الضرائب المصرية</p>
            </div>
          </div>
          <button 
            onClick={fetchSubmissions}
            className="p-2 text-gray-400 hover:text-primary transition-colors"
          >
            <RefreshCw size={24} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="p-3 bg-green-50 text-green-600 rounded-xl">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <p className="text-xs text-gray-400">فواتير مقبولة</p>
              <p className="text-xl font-bold">{submissions.filter(s => s.etaStatus === 'submitted').length}</p>
            </div>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="p-3 bg-orange-50 text-orange-600 rounded-xl">
              <Loader2 size={24} className="animate-spin" />
            </div>
            <div>
              <p className="text-xs text-gray-400">قيد المراجعة</p>
              <p className="text-xl font-bold">0</p>
            </div>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="p-3 bg-error/5 text-error rounded-xl">
              <AlertCircle size={24} />
            </div>
            <div>
              <p className="text-xs text-gray-400">فواتير مرفوضة</p>
              <p className="text-xl font-bold">0</p>
            </div>
          </div>
        </div>

        {/* Search & List */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex items-center gap-4">
            <div className="relative flex-1">
              <input 
                type="text" 
                placeholder="ابحث برقم الفاتورة أو UUID..." 
                className="w-full pl-10 pr-12 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary focus:outline-none"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <Search className="absolute right-4 top-2.5 text-gray-400" size={18} />
            </div>
            <button className="bg-gray-50 p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-100 transition-colors">
              <Filter size={18} />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <thead className="bg-gray-50 text-gray-500 text-sm">
                <tr>
                  <th className="p-4 font-medium">رقم الفاتورة</th>
                  <th className="p-4 font-medium">التوقيت</th>
                  <th className="p-4 font-medium">المبلغ الإجمالي</th>
                  <th className="p-4 font-medium">الضريبة (14%)</th>
                  <th className="p-4 font-medium">UUID (ETA)</th>
                  <th className="p-4 font-medium">الحالة</th>
                  <th className="p-4 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="p-12 text-center">
                      <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto" />
                    </td>
                  </tr>
                ) : submissions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-12 text-center text-gray-400">
                      <FileText size={48} className="mx-auto mb-4 opacity-10" />
                      <p>لا توجد فواتير مرسلة حالياً</p>
                    </td>
                  </tr>
                ) : (
                  submissions.map(sub => (
                    <tr key={sub.id} className="hover:bg-gray-50 transition-colors">
                      <td className="p-4 font-bold text-sm">#{sub.invoiceId.slice(-6)}</td>
                      <td className="p-4 text-sm text-gray-500">
                        {sub.timestamp?.toDate ? format(sub.timestamp.toDate(), 'dd/MM/yyyy HH:mm') : '---'}
                      </td>
                      <td className="p-4 text-sm font-bold">{sub.totalAmount.toFixed(2)} ج.م</td>
                      <td className="p-4 text-sm text-gray-500">{sub.taxAmount.toFixed(2)} ج.م</td>
                      <td className="p-4 text-xs font-mono text-gray-400">{sub.etaUuid}</td>
                      <td className="p-4">
                        <span className="bg-green-50 text-green-700 text-xs px-2 py-1 rounded-full font-bold">تم الإرسال</span>
                      </td>
                      <td className="p-4">
                        <button className="text-secondary hover:underline text-xs flex items-center gap-1">
                          <ExternalLink size={14} />
                          عرض في ETA
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            </div>
          </div>

        {/* Info Box */}
        <div className="mt-8 bg-blue-50 border border-blue-100 p-6 rounded-2xl flex items-start gap-4">
          <ShieldCheck className="text-blue-600 shrink-0" size={24} />
          <div>
            <h4 className="font-bold text-blue-800 mb-1">الربط مع مصلحة الضرائب</h4>
            <p className="text-sm text-blue-700 leading-relaxed">
              هذا النظام متوافق مع منظومة الفاتورة الإلكترونية المصرية. يتم إرسال جميع الفواتير تلقائياً فور إصدارها. يرجى التأكد من صحة بيانات &quot;الرقم الضريبي&quot; للموردين والعملاء لضمان قبول الفواتير.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
