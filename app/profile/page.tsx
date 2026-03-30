'use client';

import { useState, useEffect } from 'react';
import { User, Mail, Phone, Shield, Moon, Bell, Save, Camera, Globe, Trash2 } from 'lucide-react';
import { useUiStore } from '@/store/uiStore';
import { useUserStore } from '@/store/userStore';
import { auth, db } from '@/lib/firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { cleanupOldData } from '@/services/syncService';
import { useTheme } from 'next-themes';

export default function Profile() {
  const { addToast } = useUiStore();
  const { user, language, setLanguage } = useUserStore();
  const { theme, setTheme } = useTheme();
  const role = user?.role;
  const [loading, setLoading] = useState(false);
  
  // Profile State
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notifications, setNotifications] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      if (!user?.uid || !user?.tenantId) return;
      try {
        const docRef = doc(db, 'tenants', user.tenantId, 'users', user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setName(data.name || '');
          setPhone(data.phone || '');
          setNotifications(data.settings?.notifications ?? true);
        }
      } catch (error) {
        console.error('Error fetching profile:', error);
      }
    };
    fetchProfile();
  }, [user]);

  const handleSave = async () => {
    if (!user?.uid || !user?.tenantId) return;
    setLoading(true);
    try {
      const docRef = doc(db, 'tenants', user.tenantId, 'users', user.uid);
      await updateDoc(docRef, {
        name,
        phone,
        settings: {
          notifications
        }
      });
      addToast('تم حفظ التغييرات بنجاح', 'success');
    } catch (error) {
      console.error('Error saving profile:', error);
      addToast('فشل حفظ التغييرات', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleClearCache = async () => {
    try {
      await cleanupOldData();
      addToast('تم تنظيف الكاش والبيانات القديمة بنجاح', 'success');
    } catch (error) {
      addToast('فشل تنظيف الكاش', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-headline font-bold text-on-surface mb-2">الملف الشخصي</h1>
          <p className="text-gray-500">إدارة بيانات الحساب والإعدادات</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Profile Sidebar */}
          <div className="md:col-span-1">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center text-center">
              <div className="relative mb-4">
                <div className="w-32 h-32 bg-primary/10 rounded-full flex items-center justify-center text-primary text-4xl font-bold border-4 border-white shadow-md">
                  {name ? name.charAt(0).toUpperCase() : <User size={48} />}
                </div>
                <button className="absolute bottom-0 right-0 w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-md border border-gray-100 text-gray-500 hover:text-primary transition-colors">
                  <Camera size={18} />
                </button>
              </div>
              <h2 className="text-xl font-bold text-gray-800 mb-1">{name || 'مستخدم جديد'}</h2>
              <p className="text-sm text-gray-500 mb-4">{user?.email}</p>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-secondary/10 text-secondary rounded-full text-sm font-bold">
                <Shield size={16} />
                {role === 'admin' ? 'مدير النظام' : 'صيدلي'}
              </div>
            </div>
          </div>

          {/* Profile Form */}
          <div className="md:col-span-2 space-y-8">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
              <h3 className="text-lg font-bold mb-6 flex items-center gap-2 border-b border-gray-100 pb-4">
                <User size={20} className="text-primary" />
                البيانات الشخصية
              </h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-label text-gray-700 mb-1.5">الاسم الكامل</label>
                  <div className="relative">
                    <input 
                      type="text" 
                      className="w-full border border-gray-200 rounded-xl p-3 pr-10 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="أدخل اسمك الكامل"
                    />
                    <User size={18} className="absolute right-3 top-3.5 text-gray-400" />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-label text-gray-700 mb-1.5">البريد الإلكتروني</label>
                  <div className="relative">
                    <input 
                      type="email" 
                      className="w-full border border-gray-200 rounded-xl p-3 pr-10 bg-gray-50 text-gray-500 cursor-not-allowed"
                      value={user?.email || ''}
                      disabled
                      dir="ltr"
                    />
                    <Mail size={18} className="absolute right-3 top-3.5 text-gray-400" />
                  </div>
                  <p className="text-xs text-gray-400 mt-1">لا يمكن تغيير البريد الإلكتروني حالياً</p>
                </div>

                <div>
                  <label className="block text-sm font-label text-gray-700 mb-1.5">رقم الهاتف</label>
                  <div className="relative">
                    <input 
                      type="tel" 
                      className="w-full border border-gray-200 rounded-xl p-3 pr-10 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+2010..."
                      dir="ltr"
                    />
                    <Phone size={18} className="absolute right-3 top-3.5 text-gray-400" />
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
              <h3 className="text-lg font-bold mb-6 flex items-center gap-2 border-b border-gray-100 pb-4">
                <Shield size={20} className="text-secondary" />
                الإعدادات
              </h3>
              
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center text-gray-600">
                      <Moon size={20} />
                    </div>
                    <div>
                      <p className="font-bold text-gray-800">الوضع الليلي</p>
                      <p className="text-xs text-gray-500">تفعيل المظهر الداكن للتطبيق</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input 
                      type="checkbox" 
                      className="sr-only peer" 
                      checked={theme === 'dark'}
                      onChange={(e) => setTheme(e.target.checked ? 'dark' : 'light')}
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                  </label>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center text-gray-600">
                      <Bell size={20} />
                    </div>
                    <div>
                      <p className="font-bold text-gray-800">الإشعارات</p>
                      <p className="text-xs text-gray-500">تلقي تنبيهات النواقص والصلاحية</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input 
                      type="checkbox" 
                      className="sr-only peer" 
                      checked={notifications}
                      onChange={(e) => setNotifications(e.target.checked)}
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                  </label>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center text-gray-600">
                      <Globe size={20} />
                    </div>
                    <div>
                      <p className="font-bold text-gray-800">{language === 'ar' ? 'اللغة' : 'Language'}</p>
                      <p className="text-xs text-gray-500">{language === 'ar' ? 'تغيير لغة العرض' : 'Change display language'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-xl">
                    <button
                      onClick={() => setLanguage('ar')}
                      className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${language === 'ar' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                      العربية
                    </button>
                    <button
                      onClick={() => setLanguage('en')}
                      className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${language === 'en' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                      English
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-gray-100 pt-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-red-50 rounded-full flex items-center justify-center text-red-500">
                      <Trash2 size={20} />
                    </div>
                    <div>
                      <p className="font-bold text-gray-800">تنظيف الكاش</p>
                      <p className="text-xs text-gray-500">حذف البيانات المؤقتة والفواتير القديمة المزامنة</p>
                    </div>
                  </div>
                  <button
                    onClick={handleClearCache}
                    className="px-4 py-2 border border-red-200 text-red-600 hover:bg-red-50 rounded-lg text-sm font-bold transition-colors"
                  >
                    مسح الآن
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button 
                onClick={handleSave}
                disabled={loading}
                className="bg-primary text-white px-8 py-3 rounded-xl hover:bg-primary/90 transition-all font-bold shadow-md shadow-primary/20 disabled:opacity-70 flex items-center gap-2"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <>
                    <Save size={20} />
                    حفظ التغييرات
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
