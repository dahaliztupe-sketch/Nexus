'use client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function ETASignatureSetupPage() {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">إعداد التوقيع الرقمي (ETA)</h1>
      <Card>
        <CardHeader>
          <CardTitle>خطوات تثبيت برنامج التوقيع الرقمي</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="list-decimal list-inside space-y-2">
            <li>قم بتحميل برنامج التوقيع الرقمي من الرابط المرفق.</li>
            <li>قم بتثبيت البرنامج على جهاز الكمبيوتر الخاص بك.</li>
            <li>تأكد من توصيل الـ USB Token الخاص بك.</li>
            <li>قم بتشغيل البرنامج وتأكد من أنه يعمل في الخلفية.</li>
            <li>اضغط على زر &quot;اختبار الاتصال&quot; أدناه.</li>
          </ol>
          <div className="mt-6">
            <Button onClick={() => console.log('جاري اختبار الاتصال...')}>اختبار الاتصال</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
