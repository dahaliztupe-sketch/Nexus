'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Stepper } from '@/components/ui/stepper';
import { FileUpload } from '@/components/ui/file-upload';
import { submitRegistration } from '@/services/registrationService';

// تعريف مخطط التحقق
const step1Schema = z.object({
  pharmacyName: z.string().min(3, 'اسم الصيدلية مطلوب'),
  pharmacyType: z.enum(['single', 'chain']),
  taxNumber: z.string().min(10, 'الرقم الضريبي مطلوب'),
  commercialRecord: z.string().min(5, 'رقم السجل التجاري مطلوب'),
  licenseNumber: z.string().min(5, 'رقم الترخيص مطلوب'),
});

const step2Schema = z.object({
  pharmacistName: z.string().min(3, 'اسم الصيدلي المسؤول مطلوب'),
  pharmacistLicense: z.string().min(5, 'رقم عضوية النقابة مطلوب'),
  email: z.string().email('بريد إلكتروني غير صالح'),
  phone: z.string().min(10, 'رقم الهاتف مطلوب'),
  address: z.string().min(5, 'العنوان مطلوب'),
  city: z.string().min(2, 'المدينة مطلوبة'),
});

const step3Schema = z.object({
  commercialRecordFile: z.any().refine((file) => file, 'السجل التجاري مطلوب'),
  taxCardFile: z.any().refine((file) => file, 'البطاقة الضريبية مطلوبة'),
  pharmacistLicenseFile: z.any().refine((file) => file, 'ترخيص النقابة مطلوب'),
  leaseContractFile: z.any().optional(),
});

type Step1Data = z.infer<typeof step1Schema>;
type Step2Data = z.infer<typeof step2Schema>;
type Step3Data = z.infer<typeof step3Schema>;

