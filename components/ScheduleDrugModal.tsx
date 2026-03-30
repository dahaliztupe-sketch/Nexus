'use client';
import { useState } from 'react';

export default function ScheduleDrugModal({ 
  productName, 
  onSave, 
  onClose 
}: { 
  productName: string; 
  onSave: (data: any) => void; 
  onClose: () => void 
}) {
  const [data, setData] = useState({
    patientName: '',
    patientNationalId: '',
    doctorName: ''
  });

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-xl">
        <h3 className="text-xl font-bold mb-4 text-error">بيانات دواء جدول: {productName}</h3>
        <div className="space-y-4">
          <input 
            type="text" 
            placeholder="اسم المريض" 
            className="w-full border border-gray-200 rounded-lg p-3"
            value={data.patientName}
            onChange={(e) => setData({...data, patientName: e.target.value})}
          />
          <input 
            type="text" 
            placeholder="الرقم القومي للمريض" 
            className="w-full border border-gray-200 rounded-lg p-3"
            value={data.patientNationalId}
            onChange={(e) => setData({...data, patientNationalId: e.target.value})}
          />
          <input 
            type="text" 
            placeholder="اسم الطبيب" 
            className="w-full border border-gray-200 rounded-lg p-3"
            value={data.doctorName}
            onChange={(e) => setData({...data, doctorName: e.target.value})}
          />
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 text-gray-600">إلغاء</button>
          <button 
            onClick={() => onSave(data)} 
            className="bg-error text-white px-6 py-2 rounded-lg font-bold"
          >
            حفظ البيانات
          </button>
        </div>
      </div>
    </div>
  );
}
