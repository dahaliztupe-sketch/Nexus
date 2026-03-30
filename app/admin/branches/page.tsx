'use client';

import { useState, useEffect, useCallback } from 'react';
import { Plus, MapPin, Phone, Trash2, Building2, Activity } from 'lucide-react';
import { useUserStore } from '@/store/userStore';
import { useUiStore } from '@/store/uiStore';
import { addBranch, getBranches } from '@/services/branchService';
import { Branch } from '@/types';

export default function BranchesPage() {
  const { user } = useUserStore();
  const { addToast } = useUiStore();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Form State
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const fetchBranches = useCallback(async () => {
    if (!user?.tenantId) return;
    setLoading(true);
    try {
      const data = await getBranches(user.tenantId);
      setBranches(data);
    } catch (error) {
      console.error(error);
      addToast('فشل في جلب الفروع', 'error');
    } finally {
      setLoading(false);
    }
  }, [user?.tenantId, addToast]);

  useEffect(() => {
    if (user?.tenantId) {
      fetchBranches();
    }
  }, [user?.tenantId, fetchBranches]);

  const handleAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.tenantId || !name || !address || !phone) return;

    try {
      await addBranch(user.tenantId, { name, address, phone });
      addToast('تم إضافة الفرع بنجاح', 'success');
      setName('');
      setAddress('');
      setPhone('');
      setIsAdding(false);
      fetchBranches();
    } catch (error) {
      console.error(error);
      addToast('فشل في إضافة الفرع', 'error');
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">إدارة الفروع</h1>
          <p className="text-gray-500">إضافة وإدارة فروع الصيدلية المختلفة.</p>
        </div>
        <button 
          onClick={() => setIsAdding(!isAdding)}
          className="bg-primary text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-primary/90 transition-all shadow-md shadow-primary/20"
        >
          <Plus size={20} />
          إضافة فرع جديد
        </button>
      </div>

      {isAdding && (
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 mb-8 animate-in fade-in slide-in-from-top-4">
          <h2 className="text-lg font-bold mb-4">بيانات الفرع الجديد</h2>
          <form onSubmit={handleAddBranch} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">اسم الفرع</label>
              <input 
                type="text" 
                className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:outline-none"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">العنوان</label>
              <input 
                type="text" 
                className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:outline-none"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">رقم الهاتف</label>
              <input 
                type="text" 
                className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:outline-none"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
            <div className="md:col-span-3 flex justify-end gap-3 mt-2">
              <button 
                type="button" 
                onClick={() => setIsAdding(false)}
                className="px-6 py-2 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
              >
                إلغاء
              </button>
              <button 
                type="submit"
                className="bg-primary text-white px-8 py-2 rounded-xl font-bold hover:bg-primary/90 transition-all"
              >
                حفظ الفرع
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-white p-6 rounded-2xl border border-gray-100 h-48 animate-pulse">
              <div className="w-12 h-12 bg-gray-100 rounded-xl mb-4"></div>
              <div className="h-4 bg-gray-100 rounded w-3/4 mb-2"></div>
              <div className="h-3 bg-gray-100 rounded w-1/2"></div>
            </div>
          ))
        ) : branches.length === 0 ? (
          <div className="col-span-full text-center py-20 bg-white rounded-2xl border border-dashed border-gray-200">
            <Building2 size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-500">لا يوجد فروع مضافة حالياً</p>
          </div>
        ) : (
          branches.map(branch => (
            <div key={branch.id} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
                  <Building2 size={24} />
                </div>
                <div className="flex gap-2">
                  <button className="p-2 text-gray-400 hover:text-error hover:bg-error/5 rounded-lg transition-colors">
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">{branch.name}</h3>
              <div className="space-y-2 text-sm text-gray-500">
                <div className="flex items-center gap-2">
                  <MapPin size={14} />
                  {branch.address}
                </div>
                <div className="flex items-center gap-2">
                  <Phone size={14} />
                  {branch.phone}
                </div>
              </div>
              <div className="mt-6 pt-6 border-t border-gray-50 flex justify-between items-center">
                <div className="flex items-center gap-2 text-xs font-bold text-green-600 bg-green-50 px-2 py-1 rounded-md">
                  <Activity size={12} />
                  نشط
                </div>
                <button className="text-sm text-primary font-bold hover:underline">
                  عرض المخزون
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