export default function RegisterPage() {
  const [step, setStep] = useState(1);
  const [step1Data, setStep1Data] = useState<Step1Data | null>(null);
  const [step2Data, setStep2Data] = useState<Step2Data | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // نماذج كل خطوة
  const form1 = useForm<Step1Data>({ resolver: zodResolver(step1Schema) });
  const form2 = useForm<Step2Data>({ resolver: zodResolver(step2Schema) });
  const form3 = useForm<Step3Data>({ resolver: zodResolver(step3Schema) });

  const onStep1Submit = (data: Step1Data) => {
    setStep1Data(data);
    setStep(2);
  };

  const onStep2Submit = (data: Step2Data) => {
    setStep2Data(data);
    setStep(3);
  };

  const onStep3Submit = async (data: Step3Data) => {
    setIsSubmitting(true);
    try {
      const { commercialRecordFile, taxCardFile, pharmacistLicenseFile, leaseContractFile } = data;
      
      const formData = {
        ...step1Data!,
        ...step2Data!,
      };

      const files = {
        commercialRecord: commercialRecordFile,
        taxCard: taxCardFile,
        pharmacistLicense: pharmacistLicenseFile,
        ...(leaseContractFile ? { leaseContract: leaseContractFile } : {})
      };

      await submitRegistration(formData, files);
      toast.success('تم إرسال طلب التسجيل بنجاح! سيتم مراجعته خلال 48 ساعة.');
      // إعادة تعيين النموذج أو التوجيه
      setStep(1);
      form1.reset();
      form2.reset();
      form3.reset();
      setStep1Data(null);
      setStep2Data(null);
    } catch (error) {
      toast.error('حدث خطأ أثناء الإرسال. حاول مرة أخرى.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container max-w-2xl py-10 mx-auto" dir="rtl">
      <Stepper currentStep={step} steps={['بيانات الصيدلية', 'بيانات المسؤول', 'المستندات']} />
      
      <Card className="mt-8">
        <CardHeader>
          <CardTitle>
            {step === 1 && 'بيانات الصيدلية'}
            {step === 2 && 'بيانات الصيدلي المسؤول'}
            {step === 3 && 'رفع المستندات'}
          </CardTitle>
          <CardDescription>
            {step === 1 && 'أدخل معلومات الصيدلية حسب السجل التجاري.'}
            {step === 2 && 'أدخل بيانات الصيدلي المسؤول عن إدارة النظام.'}
            {step === 3 && 'قم برفع المستندات المطلوبة.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === 1 && (
            <form onSubmit={form1.handleSubmit(onStep1Submit)} className="space-y-4">
              <div>
                <Label htmlFor="pharmacyName">اسم الصيدلية</Label>
                <Input id="pharmacyName" {...form1.register('pharmacyName')} />
                {form1.formState.errors.pharmacyName && <p className="text-red-500 text-sm">{form1.formState.errors.pharmacyName.message}</p>}
              </div>
              <div>
                <Label>نوع الصيدلية</Label>
                <Select onValueChange={(value) => form1.setValue('pharmacyType', value as 'single' | 'chain')}>
                  <SelectTrigger>
                    <SelectValue placeholder="اختر النوع" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="single">فردية</SelectItem>
                    <SelectItem value="chain">سلسلة</SelectItem>
                  </SelectContent>
                </Select>
                {form1.formState.errors.pharmacyType && <p className="text-red-500 text-sm">{form1.formState.errors.pharmacyType.message}</p>}
              </div>
              <div>
                <Label htmlFor="taxNumber">الرقم الضريبي</Label>
                <Input id="taxNumber" {...form1.register('taxNumber')} />
                {form1.formState.errors.taxNumber && <p className="text-red-500 text-sm">{form1.formState.errors.taxNumber.message}</p>}
              </div>
              <div>
                <Label htmlFor="commercialRecord">رقم السجل التجاري</Label>
                <Input id="commercialRecord" {...form1.register('commercialRecord')} />
                {form1.formState.errors.commercialRecord && <p className="text-red-500 text-sm">{form1.formState.errors.commercialRecord.message}</p>}
              </div>
              <div>
                <Label htmlFor="licenseNumber">رقم ترخيص مزاولة المهنة</Label>
                <Input id="licenseNumber" {...form1.register('licenseNumber')} />
                {form1.formState.errors.licenseNumber && <p className="text-red-500 text-sm">{form1.formState.errors.licenseNumber.message}</p>}
              </div>
              <Button type="submit" className="w-full">التالي</Button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={form2.handleSubmit(onStep2Submit)} className="space-y-4">
              <div>
                <Label htmlFor="pharmacistName">اسم الصيدلي المسؤول</Label>
                <Input id="pharmacistName" {...form2.register('pharmacistName')} />
                {form2.formState.errors.pharmacistName && <p className="text-red-500 text-sm">{form2.formState.errors.pharmacistName.message}</p>}
              </div>
              <div>
                <Label htmlFor="pharmacistLicense">رقم عضوية نقابة الصيادلة</Label>
                <Input id="pharmacistLicense" {...form2.register('pharmacistLicense')} />
                {form2.formState.errors.pharmacistLicense && <p className="text-red-500 text-sm">{form2.formState.errors.pharmacistLicense.message}</p>}
              </div>
              <div>
                <Label htmlFor="email">البريد الإلكتروني (للمدير)</Label>
                <Input id="email" type="email" {...form2.register('email')} />
                {form2.formState.errors.email && <p className="text-red-500 text-sm">{form2.formState.errors.email.message}</p>}
              </div>
              <div>
                <Label htmlFor="phone">رقم الهاتف</Label>
                <Input id="phone" {...form2.register('phone')} />
                {form2.formState.errors.phone && <p className="text-red-500 text-sm">{form2.formState.errors.phone.message}</p>}
              </div>
              <div>
                <Label htmlFor="address">العنوان</Label>
                <Textarea id="address" {...form2.register('address')} />
                {form2.formState.errors.address && <p className="text-red-500 text-sm">{form2.formState.errors.address.message}</p>}
              </div>
              <div>
                <Label htmlFor="city">المدينة</Label>
                <Input id="city" {...form2.register('city')} />
                {form2.formState.errors.city && <p className="text-red-500 text-sm">{form2.formState.errors.city.message}</p>}
              </div>
              <div className="flex justify-between gap-4">
                <Button type="button" variant="outline" onClick={() => setStep(1)} className="w-full">السابق</Button>
                <Button type="submit" className="w-full">التالي</Button>
              </div>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={form3.handleSubmit(onStep3Submit)} className="space-y-6">
              <div>
                <Label>السجل التجاري</Label>
                <FileUpload
                  accept={{ 'image/*': [], 'application/pdf': [] }}
                  onFileAccepted={(file) => form3.setValue('commercialRecordFile', file)}
                />
                {form3.formState.errors.commercialRecordFile && <p className="text-red-500 text-sm">{form3.formState.errors.commercialRecordFile.message as string}</p>}
              </div>
              <div>
                <Label>البطاقة الضريبية</Label>
                <FileUpload
                  accept={{ 'image/*': [], 'application/pdf': [] }}
                  onFileAccepted={(file) => form3.setValue('taxCardFile', file)}
                />
                {form3.formState.errors.taxCardFile && <p className="text-red-500 text-sm">{form3.formState.errors.taxCardFile.message as string}</p>}
              </div>
              <div>
                <Label>ترخيص نقابة الصيادلة</Label>
                <FileUpload
                  accept={{ 'image/*': [], 'application/pdf': [] }}
                  onFileAccepted={(file) => form3.setValue('pharmacistLicenseFile', file)}
                />
                {form3.formState.errors.pharmacistLicenseFile && <p className="text-red-500 text-sm">{form3.formState.errors.pharmacistLicenseFile.message as string}</p>}
              </div>
              <div>
                <Label>عقد الإيجار (اختياري)</Label>
                <FileUpload
                  accept={{ 'image/*': [], 'application/pdf': [] }}
                  onFileAccepted={(file) => form3.setValue('leaseContractFile', file)}
                />
              </div>
              <div className="flex justify-between gap-4">
                <Button type="button" variant="outline" onClick={() => setStep(2)} className="w-full">السابق</Button>
                <Button type="submit" disabled={isSubmitting} className="w-full">
                  {isSubmitting ? 'جاري الإرسال...' : 'إرسال الطلب'}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
