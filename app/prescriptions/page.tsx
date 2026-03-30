'use client';

import { useState, useRef } from 'react';
import { Camera, Upload, Search, ShoppingCart, Loader2, ArrowRight, FileText, Sparkles, Trash2 } from 'lucide-react';
import Image from 'next/image';
import { extractPrescriptionData, fuzzySearch } from '@/services/aiService';
import { searchProducts } from '@/services/productService';
import { Product } from '@/types';
import { useUserStore } from '@/store/userStore';
import Link from 'next/link';
import toast from 'react-hot-toast';

export default function PrescriptionAnalysis() {
  const { user } = useUserStore();
  const [loading, setLoading] = useState(false);
  const [extractedMedicines, setExtractedMedicines] = useState<string[]>([]);
  const [matchedProducts, setMatchedProducts] = useState<{ [key: string]: Product[] }>({});
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = (reader.result as string).split(',')[1];
      setSelectedImage(reader.result as string);
      setLoading(true);
      
      try {
        const medicines = await extractPrescriptionData(base64String, file.type);
        setExtractedMedicines(medicines);
        
        // Match extracted medicines with inventory
        if (user?.tenantId) {
          const matches: { [key: string]: Product[] } = {};
          for (const med of medicines) {
            const res = await searchProducts(user.tenantId, med);
            matches[med] = res.products;
          }
          setMatchedProducts(matches);
        }
        
        toast.success('تم تحليل الروشتة بنجاح');
      } catch (error) {
        console.error(error);
        toast.error('فشل تحليل الروشتة');
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/" className="p-2 hover:bg-gray-200 rounded-full transition-colors bg-white border border-gray-200">
            <ArrowRight size={20} className="text-gray-600" />
          </Link>
          <div>
            <h1 className="text-3xl font-headline font-bold text-on-surface">تحليل الروشتات (AI)</h1>
            <p className="text-gray-500 text-sm mt-1">استخراج الأدوية من الروشتات المكتوبة بخط اليد</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Upload Section */}
          <div className="space-y-6">
            <div 
              className="bg-white border-2 border-dashed border-gray-200 rounded-3xl p-12 flex flex-col items-center justify-center text-center cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-all group"
              onClick={() => fileInputRef.current?.click()}
            >
              {selectedImage ? (
                <div className="relative w-full aspect-[3/4] rounded-2xl overflow-hidden mb-4">
                  <Image src={selectedImage} alt="Prescription" fill className="object-cover" referrerPolicy="no-referrer" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <Camera size={48} className="text-white" />
                  </div>
                </div>
              ) : (
                <>
                  <div className="w-20 h-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <Camera size={40} />
                  </div>
                  <h3 className="text-xl font-bold mb-2">التقط صورة أو ارفع ملفاً</h3>
                  <p className="text-gray-400 text-sm">يدعم صور الروشتات المكتوبة بخط اليد</p>
                </>
              )}
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*"
                onChange={handleImageUpload}
              />
            </div>

            <div className="bg-primary/5 border border-primary/10 p-6 rounded-2xl">
              <h4 className="font-bold text-primary mb-2 flex items-center gap-2">
                <Sparkles size={18} />
                كيف يعمل؟
              </h4>
              <p className="text-sm text-gray-600 leading-relaxed">
                نستخدم تقنيات الذكاء الاصطناعي المتقدمة (Gemini 3.1) لتحليل خط اليد الطبي واستخراج أسماء الأدوية بدقة، ثم نقوم بمطابقتها مع مخزون الصيدلية الخاص بك.
              </p>
            </div>
          </div>

          {/* Results Section */}
          <div className="space-y-6">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <FileText size={24} className="text-secondary" />
              الأدوية المستخرجة
            </h2>

            {loading ? (
              <div className="bg-white rounded-3xl p-12 flex flex-col items-center justify-center shadow-sm border border-gray-100">
                <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
                <p className="text-gray-500 font-bold animate-pulse">جاري تحليل الروشتة...</p>
              </div>
            ) : extractedMedicines.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 flex flex-col items-center justify-center shadow-sm border border-gray-100 text-gray-300">
                <FileText size={64} className="mb-4 opacity-10" />
                <p>ارفع صورة الروشتة لعرض النتائج هنا</p>
              </div>
            ) : (
              <div className="space-y-4">
                {extractedMedicines.map((med, idx) => (
                  <div key={idx} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="font-bold text-lg text-on-surface">{med}</h3>
                      <button className="text-gray-400 hover:text-error transition-colors">
                        <Trash2 size={18} />
                      </button>
                    </div>
                    
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">المطابقات في المخزون:</p>
                      {matchedProducts[med]?.length > 0 ? (
                        matchedProducts[med].map(product => (
                          <div key={product.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100">
                            <div>
                              <p className="font-bold text-sm">{product.tradeName}</p>
                              <p className="text-xs text-gray-500">{product.officialPrice} ج.م</p>
                            </div>
                            <Link 
                              href="/pos" 
                              className="bg-primary text-white p-2 rounded-lg hover:bg-primary/90 transition-colors"
                            >
                              <ShoppingCart size={16} />
                            </Link>
                          </div>
                        ))
                      ) : (
                        <div className="p-3 bg-orange-50 border border-orange-100 rounded-xl flex items-center justify-between">
                          <p className="text-xs text-orange-700">غير متوفر حالياً</p>
                          <Link href="/pos" className="text-xs text-primary font-bold hover:underline">بحث عن بدائل</Link>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                <button 
                  onClick={() => {
                    setExtractedMedicines([]);
                    setSelectedImage(null);
                  }}
                  className="w-full py-4 rounded-2xl border-2 border-gray-100 text-gray-500 font-bold hover:bg-gray-50 transition-colors"
                >
                  مسح النتائج والبدء من جديد
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
