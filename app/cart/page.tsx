'use client';

import { useState } from 'react';
import { ShoppingCart, Trash2, Plus, Minus, CreditCard, MapPin, Package } from 'lucide-react';
import { useUiStore } from '@/store/uiStore';
import Link from 'next/link';

// Mock data for B2C cart
const initialCart = [
  { id: '1', name: 'بانادول اكسترا 24 قرص', price: 35, quantity: 2, image: '💊' },
  { id: '2', name: 'فيتامين سي 1000 مجم', price: 120, quantity: 1, image: '🍋' },
  { id: '3', name: 'كمامة طبية 50 قطعة', price: 50, quantity: 3, image: '😷' },
];

export default function Cart() {
  const { addToast } = useUiStore();
  const [items, setItems] = useState(initialCart);
  const [loading, setLoading] = useState(false);

  const updateQuantity = (id: string, delta: number) => {
    setItems(items.map(item => {
      if (item.id === id) {
        const newQuantity = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQuantity };
      }
      return item;
    }));
  };

  const removeItem = (id: string) => {
    setItems(items.filter(item => item.id !== id));
    addToast('تم إزالة المنتج من السلة', 'info');
  };

  const handleCheckout = () => {
    if (items.length === 0) {
      addToast('السلة فارغة', 'warning');
      return;
    }
    setLoading(true);
    // Simulate checkout process
    setTimeout(() => {
      setLoading(false);
      setItems([]);
      addToast('تم تأكيد الطلب بنجاح! سيتم التوصيل قريباً.', 'success');
    }, 2000);
  };

  const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const deliveryFee = subtotal > 0 ? 20 : 0;
  const total = subtotal + deliveryFee;

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8 flex items-center gap-3">
          <div className="w-12 h-12 bg-primary/10 text-primary rounded-2xl flex items-center justify-center">
            <ShoppingCart size={24} />
          </div>
          <div>
            <h1 className="text-3xl font-headline font-bold text-on-surface mb-1">سلة المشتريات</h1>
            <p className="text-gray-500">مراجعة المنتجات وإتمام الدفع</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Cart Items */}
          <div className="lg:col-span-2 space-y-4">
            {items.length === 0 ? (
              <div className="bg-white p-12 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center justify-center text-center">
                <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center mb-6">
                  <Package size={48} className="text-gray-300" />
                </div>
                <h2 className="text-2xl font-bold text-gray-800 mb-2">سلتك فارغة</h2>
                <p className="text-gray-500 mb-8">تصفح منتجاتنا وأضف ما تحتاجه إلى السلة</p>
                <Link href="/" className="bg-primary text-white px-8 py-3 rounded-xl font-bold hover:bg-primary/90 transition-all shadow-md shadow-primary/20">
                  العودة للرئيسية
                </Link>
              </div>
            ) : (
              items.map((item) => (
                <div key={item.id} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col sm:flex-row items-center gap-4 transition-all hover:shadow-md">
                  <div className="w-20 h-20 bg-gray-50 rounded-xl flex items-center justify-center text-4xl shrink-0">
                    {item.image}
                  </div>
                  
                  <div className="flex-1 text-center sm:text-right">
                    <h3 className="font-bold text-lg text-gray-800 mb-1">{item.name}</h3>
                    <p className="text-primary font-bold">{item.price.toFixed(2)} ج.م</p>
                  </div>
                  
                  <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end mt-4 sm:mt-0">
                    <div className="flex items-center bg-gray-50 rounded-lg p-1 border border-gray-100">
                      <button 
                        onClick={() => updateQuantity(item.id, -1)}
                        className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-white hover:shadow-sm transition-all text-gray-600"
                      >
                        <Minus size={16} />
                      </button>
                      <span className="w-10 text-center font-bold">{item.quantity}</span>
                      <button 
                        onClick={() => updateQuantity(item.id, 1)}
                        className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-white hover:shadow-sm transition-all text-gray-600"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                    
                    <div className="text-left sm:text-right min-w-[80px]">
                      <p className="text-xs text-gray-500 mb-1">الإجمالي</p>
                      <p className="font-bold text-lg">{(item.price * item.quantity).toFixed(2)}</p>
                    </div>
                    
                    <button 
                      onClick={() => removeItem(item.id)}
                      className="w-10 h-10 flex items-center justify-center rounded-xl bg-error/5 text-error hover:bg-error hover:text-white transition-all ml-2"
                      title="حذف المنتج"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 sticky top-8">
              <h2 className="text-xl font-bold mb-6 border-b border-gray-100 pb-4">ملخص الطلب</h2>
              
              <div className="space-y-4 mb-6">
                <div className="flex justify-between items-center text-gray-600">
                  <span>المجموع الفرعي</span>
                  <span className="font-bold">{subtotal.toFixed(2)} ج.م</span>
                </div>
                <div className="flex justify-between items-center text-gray-600">
                  <span>رسوم التوصيل</span>
                  <span className="font-bold">{deliveryFee.toFixed(2)} ج.م</span>
                </div>
                
                <div className="pt-4 border-t border-gray-100 flex justify-between items-center">
                  <span className="font-bold text-lg">الإجمالي الكلي</span>
                  <span className="font-bold text-2xl text-primary">{total.toFixed(2)} ج.م</span>
                </div>
              </div>

              <div className="space-y-4 mb-8">
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-start gap-3">
                  <MapPin size={20} className="text-gray-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-bold text-gray-700 mb-1">عنوان التوصيل</p>
                    <p className="text-xs text-gray-500 leading-relaxed">القاهرة، مدينة نصر، شارع مكرم عبيد، عمارة 15، شقة 4</p>
                    <button className="text-xs text-primary font-bold mt-2 hover:underline">تغيير العنوان</button>
                  </div>
                </div>
                
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-start gap-3">
                  <CreditCard size={20} className="text-gray-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-bold text-gray-700 mb-1">طريقة الدفع</p>
                    <p className="text-xs text-gray-500">الدفع عند الاستلام (كاش)</p>
                    <button className="text-xs text-primary font-bold mt-2 hover:underline">تغيير الطريقة</button>
                  </div>
                </div>
              </div>

              <button 
                onClick={handleCheckout}
                disabled={items.length === 0 || loading}
                className="w-full bg-primary text-white py-4 rounded-xl hover:bg-primary/90 transition-all font-bold shadow-lg shadow-primary/20 disabled:opacity-50 flex justify-center items-center text-lg"
              >
                {loading ? (
                  <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  'تأكيد الطلب والدفع'
                )}
              </button>
              
              <p className="text-center text-xs text-gray-400 mt-4 flex items-center justify-center gap-1">
                <ShieldCheck size={14} />
                دفع آمن وموثوق 100%
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ShieldCheck(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}
