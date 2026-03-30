'use client';
import { useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, addDoc, getDocs } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { useUserStore } from '@/store/userStore';

export default function SecurityTest() {
  const { user } = useUserStore();
  const [results, setResults] = useState<string[]>([]);

  const testUnauthorizedWriteRoot = async () => {
    try {
      await addDoc(collection(db, 'products'), { tradeName: 'Malicious Product', barcode: '123' });
      setResults(prev => [...prev, 'FAIL: Root products write succeeded']);
    } catch (e) {
      setResults(prev => [...prev, 'PASS: Root products write blocked']);
    }
  };

  const testUnauthorizedReadOtherTenant = async () => {
    try {
      // Trying to read from a non-existent or different tenant
      await getDocs(collection(db, 'tenants', 'other_tenant', 'products'));
      setResults(prev => [...prev, 'FAIL: Other tenant products read succeeded']);
    } catch (e) {
      setResults(prev => [...prev, 'PASS: Other tenant products read blocked']);
    }
  };

  const testAuthorizedReadOwnTenant = async () => {
    if (!user?.tenantId) return;
    try {
      await getDocs(collection(db, 'tenants', user.tenantId, 'products'));
      setResults(prev => [...prev, 'PASS: Own tenant products read succeeded']);
    } catch (e) {
      setResults(prev => [...prev, `FAIL: Own tenant products read blocked: ${e instanceof Error ? e.message : String(e)}`]);
    }
  };

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">اختبار الأمان</h1>
      <div className="flex flex-wrap gap-4 mb-6">
        <button onClick={testUnauthorizedWriteRoot} className="bg-red-500 text-white px-4 py-2 rounded">اختبار كتابة في الجذر (يجب أن يفشل)</button>
        <button onClick={testUnauthorizedReadOtherTenant} className="bg-red-500 text-white px-4 py-2 rounded">اختبار قراءة مستأجر آخر (يجب أن يفشل)</button>
        <button onClick={testAuthorizedReadOwnTenant} className="bg-green-500 text-white px-4 py-2 rounded">اختبار قراءة المستأجر الحالي (يجب أن ينجح)</button>
      </div>
      <div className="bg-gray-100 p-4 rounded">
        {results.map((r, i) => <p key={i}>{r}</p>)}
      </div>
    </div>
  );
}
