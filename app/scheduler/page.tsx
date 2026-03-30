'use client';

import { useState, useEffect, useCallback } from 'react';
import { Calendar, Plus, MessageCircle, CheckCircle, Clock } from 'lucide-react';
import { useUiStore } from '@/store/uiStore';
import { addReminder, getReminders, updateReminderStatus, Reminder } from '@/services/schedulerService';
import { requestNotificationPermission, scheduleReminder } from '@/services/notificationService';
import { format } from 'date-fns';
import { useUserStore } from '@/store/userStore';

export default function Scheduler() {
  const { user } = useUserStore();
  const { addToast } = useUiStore();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form State
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [medicationName, setMedicationName] = useState('');
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [nextDate, setNextDate] = useState('');

  const fetchReminders = useCallback(async () => {
    if (!user?.tenantId) return;
    setLoading(true);
    try {
      const data = await getReminders(user.tenantId);
      setReminders(data);
    } catch (error) {
      console.error('Error fetching reminders:', error);
      addToast('فشل جلب التذكيرات', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast, user?.tenantId]);

  useEffect(() => {
    fetchReminders();
    requestNotificationPermission();
  }, [fetchReminders]);

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName || !phone || !medicationName || !nextDate || !user?.tenantId) {
      addToast('يرجى تعبئة جميع الحقول', 'error');
      return;
    }

    setSaving(true);
    try {
      await addReminder({
        patientName,
        phone,
        medicationName,
        frequency,
        nextDate,
        status: 'active'
      }, user.tenantId);
      addToast('تم إضافة التذكير بنجاح', 'success');
      
      // Schedule local notification if supported
      scheduleReminder(
        'تذكير دواء',
        `حان موعد دواء ${medicationName} للمريض ${patientName}`,
        nextDate
      );
      
      // Reset form
      setPatientName('');
      setPhone('');
      setMedicationName('');
      setFrequency('daily');
      setNextDate('');
      
      fetchReminders();
    } catch (error) {
      console.error('Error adding reminder:', error);
      addToast('فشل إضافة التذكير', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: 'active' | 'completed') => {
    if (!user?.tenantId) return;
    const newStatus = currentStatus === 'active' ? 'completed' : 'active';
    try {
      await updateReminderStatus(id, newStatus, user.tenantId);
      setReminders(reminders.map(r => r.id === id ? { ...r, status: newStatus } : r));
      addToast(`تم تغيير الحالة إلى ${newStatus === 'active' ? 'نشط' : 'مكتمل'}`, 'success');
    } catch (error) {
      console.error('Error updating status:', error);
      addToast('فشل تحديث الحالة', 'error');
    }
  };

  const handleSendWhatsApp = (phone: string, patient: string, med: string) => {
    const message = `مرحباً ${patient}، نذكرك بموعد دواء ${med}. مع تمنياتنا بالشفاء العاجل - صيدلية Nexus.`;
    const url = `https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-headline font-bold text-on-surface mb-2">جدولة الأدوية</h1>
          <p className="text-gray-500">تذكير المرضى بمواعيد الأدوية</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Add Reminder Form */}
          <div className="lg:col-span-1 bg-white p-6 rounded-2xl shadow-sm border border-gray-100 h-fit">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <Plus size={20} className="text-primary" />
              إضافة تذكير جديد
            </h2>
            
            <form onSubmit={handleAddReminder} className="space-y-4">
              <div>
                <label className="block text-sm font-label text-gray-700 mb-1.5">اسم المريض</label>
                <input 
                  type="text" 
                  className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-label text-gray-700 mb-1.5">رقم الهاتف (واتساب)</label>
                <input 
                  type="tel" 
                  className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  dir="ltr"
                  placeholder="+2010..."
                />
              </div>

              <div>
                <label className="block text-sm font-label text-gray-700 mb-1.5">اسم الدواء</label>
                <input 
                  type="text" 
                  className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                  value={medicationName}
                  onChange={(e) => setMedicationName(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-label text-gray-700 mb-1.5">التكرار</label>
                  <select 
                    className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as any)}
                  >
                    <option value="daily">يومياً</option>
                    <option value="weekly">أسبوعياً</option>
                    <option value="monthly">شهرياً</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-label text-gray-700 mb-1.5">الموعد القادم</label>
                  <input 
                    type="date" 
                    className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                    value={nextDate}
                    onChange={(e) => setNextDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button 
                type="submit"
                disabled={saving}
                className="w-full bg-primary text-white py-3 rounded-xl hover:bg-primary/90 transition-all font-bold shadow-md shadow-primary/20 disabled:opacity-70 flex justify-center items-center mt-4"
              >
                {saving ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  'حفظ التذكير'
                )}
              </button>
            </form>
          </div>

          {/* Reminders List */}
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col h-full">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <Calendar size={20} className="text-secondary" />
              قائمة التذكيرات
            </h2>
            
            <div className="flex-1 overflow-auto">
              {loading ? (
                <div className="h-full flex items-center justify-center">
                  <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin"></div>
                </div>
              ) : reminders.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400 py-12">
                  <Clock size={48} className="mb-4 opacity-20" />
                  <p>لا توجد تذكيرات مجدولة حالياً</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {reminders.map((reminder) => {
                    const isPast = new Date(reminder.nextDate) < new Date(new Date().setHours(0,0,0,0));
                    const isToday = reminder.nextDate === format(new Date(), 'yyyy-MM-dd');
                    
                    return (
                      <div key={reminder.id} className={`p-4 rounded-xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 transition-all ${
                        reminder.status === 'completed' ? 'bg-gray-50 border-gray-100 opacity-70' :
                        isPast ? 'bg-error/5 border-error/20' :
                        isToday ? 'bg-orange-50 border-orange-200' :
                        'bg-white border-gray-200 hover:border-primary/30'
                      }`}>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-bold text-lg">{reminder.patientName}</h3>
                            <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                              reminder.status === 'completed' ? 'bg-gray-200 text-gray-600' :
                              isPast ? 'bg-error text-white' :
                              isToday ? 'bg-orange-500 text-white' :
                              'bg-primary/10 text-primary'
                            }`}>
                              {reminder.status === 'completed' ? 'مكتمل' : isPast ? 'متأخر' : isToday ? 'اليوم' : 'قادم'}
                            </span>
                          </div>
                          <p className="text-sm text-gray-600 mb-2">
                            <span className="font-bold text-gray-800">{reminder.medicationName}</span> • 
                            تكرار: {reminder.frequency === 'daily' ? 'يومياً' : reminder.frequency === 'weekly' ? 'أسبوعياً' : 'شهرياً'}
                          </p>
                          <p className="text-xs text-gray-500 flex items-center gap-1">
                            <Calendar size={12} />
                            الموعد: <span className="font-bold" dir="ltr">{reminder.nextDate}</span>
                          </p>
                        </div>
                        
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          <button 
                            onClick={() => handleSendWhatsApp(reminder.phone, reminder.patientName, reminder.medicationName)}
                            className="flex-1 sm:flex-none bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366]/20 p-2 rounded-lg transition-colors flex items-center justify-center gap-2"
                            title="إرسال واتساب"
                          >
                            <MessageCircle size={18} />
                            <span className="text-sm font-bold sm:hidden">واتساب</span>
                          </button>
                          
                          <button 
                            onClick={() => handleToggleStatus(reminder.id, reminder.status)}
                            className={`flex-1 sm:flex-none p-2 rounded-lg transition-colors flex items-center justify-center gap-2 ${
                              reminder.status === 'completed' 
                                ? 'bg-gray-200 text-gray-600 hover:bg-gray-300' 
                                : 'bg-primary/10 text-primary hover:bg-primary hover:text-white'
                            }`}
                            title={reminder.status === 'completed' ? 'إعادة التنشيط' : 'تحديد كمكتمل'}
                          >
                            <CheckCircle size={18} />
                            <span className="text-sm font-bold sm:hidden">
                              {reminder.status === 'completed' ? 'تنشيط' : 'إكمال'}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
