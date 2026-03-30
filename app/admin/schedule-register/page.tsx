'use client';

import { useState, useEffect } from 'react';
import { getScheduleEntries } from '@/services/scheduleRegisterService';
import { useUserStore } from '@/store/userStore';
import toast from 'react-hot-toast';

export default function ScheduleRegisterView() {
  const { user } = useUserStore();
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchEntries = async () => {
      if (!user?.tenantId) return;
      try {
        const data = await getScheduleEntries(user.tenantId);
        setEntries(data);
      } catch (e) {
        console.error(e);
        toast.error('فشل في جلب سجل السموم');
      } finally {
        setLoading(false);
      }
    };
    fetchEntries();
  }, [user?.tenantId]);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">سجل أدوية الجدول (السموم)</h1>
      {loading ? (
        <p>جاري التحميل...</p>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <table className="w-full text-sm text-right">
            <thead className="bg-gray-50 text-gray-700 font-bold">
              <tr>
                <th className="p-4">التاريخ</th>
                <th className="p-4">اسم المريض</th>
                <th className="p-4">الرقم القومي</th>
                <th className="p-4">اسم الطبيب</th>
                <th className="p-4">المنتج</th>
                <th className="p-4">الكمية</th>
              </tr>
            </thead>
            <tbody>
              {entries.map(entry => (
                <tr key={entry.id} className="border-t border-gray-100">
                  <td className="p-4">{new Date(entry.timestamp).toLocaleString('ar-EG')}</td>
                  <td className="p-4">{entry.patientName}</td>
                  <td className="p-4">{entry.patientNationalId}</td>
                  <td className="p-4">{entry.doctorName}</td>
                  <td className="p-4">{entry.productId}</td>
                  <td className="p-4">{entry.quantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
