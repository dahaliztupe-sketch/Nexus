'use client';

import { useState, useEffect, useCallback } from 'react';
import { ArrowRight, ShoppingBag, Loader2, Search, Filter, CheckCircle2, AlertCircle, Clock, Phone, MapPin, Trash2, RefreshCw, Plus } from 'lucide-react';
import { getB2COrders, updateOrderStatus, simulateNewOrder, B2COrder, confirmB2COrder } from '@/services/orderService';
import { useUserStore } from '@/store/userStore';
import Link from 'next/link';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

export default function CustomerOrders() {
  const { user } = useUserStore();
  const [orders, setOrders] = useState<B2COrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchOrders = useCallback(async () => {
    if (!user?.tenantId) return;
    setLoading(true);
    try {
      const data = await getB2COrders(user.tenantId);
      setOrders(data);
    } catch (e) {
      console.error(e);
      toast.error('فشل في جلب الطلبات');
    } finally {
      setLoading(false);
    }
  }, [user?.tenantId]);

  useEffect(() => {
    fetchOrders();
  }, [user?.tenantId, fetchOrders]);

  const handleStatusUpdate = async (orderId: string, status: B2COrder['status']) => {
    if (!user?.tenantId) return;
    try {
      if (status === 'confirmed') {
        await confirmB2COrder(user.tenantId, orderId);
      } else {
        await updateOrderStatus(user.tenantId, orderId, status);
      }
      toast.success('تم تحديث حالة الطلب');
      fetchOrders();
    } catch (e) {
      console.error(e);
      toast.error('فشل تحديث الحالة');
    }
  };

  const handleSimulateOrder = async () => {
    if (!user?.tenantId) return;
    try {
      await simulateNewOrder(user.tenantId);
      toast.success('تم استلام طلب جديد (تجريبي)');
      fetchOrders();
    } catch (e) {
      console.error(e);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending': return <span className="bg-orange-50 text-orange-700 text-xs px-2 py-1 rounded-full font-bold">قيد الانتظار</span>;
      case 'confirmed': return <span className="bg-blue-50 text-blue-700 text-xs px-2 py-1 rounded-full font-bold">تم التأكيد</span>;
      case 'delivered': return <span className="bg-green-50 text-green-700 text-xs px-2 py-1 rounded-full font-bold">تم التوصيل</span>;
      case 'cancelled': return <span className="bg-red-50 text-red-700 text-xs px-2 py-1 rounded-full font-bold">ملغي</span>;
      default: return status;
    }
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-4">
            <Link href="/" className="p-2 hover:bg-gray-200 rounded-full transition-colors bg-white border border-gray-200">
              <ArrowRight size={20} className="text-gray-600" />
            </Link>
            <div>
              <h1 className="text-3xl font-headline font-bold text-on-surface">طلبات العملاء (B2C)</h1>
              <p className="text-gray-500 text-sm mt-1">إدارة الطلبات القادمة من تطبيق الهاتف والموقع</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button 
              onClick={handleSimulateOrder}
              className="flex items-center gap-2 bg-secondary/10 text-secondary px-4 py-2 rounded-xl font-bold hover:bg-secondary/20 transition-colors"
            >
              <Plus size={20} />
              محاكاة طلب جديد
            </button>
            <button 
              onClick={fetchOrders}
              className="p-2 text-gray-400 hover:text-primary transition-colors"
            >
              <RefreshCw size={24} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="p-3 bg-orange-50 text-orange-600 rounded-xl">
              <Clock size={24} />
            </div>
            <div>
              <p className="text-xs text-gray-400">طلبات جديدة</p>
              <p className="text-xl font-bold">{orders.filter(o => o.status === 'pending').length}</p>
            </div>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
              <ShoppingBag size={24} />
            </div>
            <div>
              <p className="text-xs text-gray-400">قيد التحضير</p>
              <p className="text-xl font-bold">{orders.filter(o => o.status === 'confirmed').length}</p>
            </div>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="p-3 bg-green-50 text-green-600 rounded-xl">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <p className="text-xs text-gray-400">تم التوصيل</p>
              <p className="text-xl font-bold">{orders.filter(o => o.status === 'delivered').length}</p>
            </div>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="p-3 bg-red-50 text-red-600 rounded-xl">
              <AlertCircle size={24} />
            </div>
            <div>
              <p className="text-xs text-gray-400">طلبات ملغاة</p>
              <p className="text-xl font-bold">{orders.filter(o => o.status === 'cancelled').length}</p>
            </div>
          </div>
        </div>

        {/* Search & List */}
        <div className="space-y-4">
          {loading ? (
            <div className="flex justify-center p-12">
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 flex flex-col items-center justify-center shadow-sm border border-gray-100 text-gray-300">
              <ShoppingBag size={64} className="mb-4 opacity-10" />
              <p>لا توجد طلبات عملاء حالياً</p>
            </div>
          ) : (
            orders.map(order => (
              <div key={order.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-shadow">
                <div className="p-6">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center font-bold text-gray-500">
                        {order.customerName.charAt(0)}
                      </div>
                      <div>
                        <h3 className="font-bold text-lg">{order.customerName}</h3>
                        <div className="flex items-center gap-4 text-xs text-gray-500 mt-1">
                          <span className="flex items-center gap-1"><Phone size={12} /> {order.customerPhone}</span>
                          <span className="flex items-center gap-1"><MapPin size={12} /> {order.address}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {getStatusBadge(order.status)}
                      <p className="text-xs text-gray-400">
                        {order.createdAt?.toDate ? format(order.createdAt.toDate(), 'dd/MM/yyyy HH:mm') : '---'}
                      </p>
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-xl p-4 mb-6">
                    <table className="w-full text-right text-sm">
                      <thead>
                        <tr className="text-gray-400">
                          <th className="pb-2 font-medium">المنتج</th>
                          <th className="pb-2 font-medium text-center">الكمية</th>
                          <th className="pb-2 font-medium text-left">السعر</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {order.items.map((item, idx) => (
                          <tr key={idx}>
                            <td className="py-2 font-bold">{item.tradeName}</td>
                            <td className="py-2 text-center">{item.quantity}</td>
                            <td className="py-2 text-left">{item.price.toFixed(2)} ج.م</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-gray-200">
                          <td colSpan={2} className="pt-3 font-bold">الإجمالي</td>
                          <td className="pt-3 font-bold text-left text-primary text-lg">{order.total.toFixed(2)} ج.م</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  <div className="flex justify-end gap-3">
                    {order.status === 'pending' && (
                      <>
                        <button 
                          onClick={() => handleStatusUpdate(order.id, 'cancelled')}
                          className="px-6 py-2 rounded-xl border border-red-100 text-red-600 font-bold hover:bg-red-50 transition-colors"
                        >
                          إلغاء الطلب
                        </button>
                        <button 
                          onClick={() => handleStatusUpdate(order.id, 'confirmed')}
                          className="px-6 py-2 rounded-xl bg-primary text-white font-bold hover:bg-primary/90 transition-colors"
                        >
                          تأكيد الطلب
                        </button>
                      </>
                    )}
                    {order.status === 'confirmed' && (
                      <button 
                        onClick={() => handleStatusUpdate(order.id, 'delivered')}
                        className="px-6 py-2 rounded-xl bg-green-600 text-white font-bold hover:bg-green-700 transition-colors"
                      >
                        تم التوصيل
                      </button>
                    )}
                    <button className="p-2 text-gray-400 hover:text-error transition-colors">
                      <Trash2 size={20} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
