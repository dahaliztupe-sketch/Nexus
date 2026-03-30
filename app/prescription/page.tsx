'use client';

import { useState, useRef } from 'react';
import { Upload, FileText, CheckCircle, ShoppingCart, AlertCircle, X, Maximize2 } from 'lucide-react';
import { useUiStore } from '@/store/uiStore';
import { useCartStore } from '@/store/cartStore';
import { extractPrescriptionData } from '@/services/aiService';
import { preprocessImage } from '@/services/imageProcessing';
import { searchProducts } from '@/services/productService';
import { Product } from '@/types';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useUserStore } from '@/store/userStore';

interface ExtractedMedication {
  name: string;
  matchedProduct?: Product;
}

export default function Prescription() {
  const { user } = useUserStore();
  const { addToast } = useUiStore();
  const { addItem } = useCartStore();
  const router = useRouter();
  
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [medications, setMedications] = useState<ExtractedMedication[]>([]);
  const [analyzed, setAnalyzed] = useState(false);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (!selectedFile.type.startsWith('image/')) {
        addToast('يرجى رفع صورة صالحة', 'error');
        return;
      }
      setFile(selectedFile);
      setPreviewUrl(URL.createObjectURL(selectedFile));
      setAnalyzed(false);
      setMedications([]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile && droppedFile.type.startsWith('image/')) {
      setFile(droppedFile);
      setPreviewUrl(URL.createObjectURL(droppedFile));
      setAnalyzed(false);
      setMedications([]);
    } else {
      addToast('يرجى رفع صورة صالحة', 'error');
    }
  };

  const clearFile = () => {
    setFile(null);
    setPreviewUrl(null);
    setAnalyzed(false);
    setMedications([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const analyzePrescription = async () => {
    if (!file || !user?.tenantId) return;
    
    setLoading(true);
    try {
      // Preprocess image
      const processedImage = await preprocessImage(previewUrl!);
      const base64String = processedImage.split(',')[1];
      
      const result = await extractPrescriptionData(base64String);
      
      if (result && result.drugs && result.drugs.length > 0) {
        // Try to match extracted names with database products
        const matchedMeds: ExtractedMedication[] = await Promise.all(
          result.drugs.map(async (drug: any) => {
            const searchResults = await searchProducts(user.tenantId!, drug.name);
            return {
              name: drug.name,
              matchedProduct: searchResults.products.length > 0 ? searchResults.products[0] : undefined
            };
          })
        );
        setMedications(matchedMeds);
        setAnalyzed(true);
        addToast(`تم تحليل الوصفة بنجاح (الثقة: ${(result.confidence * 100).toFixed(0)}%)`, 'success');
      } else {
        addToast('لم يتم العثور على أدوية في الوصفة', 'warning');
      }
    } catch (error) {
      console.error('Error analyzing prescription:', error);
      addToast('فشل تحليل الوصفة', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = () => {
    const availableMeds = medications.filter(m => m.matchedProduct);
    if (availableMeds.length === 0) {
      addToast('لا توجد أدوية متوفرة لإضافتها للسلة', 'warning');
      return;
    }

    availableMeds.forEach(med => {
      if (med.matchedProduct) {
        addItem({
          productId: med.matchedProduct.id,
          batchId: 'mock-batch-1',
          price: med.matchedProduct.officialPrice || 0,
          quantity: 1
        });
      }
    });
    
    addToast(`تم إضافة ${availableMeds.length} منتج للسلة`, 'success');
    router.push('/pos');
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-headline font-bold text-on-surface mb-2">رفع الوصفة الطبية</h1>
          <p className="text-gray-500">تحليل الوصفة باستخدام الذكاء الاصطناعي</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Upload Section */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <Upload size={20} className="text-primary" />
              صورة الوصفة
            </h2>
            
            {!previewUrl ? (
              <div 
                className="flex-1 border-2 border-dashed border-gray-300 rounded-2xl flex flex-col items-center justify-center p-8 text-center cursor-pointer hover:bg-gray-50 hover:border-primary transition-all min-h-[300px]"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
              >
                <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-4">
                  <FileText size={32} />
                </div>
                <h3 className="font-bold text-lg mb-2">اسحب وأفلت الصورة هنا</h3>
                <p className="text-gray-500 text-sm mb-6">أو اضغط لاختيار ملف من جهازك</p>
                <button className="bg-white border border-gray-200 text-gray-700 px-6 py-2 rounded-xl font-bold hover:bg-gray-50 transition-all shadow-sm">
                  تصفح الملفات
                </button>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  accept="image/*"
                  onChange={handleFileChange}
                />
              </div>
            ) : (
              <div className="flex-1 flex flex-col">
                <div className="relative flex-1 bg-gray-100 rounded-2xl overflow-hidden min-h-[300px] mb-4 border border-gray-200">
                  <Image 
                    src={previewUrl} 
                    alt="Prescription Preview" 
                    fill 
                    className="object-contain"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute top-4 right-4 flex gap-2">
                    <button 
                      onClick={() => setIsPreviewModalOpen(true)}
                      className="w-10 h-10 bg-white/80 backdrop-blur-sm rounded-full flex items-center justify-center text-gray-700 hover:text-primary hover:bg-white transition-all shadow-sm"
                    >
                      <Maximize2 size={20} />
                    </button>
                    <button 
                      onClick={clearFile}
                      className="w-10 h-10 bg-white/80 backdrop-blur-sm rounded-full flex items-center justify-center text-gray-700 hover:text-error hover:bg-white transition-all shadow-sm"
                    >
                      <X size={20} />
                    </button>
                  </div>
                </div>
                
                {!analyzed && (
                  <button 
                    onClick={analyzePrescription}
                    disabled={loading}
                    className="w-full bg-primary text-white py-4 rounded-xl hover:bg-primary/90 transition-all font-bold shadow-md shadow-primary/20 disabled:opacity-70 flex justify-center items-center text-lg"
                  >
                    {loading ? (
                      <div className="flex items-center gap-3">
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        <span>جاري التحليل...</span>
                      </div>
                    ) : (
                      'تحليل الوصفة (AI)'
                    )}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Results Section */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <CheckCircle size={20} className="text-secondary" />
              نتائج التحليل
            </h2>
            
            <div className="flex-1 overflow-auto">
              {!analyzed ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400 py-12">
                  <FileText size={48} className="mb-4 opacity-20" />
                  <p>قم برفع وتحليل الوصفة لرؤية النتائج</p>
                </div>
              ) : medications.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400 py-12">
                  <AlertCircle size={48} className="mb-4 opacity-20 text-orange-500" />
                  <p>لم يتم التعرف على أي أدوية</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {medications.map((med, idx) => (
                    <div key={idx} className="p-4 rounded-xl border border-gray-100 flex items-center justify-between bg-gray-50">
                      <div>
                        <p className="font-bold text-gray-800 mb-1">{med.name}</p>
                        {med.matchedProduct ? (
                          <p className="text-xs text-primary font-bold flex items-center gap-1">
                            <CheckCircle size={12} /> متوفر في المخزون ({med.matchedProduct.officialPrice} ج.م)
                          </p>
                        ) : (
                          <p className="text-xs text-error font-bold flex items-center gap-1">
                            <AlertCircle size={12} /> غير متوفر في المخزون
                          </p>
                        )}
                      </div>
                      {med.matchedProduct && (
                        <div className="w-8 h-8 bg-primary/10 text-primary rounded-full flex items-center justify-center">
                          <CheckCircle size={16} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {analyzed && medications.length > 0 && (
              <div className="mt-6 pt-6 border-t border-gray-100">
                <button 
                  onClick={handleAddToCart}
                  className="w-full bg-secondary text-white py-4 rounded-xl hover:bg-secondary/90 transition-all font-bold shadow-md shadow-secondary/20 flex justify-center items-center gap-2 text-lg"
                >
                  <ShoppingCart size={20} />
                  إضافة المتوفر للسلة
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full Screen Preview Modal */}
      {isPreviewModalOpen && previewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 md:p-8">
          <div className="relative w-full h-full max-w-5xl max-h-[90vh] bg-white rounded-2xl overflow-hidden flex flex-col">
            <div className="flex justify-between items-center p-4 border-b border-gray-100">
              <h3 className="font-bold text-lg">معاينة الوصفة</h3>
              <button 
                onClick={() => setIsPreviewModalOpen(false)}
                className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center text-gray-700 hover:text-error hover:bg-gray-200 transition-all"
              >
                <X size={20} />
              </button>
            </div>
            <div className="relative flex-1 bg-gray-50">
              <Image 
                src={previewUrl} 
                alt="Prescription Full Preview" 
                fill 
                className="object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
