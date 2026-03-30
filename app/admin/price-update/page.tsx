'use client';

import { useState } from 'react';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle } from 'lucide-react';
import * as XLSX from 'xlsx';
import { db } from '@/lib/firebase';
import { collection, getDocs, query, where, writeBatch, doc } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { useUserStore } from '@/store/userStore';

export default function PriceUpdatePage() {
  const { user } = useUserStore();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{ updated: number; errors: string[] } | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const processExcel = async () => {
    if (!file || !user?.tenantId) return;

    setLoading(true);
    setResults(null);
    const errors: string[] = [];
    let updatedCount = 0;

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      
      // Assuming Excel has columns: Barcode, NewPrice
      const jsonData = XLSX.utils.sheet_to_json<{ Barcode: string | number; NewPrice: number }>(worksheet);

      if (jsonData.length === 0) {
        throw new Error('الملف فارغ أو لا يحتوي على بيانات صالحة.');
      }

      // Fetch all products first to avoid N+1 queries
      const productsRef = collection(db, 'tenants', user.tenantId, 'products');
      const productsSnapshot = await getDocs(productsRef);
      const productMap = new Map<string, any[]>();
      
      productsSnapshot.forEach(doc => {
        const product = doc.data();
        if (product.barcode) {
          if (!productMap.has(product.barcode)) {
            productMap.set(product.barcode, []);
          }
          productMap.get(product.barcode)!.push(doc.ref);
        }
      });

      // Process in batches of 500 (Firestore limit)
      let batch = writeBatch(db);
      let operationsInBatch = 0;

      for (const row of jsonData) {
        const barcode = String(row.Barcode).trim();
        const newPrice = Number(row.NewPrice);

        if (!barcode || isNaN(newPrice)) {
          errors.push(`بيانات غير صالحة للصف: ${JSON.stringify(row)}`);
          continue;
        }

        const productRefs = productMap.get(barcode);

        if (!productRefs || productRefs.length === 0) {
          errors.push(`لم يتم العثور على منتج بالباركود: ${barcode}`);
        } else {
          for (const ref of productRefs) {
            batch.update(ref, { officialPrice: newPrice });
            operationsInBatch++;
            updatedCount++;

            if (operationsInBatch === 500) {
              await batch.commit();
              batch = writeBatch(db);
              operationsInBatch = 0;
            }
          }
        }
      }

      if (operationsInBatch > 0) {
        await batch.commit();
      }

      setResults({ updated: updatedCount, errors });
      toast.success(`تم تحديث أسعار ${updatedCount} منتج بنجاح`);
      if (errors.length > 0) {
        toast.error(`حدثت بعض الأخطاء أثناء التحديث`);
      }
    } catch (error: any) {
      console.error('Error processing Excel:', error);
      toast.error(error.message || 'حدث خطأ أثناء معالجة الملف');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">تحديث الأسعار الجبرية (EDA)</h1>
        <p className="text-gray-500">قم برفع ملف Excel يحتوي على عمودي &quot;Barcode&quot; و &quot;NewPrice&quot; لتحديث أسعار المنتجات دفعة واحدة.</p>
      </div>

      <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 mb-8">
        <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-xl p-12 bg-gray-50 hover:bg-gray-100 transition-colors cursor-pointer relative">
          <input
            type="file"
            accept=".xlsx, .xls"
            onChange={handleFileChange}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
          <FileSpreadsheet className="w-16 h-16 text-primary mb-4" />
          <h3 className="text-lg font-bold text-gray-900 mb-2">
            {file ? file.name : 'اختر ملف Excel أو اسحبه هنا'}
          </h3>
          <p className="text-sm text-gray-500">
            الصيغ المدعومة: .xlsx, .xls
          </p>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            onClick={processExcel}
            disabled={!file || loading}
            className="bg-primary text-white px-6 py-3 rounded-xl font-bold hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              <Upload size={20} />
            )}
            بدء التحديث
          </button>
        </div>
      </div>

      {results && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <h3 className="text-lg font-bold text-gray-900 mb-4">نتيجة التحديث</h3>
          
          <div className="flex items-center gap-3 text-success mb-4 bg-success/10 p-4 rounded-xl">
            <CheckCircle size={24} />
            <span className="font-bold">تم تحديث {results.updated} منتج بنجاح.</span>
          </div>

          {results.errors.length > 0 && (
            <div className="mt-6">
              <div className="flex items-center gap-2 text-error mb-3">
                <AlertCircle size={20} />
                <h4 className="font-bold">أخطاء ({results.errors.length})</h4>
              </div>
              <div className="bg-error/5 border border-error/20 rounded-xl p-4 max-h-60 overflow-y-auto">
                <ul className="list-disc list-inside space-y-1 text-sm text-error/80">
                  {results.errors.map((err, index) => (
                    <li key={index}>{err}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
