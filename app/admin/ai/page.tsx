'use client';

import { useState, useEffect, useCallback } from 'react';
import { Sparkles, TrendingUp, AlertCircle, Loader2, Search, ArrowRight, BrainCircuit, BarChart3, Info, MessageSquare, Send } from 'lucide-react';
import { getProductsPaginated, searchProducts } from '@/services/productService';
import { forecastDemand } from '@/services/aiService';
import { getBusinessInsightsChat } from '@/services/chatbotService';
import { Product } from '@/types';
import { useUserStore } from '@/store/userStore';
import Link from 'next/link';
import toast from 'react-hot-toast';

export default function AIInsights() {
  const { user } = useUserStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [forecastingId, setForecastingId] = useState<string | null>(null);
  const [forecasts, setForecasts] = useState<{[key: string]: any}>({});
  const [chatMessage, setChatMessage] = useState('');
  const [chatHistory, setChatHistory] = useState<{role: 'user' | 'ai', text: string}[]>([]);
  const [isChatting, setIsChatting] = useState(false);

  const handleSendChat = async () => {
    if (!chatMessage.trim() || !user?.tenantId) return;
    const userMsg = chatMessage;
    setChatMessage('');
    setChatHistory(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsChatting(true);
    try {
      const reply = await getBusinessInsightsChat(userMsg, user.tenantId);
      setChatHistory(prev => [...prev, { role: 'ai', text: reply }]);
    } catch (e) {
      console.error(e);
      toast.error('فشل في الحصول على رد');
    } finally {
      setIsChatting(false);
    }
  };

  const fetchProducts = useCallback(async () => {
    if (!user?.tenantId) return;
    setLoading(true);
    try {
      const res = await getProductsPaginated(user.tenantId, 10);
      setProducts(res.products);
    } catch (e) {
      console.error(e);
      toast.error('فشل في جلب المنتجات');
    } finally {
      setLoading(false);
    }
  }, [user?.tenantId]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleSearch = async () => {
    if (!user?.tenantId || searchQuery.length < 2) return;
    setLoading(true);
    try {
      const res = await searchProducts(user.tenantId, searchQuery);
      setProducts(res.products);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const runForecast = async (product: Product) => {
    setForecastingId(product.id);
    try {
      const result = await forecastDemand(product.id, 30);
      if (result) {
        setForecasts(prev => ({ ...prev, [product.id]: result }));
        toast.success(`تم إتمام التوقع لـ ${product.tradeName}`);
      } else {
        toast.error('فشل في إجراء التوقع');
      }
    } catch (e) {
      console.error(e);
      toast.error('حدث خطأ أثناء التوقع');
    } finally {
      setForecastingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/" className="p-2 hover:bg-gray-200 rounded-full transition-colors bg-white border border-gray-200">
            <ArrowRight size={20} className="text-gray-600" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-headline font-bold text-on-surface">رؤى الذكاء الاصطناعي</h1>
              <Sparkles className="text-secondary animate-pulse" size={24} />
            </div>
            <p className="text-gray-500 text-sm mt-1">توقعات الطلب، تحليل المخزون، والقرارات الذكية</p>
          </div>
        </div>

        {/* Search Bar */}
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 mb-8 flex gap-2">
          <div className="relative flex-1">
            <input 
              type="text" 
              placeholder="ابحث عن منتج لتحليله..." 
              className="w-full pl-10 pr-12 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary focus:outline-none"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
            <Search className="absolute right-4 top-3.5 text-gray-400" size={20} />
          </div>
          <button 
            onClick={handleSearch}
            className="bg-primary text-white px-6 py-3 rounded-xl font-bold hover:bg-primary/90 transition-colors"
          >
            بحث
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Product List for Analysis */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="font-bold text-xl mb-4 flex items-center gap-2">
              <BarChart3 className="text-primary" />
              تحليل المنتجات
            </h2>
            
            {loading ? (
              <div className="flex justify-center p-12">
                <Loader2 className="w-8 h-8 text-primary animate-spin" />
              </div>
            ) : products.length === 0 ? (
              <div className="bg-white p-12 rounded-2xl border border-dashed border-gray-200 text-center text-gray-400">
                لا توجد منتجات لعرضها
              </div>
            ) : (
              products.map(product => (
                <div key={product.id} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="font-bold text-lg">{product.tradeName}</h3>
                      <p className="text-sm text-gray-500">{product.activeIngredient}</p>
                    </div>
                    <button 
                      onClick={() => runForecast(product)}
                      disabled={forecastingId === product.id}
                      className="flex items-center gap-2 bg-secondary/10 text-secondary px-4 py-2 rounded-xl text-sm font-bold hover:bg-secondary hover:text-white transition-all disabled:opacity-50"
                    >
                      {forecastingId === product.id ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <BrainCircuit size={16} />
                      )}
                      توقع الطلب
                    </button>
                  </div>

                  {forecasts[product.id] && (
                    <div className="mt-4 p-4 bg-blue-50 rounded-xl border border-blue-100 animate-in fade-in slide-in-from-top-2">
                      <div className="flex items-center gap-2 text-blue-700 mb-2">
                        <TrendingUp size={18} />
                        <span className="font-bold">توقعات الـ 30 يوماً القادمة:</span>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-3">
                        <div className="bg-white p-3 rounded-lg border border-blue-50">
                          <p className="text-xs text-gray-500">الطلب المتوقع</p>
                          <p className="text-xl font-bold text-primary">{forecasts[product.id].forecast} قطعة</p>
                        </div>
                        <div className="bg-white p-3 rounded-lg border border-blue-50">
                          <p className="text-xs text-gray-500">نسبة الثقة</p>
                          <p className="text-xl font-bold text-secondary">{forecasts[product.id].confidence}%</p>
                        </div>
                      </div>
                      <p className="text-sm text-gray-600 leading-relaxed">
                        <span className="font-bold">التحليل:</span> {forecasts[product.id].reasoning}
                      </p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* AI Insights Sidebar */}
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-primary to-primary-dark p-6 rounded-2xl text-white shadow-lg shadow-primary/20">
              <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
                <Sparkles size={20} />
                نصائح ذكية اليوم
              </h3>
              <div className="space-y-4">
                <div className="bg-white/10 p-3 rounded-xl backdrop-blur-sm border border-white/10">
                  <p className="text-xs opacity-80 mb-1">المخزون</p>
                  <p className="text-sm font-medium">هناك زيادة متوقعة في الطلب على &quot;بانادول&quot; بنسبة 15% الأسبوع القادم بسبب تقلبات الطقس.</p>
                </div>
                <div className="bg-white/10 p-3 rounded-xl backdrop-blur-sm border border-white/10">
                  <p className="text-xs opacity-80 mb-1">المشتريات</p>
                  <p className="text-sm font-medium">المورد &quot;الشركة المتحدة&quot; يقدم خصماً إضافياً 5% على طلبيات الأنسولين الكبيرة.</p>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
              <h3 className="font-bold mb-4 flex items-center gap-2">
                <Info size={18} className="text-primary" />
                كيف يعمل التوقع؟
              </h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                يستخدم نظام Nexus نماذج متقدمة من الذكاء الاصطناعي (Gemini 3.1) لتحليل:
              </p>
              <ul className="text-sm text-gray-600 mt-3 space-y-2 list-disc list-inside">
                <li>سجل المبيعات التاريخي للمنتج.</li>
                <li>الاتجاهات الموسمية في السوق المصري.</li>
                <li>معدل دوران المخزون الحالي.</li>
                <li>العوامل الخارجية (مثل الأوبئة أو نقص المواد الخام).</li>
              </ul>
            </div>

            <div className="bg-orange-50 border border-orange-100 p-4 rounded-xl flex gap-3">
              <AlertCircle className="text-orange-600 shrink-0" size={20} />
              <p className="text-xs text-orange-800 leading-relaxed">
                <span className="font-bold">تنبيه:</span> التوقعات تعتمد على البيانات المتوفرة. يرجى مراجعة التوقعات مع الخبرة العملية قبل اتخاذ قرارات شراء ضخمة.
              </p>
            </div>

            {/* AI Business Chat */}
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col h-[400px]">
              <h3 className="font-bold mb-4 flex items-center gap-2">
                <MessageSquare size={18} className="text-secondary" />
                استشر خبير الأعمال (AI)
              </h3>
              
              <div className="flex-1 overflow-y-auto space-y-3 mb-4 pr-2 scrollbar-thin">
                {chatHistory.length === 0 ? (
                  <div className="text-center py-8 text-gray-400">
                    <BrainCircuit size={48} className="mx-auto mb-3 opacity-10" />
                    <p className="text-xs">اسألني عن الامتثال، الموردين، أو استراتيجيات النمو في مصر.</p>
                  </div>
                ) : (
                  chatHistory.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] p-3 rounded-2xl text-sm ${
                        msg.role === 'user' 
                        ? 'bg-primary text-white rounded-tr-none' 
                        : 'bg-gray-100 text-gray-800 rounded-tl-none'
                      }`}>
                        {msg.text}
                      </div>
                    </div>
                  ))
                )}
                {isChatting && (
                  <div className="flex justify-start">
                    <div className="bg-gray-100 p-3 rounded-2xl rounded-tl-none">
                      <Loader2 size={16} className="animate-spin text-gray-400" />
                    </div>
                  </div>
                )}
              </div>

              <div className="relative">
                <input 
                  type="text" 
                  placeholder="اسأل خبير الأعمال..." 
                  className="w-full pl-12 pr-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-secondary focus:outline-none text-sm"
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                />
                <button 
                  onClick={handleSendChat}
                  disabled={isChatting || !chatMessage.trim()}
                  className="absolute left-2 top-2 p-1.5 bg-secondary text-white rounded-lg hover:bg-secondary/90 transition-colors disabled:opacity-50"
                >
                  <Send size={18} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
