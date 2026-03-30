'use client';

import { useEffect, useState } from 'react';
import { getFailedSales, retryFailedSale, getStorageUsage, clearCache, getManualReviewSales, resolveConflict } from '@/services/syncService';
import { getFailedTaxInvoices, retryFailedTaxInvoice } from '@/services/taxService';
import { Sale } from '@/types';
import { RefreshCw, AlertCircle, FileSpreadsheet, Users, Activity, Settings, HardDrive, ShieldCheck, TrendingUp, CheckCircle2, XCircle } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { DndContext, closestCenter } from '@dnd-kit/core';
import { arrayMove, SortableContext, rectSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useUserStore } from '@/store/userStore';

function SortableItem({ id, children }: { id: string, children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  const style = { transform: CSS.Transform.toString(transform), transition };
  return <div ref={setNodeRef} style={style} {...attributes} {...listeners}>{children}</div>;
}

export default function Admin() {
  const { user } = useUserStore();
  const [failedSales, setFailedSales] = useState<Sale[]>([]);
  const [manualReviewSales, setManualReviewSales] = useState<Sale[]>([]);
  const [failedTaxInvoices, setFailedTaxInvoices] = useState<Sale[]>([]);
  const [isRetrying, setIsRetrying] = useState<string | null>(null);
  const [isRetryingTax, setIsRetryingTax] = useState<string | null>(null);
  const [storage, setStorage] = useState<{ usage: number, quota: number, percentage: number } | null>(null);
  const [items, setItems] = useState(['storage', 'manual', 'sales', 'tax']);

  useEffect(() => {
    if (!user?.tenantId) return;

    let mounted = true;
    const loadData = async () => {
      const sales = await getFailedSales(user.tenantId!);
      const manual = await getManualReviewSales(user.tenantId!);
      const taxInvoices = await getFailedTaxInvoices(user.tenantId!);
      const storageInfo = await getStorageUsage();
      if (mounted) {
        setFailedSales(sales);
        setManualReviewSales(manual);
        setFailedTaxInvoices(taxInvoices);
        setStorage(storageInfo);
      }
    };
    loadData();
    return () => {
      mounted = false;
    };
  }, [user?.tenantId]);

  const handleRetry = async (saleId: string) => {
    if (!user?.tenantId) return;
    setIsRetrying(saleId);
    await retryFailedSale(saleId, user.tenantId);
    const sales = await getFailedSales(user.tenantId);
    setFailedSales(sales);
    setIsRetrying(null);
  };

  const handleRetryTax = async (saleId: string) => {
    if (!user?.tenantId) return;
    setIsRetryingTax(saleId);
    const result = await retryFailedTaxInvoice(saleId, user.tenantId);
    if (result.success) {
      toast.success('تم إرسال الفاتورة الضريبية بنجاح');
    } else {
      toast.error('فشل إرسال الفاتورة الضريبية');
    }
    const taxInvoices = await getFailedTaxInvoices(user.tenantId);
    setFailedTaxInvoices(taxInvoices);
    setIsRetryingTax(null);
  };

  const handleResolve = async (saleId: string, action: 'force' | 'cancel') => {
    if (!user?.tenantId) return;
    await resolveConflict(saleId, user.tenantId, action);
    const manual = await getManualReviewSales(user.tenantId);
    setManualReviewSales(manual);
    if (action === 'force') toast.success('جاري إعادة المزامنة بالقوة...');
    else toast.success('تم إلغاء الفاتورة بنجاح');
  };

  const components: { [key: string]: React.ReactNode } = {
    storage: storage && (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
        <div className="flex items-center gap-2 text-gray-800 mb-4">
          <HardDrive className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-bold">المساحة التخزينية المحلية (IndexedDB)</h2>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-4 overflow-hidden mb-2">
          <div 
            className={`h-full rounded-full transition-all ${storage.percentage > 80 ? 'bg-error' : 'bg-primary'}`}
            style={{ width: `${Math.min(storage.percentage, 100)}%` }}
          />
        </div>
        <div className="flex justify-between text-sm text-gray-500">
          <span>المستخدم: {(storage.usage / (1024 * 1024)).toFixed(2)} MB</span>
          <span>الإجمالي: {(storage.quota / (1024 * 1024)).toFixed(2)} MB ({storage.percentage.toFixed(1)}%)</span>
        </div>
        {storage.percentage > 80 && (
          <div className="mt-4 p-4 bg-red-50 text-red-700 rounded-xl text-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-red-100">
            <div className="flex items-center gap-2">
              <AlertCircle size={18} className="text-error" />
              <span className="font-bold">المساحة التخزينية تقترب من الامتلاء. قد يؤثر ذلك على عمل النظام دون اتصال.</span>
            </div>
            <button 
              onClick={async () => {
                try {
                  await clearCache();
                  toast.success('تم تنظيف الكاش بنجاح');
                  const storageInfo = await getStorageUsage();
                  setStorage(storageInfo);
                } catch (error) {
                  toast.error('حدث خطأ أثناء تنظيف الكاش');
                }
              }}
              className="bg-error text-white px-4 py-2 rounded-lg font-bold hover:bg-red-600 transition-colors whitespace-nowrap"
            >
              تنظيف الكاش الآن
            </button>
          </div>
        )}
      </div>
    ),
    sales: failedSales.length > 0 && (
      <div className="bg-red-50 border border-red-100 rounded-xl p-6 mb-6">
        <div className="flex items-center gap-2 text-red-700 mb-4">
          <AlertCircle className="w-5 h-5" />
          <h2 className="text-lg font-bold">فواتير فشلت مزامنتها محلياً</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="text-xs text-red-700 uppercase bg-red-100/50">
              <tr>
                <th className="px-4 py-3">رقم الفاتورة (محلي)</th>
                <th className="px-4 py-3">التاريخ</th>
                <th className="px-4 py-3">الإجمالي</th>
                <th className="px-4 py-3">الإجراء</th>
              </tr>
            </thead>
            <tbody>
              {failedSales.map((sale) => (
                <tr key={sale.id} className="border-b border-red-100">
                  <td className="px-4 py-3 font-mono">{sale.id}</td>
                  <td className="px-4 py-3">{new Date(sale.timestamp).toLocaleString('ar-EG')}</td>
                  <td className="px-4 py-3">{sale.total} ج.م</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleRetry(sale.id)}
                      disabled={isRetrying === sale.id}
                      className="flex items-center gap-1 text-red-600 hover:text-red-800 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-4 h-4 ${isRetrying === sale.id ? 'animate-spin' : ''}`} />
                      إعادة المحاولة
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    ),
    tax: failedTaxInvoices.length > 0 && (
      <div className="bg-red-50 border border-red-100 rounded-xl p-6 mb-6 shadow-sm">
        <div className="flex items-center gap-2 text-red-700 mb-4">
          <AlertCircle className="w-5 h-5" />
          <h2 className="text-lg font-bold">فواتير فشلت في الإرسال الضريبي</h2>
        </div>
        <p className="text-sm text-red-600">هناك {failedTaxInvoices.length} فواتير لم يتم إرسالها لمصلحة الضرائب.</p>
      </div>
    ),
    manual: manualReviewSales.length > 0 && (
      <div className="bg-amber-50 border border-amber-100 rounded-xl p-6 mb-6 shadow-sm">
        <div className="flex items-center gap-2 text-amber-700 mb-4">
          <AlertCircle className="w-5 h-5" />
          <h2 className="text-lg font-bold">فواتير تتطلب مراجعة يدوية (تعارض مخزون)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="text-xs text-amber-700 uppercase bg-amber-100/50">
              <tr>
                <th className="px-4 py-3">رقم الفاتورة</th>
                <th className="px-4 py-3">التاريخ</th>
                <th className="px-4 py-3">الإجمالي</th>
                <th className="px-4 py-3">الخطأ</th>
                <th className="px-4 py-3">الإجراء</th>
              </tr>
            </thead>
            <tbody>
              {manualReviewSales.map((sale) => (
                <tr key={sale.id} className="border-b border-amber-100 hover:bg-amber-100/30 transition-colors">
                  <td className="px-4 py-3 font-mono">{sale.id}</td>
                  <td className="px-4 py-3">{new Date(sale.timestamp).toLocaleString('ar-EG')}</td>
                  <td className="px-4 py-3">{sale.total} ج.م</td>
                  <td className="px-4 py-3 text-xs text-red-600 font-bold">{sale.syncError || 'تعارض غير معروف'}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-3">
                      <button
                        onClick={() => handleResolve(sale.id, 'force')}
                        className="flex items-center gap-1 text-green-600 hover:text-green-800 font-bold"
                        title="مزامنة بالرغم من نقص المخزون"
                      >
                        <CheckCircle2 size={16} />
                        مزامنة إجبارية
                      </button>
                      <button
                        onClick={() => handleResolve(sale.id, 'cancel')}
                        className="flex items-center gap-1 text-red-600 hover:text-red-800 font-bold"
                        title="إلغاء الفاتورة نهائياً"
                      >
                        <XCircle size={16} />
                        إلغاء
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  };

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-headline font-bold text-primary">لوحة الإدارة</h1>
        <div className="flex flex-wrap gap-3">
          <Link href="/admin/reports" className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors shadow-sm font-medium"><Activity size={18} className="text-primary" />التقارير</Link>
          <Link href="/admin/users" className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors shadow-sm font-medium"><Users size={18} className="text-primary" />المستخدمين</Link>
          <Link href="/admin/audit" className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors shadow-sm font-medium"><ShieldCheck size={18} className="text-primary" />سجل التدقيق</Link>
          <Link href="/admin/ai-performance" className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors shadow-sm font-medium"><TrendingUp size={18} className="text-primary" />أداء الذكاء الاصطناعي</Link>
          <Link href="/admin/forecast" className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors shadow-sm font-medium"><TrendingUp size={18} className="text-primary" />توقع الطلب</Link>
          <Link href="/admin/price-update" className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors shadow-sm font-medium"><FileSpreadsheet size={18} className="text-primary" />تحديث الأسعار</Link>
          <Link href="/admin/settings" className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors shadow-sm font-medium"><Settings size={18} className="text-primary" />إعدادات ETA</Link>
        </div>
      </div>
      
      <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={items} strategy={rectSortingStrategy}>
          {items.map(id => (
            <SortableItem key={id} id={id}>
              {components[id]}
            </SortableItem>
          ))}
        </SortableContext>
      </DndContext>

      {failedSales.length === 0 && failedTaxInvoices.length === 0 && !storage && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <p className="text-gray-500 text-center py-10">لا توجد فواتير معلقة أو فاشلة. النظام يعمل بشكل ممتاز.</p>
        </div>
      )}
    </div>
  );
}
