'use client';

import { useState, useEffect, useCallback } from 'react';
import { collection, getDocs, doc, updateDoc, setDoc } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { db } from '@/lib/firebase';
import { User, ShieldAlert, Edit2, Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useUserStore } from '@/store/userStore';

interface AppUser {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'manager' | 'pharmacist' | 'cashier';
  status: 'active' | 'inactive';
  permissions: string[];
  createdAt: string;
  tenantId: string;
}

export default function UsersManagementPage() {
  const { user } = useUserStore();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AppUser | null>(null);
  const [newRole, setNewRole] = useState<'admin' | 'manager' | 'pharmacist' | 'cashier'>('pharmacist');
  const [newStatus, setNewStatus] = useState<'active' | 'inactive'>('active');
  const [newPermissions, setNewPermissions] = useState<string[]>([]);
  
  // Add User Form State
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newName, setNewName] = useState('');

  const fetchUsers = useCallback(async () => {
    if (!user?.tenantId) return;
    setLoading(true);
    try {
      const usersCollection = collection(db, 'tenants', user.tenantId, 'users');
      const usersSnapshot = await getDocs(usersCollection);
      const usersList = usersSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as AppUser[];
      setUsers(usersList);
    } catch (error) {
      console.error("Error fetching users:", error);
      toast.error("فشل في جلب بيانات المستخدمين");
    } finally {
      setLoading(false);
    }
  }, [user?.tenantId]);

  useEffect(() => {
    fetchUsers();
  }, [user?.tenantId, fetchUsers]);

  const handleEditClick = (user: AppUser) => {
    setSelectedUser(user);
    setNewRole(user.role);
    setNewStatus(user.status || 'active');
    setNewPermissions(user.permissions || []);
    setIsEditModalOpen(true);
  };

  const handleUpdateUser = async () => {
    if (!selectedUser || !user?.tenantId) return;
    
    try {
      const userRef = doc(db, 'tenants', user.tenantId, 'users', selectedUser.id);
      await updateDoc(userRef, {
        role: newRole,
        status: newStatus,
        permissions: newPermissions
      });
      
      toast.success("تم تحديث بيانات المستخدم بنجاح");
      setIsEditModalOpen(false);
      fetchUsers();
    } catch (error) {
      console.error("Error updating user:", error);
      toast.error("فشل في تحديث البيانات");
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.tenantId) return;
    try {
      const functions = getFunctions();
      const createUserFn = httpsCallable(functions, 'createUser');
      
      await createUserFn({
        email: newEmail,
        password: newPassword,
        name: newName,
        role: newRole,
        tenantId: user.tenantId
      });

      toast.success("تم إضافة المستخدم بنجاح");
      setIsAddModalOpen(false);
      setNewEmail('');
      setNewPassword('');
      setNewName('');
      fetchUsers();
    } catch (error) {
      console.error("Error adding user:", error);
      toast.error("فشل في إضافة المستخدم");
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">إدارة المستخدمين</h1>
          <p className="text-gray-500">إدارة حسابات الصيادلة والمديرين وصلاحياتهم.</p>
        </div>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="bg-primary text-white px-4 py-2 rounded-xl font-bold hover:bg-primary/90 transition-colors flex items-center gap-2"
        >
          <Plus size={20} />
          إضافة مستخدم
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="p-4 font-bold text-gray-700">الاسم</th>
                <th className="p-4 font-bold text-gray-700">البريد الإلكتروني</th>
                <th className="p-4 font-bold text-gray-700">الدور</th>
                <th className="p-4 font-bold text-gray-700">الحالة</th>
                <th className="p-4 font-bold text-gray-700">تاريخ الانضمام</th>
                <th className="p-4 font-bold text-gray-700">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center">
                    <div className="flex justify-center">
                      <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin"></div>
                    </div>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500">
                    لا يوجد مستخدمين
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                    <td className="p-4 font-medium text-gray-900">{user.name}</td>
                    <td className="p-4 text-gray-600">{user.email}</td>
                    <td className="p-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                        user.role === 'admin' ? 'bg-purple-100 text-purple-700' :
                        user.role === 'manager' ? 'bg-indigo-100 text-indigo-700' :
                        user.role === 'pharmacist' ? 'bg-blue-100 text-blue-700' :
                        'bg-gray-100 text-gray-700'
                      }`}>
                        {user.role === 'admin' ? <ShieldAlert size={14} /> : <User size={14} />}
                        {user.role === 'admin' ? 'مدير' : 
                         user.role === 'manager' ? 'مسؤول' :
                         user.role === 'pharmacist' ? 'صيدلي' : 'كاشير'}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        user.status === 'inactive' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                      }`}>
                        {user.status === 'inactive' ? 'غير نشط' : 'نشط'}
                      </span>
                    </td>
                    <td className="p-4 text-gray-500 text-sm">
                      {new Date(user.createdAt).toLocaleDateString('ar-EG')}
                    </td>
                    <td className="p-4">
                      <button
                        onClick={() => handleEditClick(user)}
                        className="text-primary hover:bg-primary/10 p-2 rounded-lg transition-colors"
                        title="تعديل الصلاحيات"
                      >
                        <Edit2 size={18} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Role Modal */}
      {isEditModalOpen && selectedUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-gray-900">تعديل صلاحيات المستخدم</h3>
              <button onClick={() => setIsEditModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>
            
            <div className="mb-6">
              <p className="text-sm text-gray-500 mb-1">المستخدم</p>
              <p className="font-medium text-gray-900">{selectedUser.name} ({selectedUser.email})</p>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-bold text-gray-700 mb-3">الدور</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'admin', name: 'مدير', icon: ShieldAlert },
                  { id: 'manager', name: 'مسؤول', icon: ShieldAlert },
                  { id: 'pharmacist', name: 'صيدلي', icon: User },
                  { id: 'cashier', name: 'كاشير', icon: User },
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setNewRole(r.id as any)}
                    className={`py-2 px-3 rounded-xl border-2 flex items-center gap-2 transition-all ${
                      newRole === r.id ? 'border-primary bg-primary/5 text-primary' : 'border-gray-200 text-gray-500 hover:border-gray-300'
                    }`}
                  >
                    <r.icon size={18} />
                    <span className="font-bold text-sm">{r.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-bold text-gray-700 mb-3">الحالة</label>
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setNewStatus('active')}
                  className={`flex-1 py-2 rounded-xl border-2 transition-all ${
                    newStatus === 'active' ? 'border-green-500 bg-green-50 text-green-700' : 'border-gray-200 text-gray-500'
                  }`}
                >
                  نشط
                </button>
                <button
                  type="button"
                  onClick={() => setNewStatus('inactive')}
                  className={`flex-1 py-2 rounded-xl border-2 transition-all ${
                    newStatus === 'inactive' ? 'border-red-500 bg-red-50 text-red-700' : 'border-gray-200 text-gray-500'
                  }`}
                >
                  غير نشط
                </button>
              </div>
            </div>

            <div className="mb-8">
              <label className="block text-sm font-bold text-gray-700 mb-3">الصلاحيات الإضافية</label>
              <div className="space-y-2 max-h-40 overflow-y-auto p-2 border border-gray-100 rounded-xl">
                {[
                  { id: 'edit_prices', name: 'تعديل الأسعار' },
                  { id: 'view_reports', name: 'عرض التقارير' },
                  { id: 'manage_inventory', name: 'إدارة المخزون' },
                  { id: 'process_returns', name: 'معالجة المرتجعات' },
                  { id: 'access_audit_logs', name: 'الوصول لسجل التدقيق' },
                ].map((p) => (
                  <label key={p.id} className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-1 rounded">
                    <input 
                      type="checkbox" 
                      checked={newPermissions.includes(p.id)}
                      onChange={(e) => {
                        if (e.target.checked) setNewPermissions([...newPermissions, p.id]);
                        else setNewPermissions(newPermissions.filter(id => id !== p.id));
                      }}
                      className="rounded text-primary focus:ring-primary"
                    />
                    <span className="text-sm text-gray-700">{p.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-700 font-bold hover:bg-gray-50 transition-colors"
              >
                إلغاء
              </button>
              <button
                onClick={handleUpdateUser}
                className="flex-1 py-3 rounded-xl bg-primary text-white font-bold hover:bg-primary/90 transition-colors"
              >
                حفظ التغييرات
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-gray-900">إضافة مستخدم جديد</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>
            
            <form onSubmit={handleAddUser} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1.5">الاسم</label>
                <input 
                  type="text" 
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                  className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1.5">البريد الإلكتروني</label>
                <input 
                  type="email" 
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  required
                  dir="ltr"
                  className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1.5">كلمة المرور</label>
                <input 
                  type="password" 
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  dir="ltr"
                  className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none"
                />
              </div>
              
              <div className="pt-2">
                <label className="block text-sm font-bold text-gray-700 mb-3">الدور</label>
                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => setNewRole('pharmacist')}
                    className={`flex-1 py-2 rounded-xl border-2 flex items-center justify-center gap-2 transition-all ${
                      newRole === 'pharmacist' ? 'border-primary bg-primary/5 text-primary' : 'border-gray-200 text-gray-500 hover:border-gray-300'
                    }`}
                  >
                    <User size={18} />
                    <span className="font-bold">صيدلي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewRole('admin')}
                    className={`flex-1 py-2 rounded-xl border-2 flex items-center justify-center gap-2 transition-all ${
                      newRole === 'admin' ? 'border-primary bg-primary/5 text-primary' : 'border-gray-200 text-gray-500 hover:border-gray-300'
                    }`}
                  >
                    <ShieldAlert size={18} />
                    <span className="font-bold">مدير</span>
                  </button>
                </div>
              </div>

              <div className="flex gap-3 pt-6">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-700 font-bold hover:bg-gray-50 transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-xl bg-primary text-white font-bold hover:bg-primary/90 transition-colors"
                >
                  إضافة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
