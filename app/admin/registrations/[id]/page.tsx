'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getRegistrationRequest } from '@/services/registrationService';
import { RegistrationRequest } from '@/types';
import { 
  Building2, 
  User, 
  Mail, 
  Phone, 
  MapPin, 
  FileText, 
  Download, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ChevronRight,
  Loader2,
  AlertTriangle,
  ExternalLink
} from 'lucide-react';
import Link from 'next/link';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';
import { motion } from 'motion/react';
import toast from 'react-hot-toast';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { app } from '@/lib/firebase';

const functions = getFunctions(app);

export default function RegistrationDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [request, setRequest] = useState<RegistrationRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectDialog, setShowRejectDialog] = useState(false);

  useEffect(() => {
    if (id) fetchRequest();
  }, [id]);

  const fetchRequest = async () => {
    setLoading(true);
    try {
      const data = await getRegistrationRequest(id as string);
      setRequest(data);
    } catch (error) {
      console.error(error);
      toast.error('حدث خطأ أثناء جلب بيانات الطلب');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!confirm('هل أنت متأكد من الموافقة على هذا الطلب؟ سيتم إنشاء المستأجر وحساب المدير تلقائياً.')) return;
    
    setActionLoading(true);
    try {
      const approveRegistration = httpsCallable(functions, 'approveRegistration');
      await approveRegistration({ registrationId: id });
      toast.success('تمت الموافقة على الطلب بنجاح');
      fetchRequest();
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || 'حدث خطأ أثناء الموافقة على الطلب');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      toast.error('يرجى إدخال سبب الرفض');
      return;
    }

    setActionLoading(true);
    try {
      const rejectRegistration = httpsCallable(functions, 'rejectRegistration');
      await rejectRegistration({ registrationId: id, reason: rejectionReason });
      toast.success('تم رفض الطلب');
      setShowRejectDialog(false);
      fetchRequest();
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || 'حدث خطأ أثناء رفض الطلب');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="animate-spin text-primary" size={40} />
      </div>
    );
  }

  if (!request) {
    return (
      <div className="p-8 text-center" dir="rtl">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">الطلب غير موجود</h1>
        <Link href="/admin/registrations" className="text-primary font-bold">العودة للقائمة</Link>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto" dir="rtl">
      <div className="flex items-center gap-4 mb-8">
        <Link href="/admin/registrations" className="p-2 bg-white rounded-xl border border-gray-100 text-gray-400 hover:text-primary transition-colors">
          <ChevronRight size={24} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-headline">تفاصيل طلب التسجيل</h1>
          <p className="text-gray-500">مراجعة بيانات ومستندات الصيدلية</p>
        </div>
        
        <div className="mr-auto flex items-center gap-3">
          {request.status === 'pending' && (
            <>
              <button 
                onClick={() => setShowRejectDialog(true)}
                disabled={actionLoading}
                className="px-6 py-2.5 rounded-xl border border-red-200 text-red-600 font-bold hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                رفض الطلب
              </button>
              <button 
                onClick={handleApprove}
                disabled={actionLoading}
                className="px-6 py-2.5 rounded-xl bg-green-600 text-white font-bold hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {actionLoading ? <Loader2 className="animate-spin" size={20} /> : <CheckCircle2 size={20} />}
                الموافقة والإنشاء
              </button>
            </>
          )}
          {request.status === 'approved' && (
            <div className="flex items-center gap-2 px-4 py-2 bg-green-100 text-green-700 rounded-xl font-bold">
              <CheckCircle2 size={20} />
              تمت الموافقة
            </div>
          )}
          {request.status === 'rejected' && (
            <div className="flex items-center gap-2 px-4 py-2 bg-red-100 text-red-700 rounded-xl font-bold">
              <XCircle size={20} />
              مرفوض
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Info */}
        <div className="lg:col-span-2 space-y-8">
          {/* Pharmacy Info */}
          <section className="bg-white rounded-3xl p-8 shadow-sm border border-gray-50">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
                <Building2 size={24} />
              </div>
              <h2 className="text-xl font-bold text-gray-900">بيانات الصيدلية</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <InfoItem label="اسم الصيدلية" value={request.pharmacyName} />
              <InfoItem label="النوع" value={request.pharmacyType === 'single' ? 'فردية' : 'سلسلة'} />
              <InfoItem label="الرقم الضريبي" value={request.taxNumber} />
              <InfoItem label="رقم السجل التجاري" value={request.commercialRecord} />
              <InfoItem label="رقم الترخيص" value={request.licenseNumber} />
              <InfoItem label="المدينة" value={request.city} />
              <InfoItem label="العنوان" value={request.address} className="md:col-span-2" />
            </div>
          </section>

          {/* Pharmacist Info */}
          <section className="bg-white rounded-3xl p-8 shadow-sm border border-gray-50">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
                <User size={24} />
              </div>
              <h2 className="text-xl font-bold text-gray-900">بيانات الصيدلي المسؤول</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <InfoItem label="الاسم" value={request.pharmacistName} icon={<User size={16} />} />
              <InfoItem label="رقم عضوية النقابة" value={request.pharmacistLicense} />
              <InfoItem label="البريد الإلكتروني" value={request.email} icon={<Mail size={16} />} />
              <InfoItem label="رقم الهاتف" value={request.phone} icon={<Phone size={16} />} />
            </div>
          </section>
        </div>

        {/* Sidebar / Documents */}
        <div className="space-y-8">
          <section className="bg-white rounded-3xl p-8 shadow-sm border border-gray-50">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600">
                <FileText size={24} />
              </div>
              <h2 className="text-xl font-bold text-gray-900">المستندات المرفقة</h2>
            </div>
            
            <div className="space-y-4">
              <DocumentLink label="السجل التجاري" url={request.documents.commercialRecordUrl} />
              <DocumentLink label="البطاقة الضريبية" url={request.documents.taxCardUrl} />
              <DocumentLink label="ترخيص النقابة" url={request.documents.pharmacistLicenseUrl} />
              {request.documents.leaseContractUrl && (
                <DocumentLink label="عقد الإيجار" url={request.documents.leaseContractUrl} />
              )}
            </div>
          </section>

          <section className="bg-gray-50 rounded-3xl p-8 border border-gray-100">
            <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Clock size={18} />
              سجل الطلب
            </h3>
            <div className="space-y-4">
              <div className="flex gap-3">
                <div className="w-2 h-2 rounded-full bg-primary mt-1.5" />
                <div>
                  <p className="text-sm font-bold text-gray-900">تم تقديم الطلب</p>
                  <p className="text-xs text-gray-500">
                    {request.submittedAt?.toDate ? format(request.submittedAt.toDate(), 'yyyy/MM/dd HH:mm', { locale: ar }) : 'غير متوفر'}
                  </p>
                </div>
              </div>
              {request.status === 'rejected' && (
                <div className="flex gap-3">
                  <div className="w-2 h-2 rounded-full bg-red-500 mt-1.5" />
                  <div>
                    <p className="text-sm font-bold text-red-600">تم رفض الطلب</p>
                    <p className="text-xs text-gray-500">السبب: {request.rejectionReason}</p>
                  </div>
                </div>
              )}
              {request.status === 'approved' && (
                <div className="flex gap-3">
                  <div className="w-2 h-2 rounded-full bg-green-500 mt-1.5" />
                  <div>
                    <p className="text-sm font-bold text-green-600">تمت الموافقة</p>
                    <p className="text-xs text-gray-500">بواسطة: {request.reviewedBy || 'النظام'}</p>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Reject Dialog */}
      {showRejectDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl"
          >
            <div className="flex items-center gap-3 mb-6 text-red-600">
              <AlertTriangle size={24} />
              <h2 className="text-xl font-bold">رفض طلب التسجيل</h2>
            </div>
            <p className="text-gray-600 mb-4">يرجى توضيح سبب الرفض (سيتم إرساله في بريد إلكتروني للمستخدم):</p>
            <textarea 
              className="w-full p-4 rounded-xl border border-gray-200 focus:ring-2 focus:ring-red-500 focus:outline-none mb-6 h-32"
              placeholder="مثال: المستندات المرفوعة غير واضحة..."
              value={rejectionReason}
              onChange={e => setRejectionReason(e.target.value)}
            />
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setShowRejectDialog(false)}
                className="px-6 py-2 text-gray-500 font-bold"
              >
                إلغاء
              </button>
              <button 
                onClick={handleReject}
                disabled={actionLoading}
                className="px-8 py-2 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors disabled:opacity-50"
              >
                {actionLoading ? <Loader2 className="animate-spin" size={20} /> : 'تأكيد الرفض'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function InfoItem({ label, value, icon, className = '' }: any) {
  return (
    <div className={`space-y-1 ${className}`}>
      <p className="text-xs text-gray-500 font-bold">{label}</p>
      <div className="flex items-center gap-2 text-gray-900">
        {icon && <span className="text-gray-400">{icon}</span>}
        <p className="font-medium">{value || 'غير متوفر'}</p>
      </div>
    </div>
  );
}

function DocumentLink({ label, url }: any) {
  if (!url) return null;
  
  return (
    <a 
      href={url} 
      target="_blank" 
      rel="noopener noreferrer"
      className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-100 hover:border-primary/30 hover:bg-primary/5 transition-all group"
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-gray-400 group-hover:text-primary shadow-sm">
          <FileText size={20} />
        </div>
        <span className="text-sm font-bold text-gray-700">{label}</span>
      </div>
      <ExternalLink size={18} className="text-gray-300 group-hover:text-primary" />
    </a>
  );
}
