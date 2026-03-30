'use client';

import { useState, useEffect } from 'react';
import { Bell, X, Check, Info, AlertCircle } from 'lucide-react';
import { useUserStore } from '@/store/userStore';
import { db } from '@/lib/firebase';
import { collection, query, where, onSnapshot, orderBy, limit, updateDoc, doc } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
  read: boolean;
  createdAt: any;
}

export default function NotificationCenter() {
  const { user } = useUserStore();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const unreadCount = notifications.filter(n => !n.read).length;

  useEffect(() => {
    if (!user?.tenantId) return;

    const q = query(
      collection(db, 'tenants', user.tenantId, 'notifications'),
      orderBy('createdAt', 'desc'),
      limit(20)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification));
      setNotifications(docs);
    });

    return () => unsubscribe();
  }, [user?.tenantId]);

  const markAsRead = async (id: string) => {
    if (!user?.tenantId) return;
    await updateDoc(doc(db, 'tenants', user.tenantId, 'notifications', id), { read: true });
  };

  const markAllAsRead = async () => {
    if (!user?.tenantId) return;
    const unread = notifications.filter(n => !n.read);
    await Promise.all(unread.map(n => markAsRead(n.id)));
  };

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 hover:bg-gray-100 rounded-full relative transition-colors"
      >
        <Bell size={20} className="text-gray-600" />
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 bg-error text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full border-2 border-white">
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div 
              className="fixed inset-0 z-40" 
              onClick={() => setIsOpen(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="absolute left-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-gray-100 z-50 overflow-hidden"
            >
              <div className="p-4 border-bottom border-gray-100 flex justify-between items-center bg-gray-50/50">
                <h3 className="font-bold text-sm">التنبيهات</h3>
                {unreadCount > 0 && (
                  <button 
                    onClick={markAllAsRead}
                    className="text-[10px] text-primary font-bold hover:underline"
                  >
                    تحديد الكل كمقروء
                  </button>
                )}
              </div>

              <div className="max-h-[400px] overflow-y-auto">
                {notifications.length > 0 ? (
                  notifications.map((n) => (
                    <div 
                      key={n.id}
                      onClick={() => markAsRead(n.id)}
                      className={`p-4 border-bottom border-gray-50 cursor-pointer hover:bg-gray-50 transition-colors ${!n.read ? 'bg-primary/5' : ''}`}
                    >
                      <div className="flex gap-3">
                        <div className={`p-2 rounded-lg shrink-0 ${
                          n.type === 'error' ? 'bg-red-100 text-red-600' :
                          n.type === 'warning' ? 'bg-orange-100 text-orange-600' :
                          n.type === 'success' ? 'bg-green-100 text-green-600' :
                          'bg-blue-100 text-blue-600'
                        }`}>
                          {n.type === 'error' ? <AlertCircle size={16} /> :
                           n.type === 'warning' ? <Info size={16} /> :
                           n.type === 'success' ? <Check size={16} /> :
                           <Bell size={16} />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-xs truncate">{n.title}</p>
                          <p className="text-[11px] text-gray-600 mt-1 line-clamp-2">{n.message}</p>
                          <p className="text-[9px] text-gray-400 mt-2">
                            {n.createdAt?.toDate ? n.createdAt.toDate().toLocaleTimeString('ar-EG') : 'الآن'}
                          </p>
                        </div>
                        {!n.read && (
                          <div className="w-2 h-2 bg-primary rounded-full mt-2 shrink-0" />
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center text-gray-400">
                    <Bell size={32} className="mx-auto mb-2 opacity-20" />
                    <p className="text-xs">لا توجد تنبيهات</p>
                  </div>
                )}
              </div>

              <div className="p-3 text-center border-top border-gray-100">
                <button className="text-[11px] text-gray-500 hover:text-primary font-medium">
                  عرض جميع التنبيهات
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
