'use client';

import { useState, useEffect } from 'react';
import { db, auth } from '@/lib/firebase';
import { collection, getDocs, addDoc, doc, setDoc, query, orderBy, limit } from 'firebase/firestore';
import { useUserStore } from '@/store/userStore';
import { useRouter } from 'next/navigation';
import { Plus, Users, Building2, Activity, ShieldCheck, Settings } from 'lucide-react';
import toast from 'react-hot-toast';

interface Tenant {
  id: string;
  name: string;
  adminEmail: string;
  createdAt: string;
  status: 'active' | 'suspended';
}

export default function SuperAdminDashboard() {
  const { user } = useUserStore();
  const router = useRouter();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTenant, setNewTenant] = useState({ id: '', name: '', adminEmail: '' });

  useEffect(() => {
    // Check if user is super admin
    if (user && user.email !== 'abdalrahman32008@gmail.com') {
      toast.error('غير مصرح لك بالدخول');
      router.push('/');
      return;
    }

    const fetchTenants = async () => {
      try {
        const snapshot = await getDocs(collection(db, 'tenants_metadata'));
        const tenantsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Tenant));
        setTenants(tenantsList);
      } catch (error) {
        console.error('Error fetching tenants:', error);
        toast.error('فشل تحميل قائمة الصيدليات');
      } finally {
        setLoading(false);
      }
    };

    if (user) fetchTenants();
  }, [user, router]);

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTenant.id || !newTenant.name || !newTenant.adminEmail) {
      toast.error('يرجى ملء جميع الحقول');
      return;
    }

    try {
      // 1. Create tenant metadata
      const tenantRef = doc(db, 'tenants_metadata', newTenant.id);
      await setDoc(tenantRef, {
        name: newTenant.name,
        adminEmail: newTenant.adminEmail,
        createdAt: new Date().toISOString(),
        status: 'active'
      });

      // 2. Initialize tenant settings
      const settingsRef = doc(db, 'tenants', newTenant.id, 'eta_settings', 'config');
      await setDoc(settingsRef, {
        pharmacyName: newTenant.name,
        apiUrl: 'https://api.preprod.invoicing.eta.gov.eg',
        clientId: '',
        clientSecret: ''
      });

      toast.success('تم إنشاء الصيدلية بنجاح');
      setTenants([...tenants, { ...newTenant, createdAt: new Date().toISOString(), status: 'active' }]);
      setShowAddModal(false);
      setNewTenant({ id: '', name: '', adminEmail: '' });
    } catch (error) {
      console.error('Error creating tenant:', error);
      toast.error('فشل إنشاء الصيدلية');
    }
  };

  if (loading) return <div className="p-8 text-center">جاري التحميل...</div>;

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-primary flex items-center gap-3">
            <ShieldCheck className="text-primary" size={32} />
            لوحة تحكم Super Admin
          </h1>
          <p className="text-gray-500 mt-1">إدارة الصيدليات المشتركة في النظام</p>
        </div>
        <button 
          onClick={() => setShowAddModal(true)}
          className="bg-primary text-white px-6 py-3 rounded-xl flex items-center gap-2 hover:bg-primary/90 transition-all shadow-lg shadow-primary/20"
        >
          <Plus size={20} />
          إضافة صيدلية جديدة
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
              <Building2 size={24} />
            </div>
            <div>
              <p className="text-sm text-gray-500">إجمالي الصيدليات</p>
              <p className="text-2xl font-bold">{tenants.length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-success/10 rounded-xl flex items-center justify-center text-success">
              <Activity size={24} />
            </div>
            <div>
              <p className="text-sm text-gray-500">نشطة حالياً</p>
              <p className="text-2xl font-bold">{tenants.filter(t => t.status === 'active').length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-warning/10 rounded-xl flex items-center justify-center text-warning">
              <Users size={24} />
            </div>
            <div>
              <p className="text-sm text-gray-500">إجمالي المستخدمين</p>
              <p className="text-2xl font-bold">-</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <table className="w-full text-right">
          <thead className="bg-gray-50 border-bottom border-gray-100">
            <tr>
              <th className="px-6 py-4 text-sm font-bold text-gray-700">معرف الصيدلية (Tenant ID)</th>
              <th className="px-6 py-4 text-sm font-bold text-gray-700">اسم الصيدلية</th>
              <th className="px-6 py-4 text-sm font-bold text-gray-700">البريد الإلكتروني للمدير</th>
              <th className="px-6 py-4 text-sm font-bold text-gray-700">تاريخ الانضمام</th>
              <th className="px-6 py-4 text-sm font-bold text-gray-700">الحالة</th>
              <th className="px-6 py-4 text-sm font-bold text-gray-700">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {tenants.map((tenant) => (
              <tr key={tenant.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-6 py-4 font-mono text-sm">{tenant.id}</td>
                <td className="px-6 py-4 font-bold">{tenant.name}</td>
                <td className="px-6 py-4">{tenant.adminEmail}</td>
                <td className="px-6 py-4 text-sm text-gray-500">{new Date(tenant.createdAt).toLocaleDateString('ar-EG')}</td>
                <td className="px-6 py-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                    tenant.status === 'active' ? 'bg-success/10 text-success' : 'bg-error/10 text-error'
                  }`}>
                    {tenant.status === 'active' ? 'نشط' : 'موقف'}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <div className="flex gap-2">
                    <button className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 transition-colors">
                      <Settings size={18} />
                    </button>
                    <button className="p-2 hover:bg-gray-100 rounded-lg text-primary transition-colors">
                      <Activity size={18} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-8 w-full max-w-md shadow-2xl">
            <h2 className="text-2xl font-bold mb-6">إضافة صيدلية جديدة</h2>
            <form onSubmit={handleCreateTenant} className="space-y-4">
              <div>
                <label className="block text-sm font-bold mb-1">معرف الصيدلية (Tenant ID)</label>
                <input 
                  type="text" 
                  className="w-full border p-3 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none"
                  value={newTenant.id}
                  onChange={(e) => setNewTenant({ ...newTenant, id: e.target.value })}
                  placeholder="مثال: demo_pharmacy"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">اسم الصيدلية</label>
                <input 
                  type="text" 
                  className="w-full border p-3 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none"
                  value={newTenant.name}
                  onChange={(e) => setNewTenant({ ...newTenant, name: e.target.value })}
                  placeholder="مثال: صيدلية الأمل"
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">البريد الإلكتروني للمدير</label>
                <input 
                  type="email" 
                  className="w-full border p-3 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none"
                  value={newTenant.adminEmail}
                  onChange={(e) => setNewTenant({ ...newTenant, adminEmail: e.target.value })}
                  placeholder="admin@pharmacy.com"
                  dir="ltr"
                />
              </div>
              <div className="flex gap-3 mt-8">
                <button 
                  type="submit"
                  className="flex-1 bg-primary text-white py-3 rounded-xl font-bold hover:bg-primary/90 transition-all"
                >
                  إنشاء
                </button>
                <button 
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-xl font-bold hover:bg-gray-200 transition-all"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
