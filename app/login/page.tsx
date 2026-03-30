'use client';

import { useState } from 'react';
import { auth, db } from '@/lib/firebase';
import { signInWithEmailAndPassword, sendPasswordResetEmail, signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { User, ShieldAlert, Building2, HelpCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { getBranches } from '@/services/branchService';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tenantId, setTenantId] = useState('');
  const [role, setRole] = useState<'pharmacist' | 'admin'>('pharmacist');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState('');
  const [showBranchSelector, setShowBranchSelector] = useState(false);
  const [chainName, setChainName] = useState('Nexus Pharmacy'); // Placeholder
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      // Set tenantId on auth instance before sign-in
      auth.tenantId = tenantId || null;
      await signInWithEmailAndPassword(auth, email, password);
      
      // Fetch branches
      const branchList = await getBranches(tenantId);
      setBranches(branchList);
      
      if (branchList.length > 1) {
        setShowBranchSelector(true);
        setLoading(false);
      } else if (branchList.length === 1) {
        // Auto select if only one branch
        toast.success('تم تسجيل الدخول بنجاح');
        if (role === 'admin') router.push('/admin');
        else router.push('/');
      } else {
        // No branches found
        toast.error('لا توجد فروع مرتبطة بهذا المعرف');
        setLoading(false);
      }
    } catch (err: any) {
      console.error("Login Error:", err);
      setError('فشل تسجيل الدخول. تأكد من البريد الإلكتروني وكلمة المرور ومعرف الصيدلية.');
      toast.error('فشل تسجيل الدخول');
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setError('');
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      
      // Check if user exists in Firestore
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);
      
      if (!userDoc.exists()) {
        // Create new user with default role 'pharmacist'
        await setDoc(userDocRef, {
          email: user.email,
          name: user.displayName || 'مستخدم جديد',
          role: 'pharmacist',
          createdAt: new Date().toISOString()
        });
      }
      
      toast.success('تم تسجيل الدخول بنجاح');
      router.push('/'); // Default redirect, can be improved to check role
    } catch (err: any) {
      console.error("Google Sign-In Error:", err);
      setError('فشل تسجيل الدخول باستخدام Google.');
      toast.error('فشل تسجيل الدخول باستخدام Google');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email) {
      setError('يرجى إدخال البريد الإلكتروني أولاً لإرسال رابط إعادة التعيين.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      setResetSent(true);
      setError('');
    } catch (err: any) {
      setError('فشل إرسال رابط إعادة التعيين. تأكد من صحة البريد الإلكتروني.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="bg-white p-8 rounded-2xl shadow-lg w-full max-w-md border border-gray-100">
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <Building2 className="text-primary w-10 h-10" />
          </div>
          <h1 className="text-3xl font-headline font-bold text-primary mb-2">{chainName}</h1>
          <p className="text-gray-500 text-sm">نظام إدارة الصيدليات المتكامل</p>
        </div>

        <div className="flex p-1 bg-gray-100 rounded-lg mb-6">
          <button
            type="button"
            onClick={() => setRole('pharmacist')}
            className={`flex-1 py-2 text-sm font-bold rounded-md flex items-center justify-center gap-2 transition-all ${
              role === 'pharmacist' ? 'bg-white text-primary shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <User size={16} />
            صيدلي
          </button>
          <button
            type="button"
            onClick={() => setRole('admin')}
            className={`flex-1 py-2 text-sm font-bold rounded-md flex items-center justify-center gap-2 transition-all ${
              role === 'admin' ? 'bg-white text-primary shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <ShieldAlert size={16} />
            مدير
          </button>
        </div>

        {error && <div className="bg-error/10 text-error p-3 rounded-lg mb-4 text-sm border border-error/20">{error}</div>}
        {resetSent && <div className="bg-primary-container/10 text-primary p-3 rounded-lg mb-4 text-sm border border-primary-container/20">تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.</div>}

        {showBranchSelector ? (
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-center">اختر الفرع</h2>
            <select 
              className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
            >
              <option value="">اختر فرعاً...</option>
              {branches.map(branch => (
                <option key={branch.id} value={branch.id}>{branch.name}</option>
              ))}
            </select>
            <button 
              onClick={() => {
                if (selectedBranch) {
                  toast.success('تم تسجيل الدخول بنجاح');
                  if (role === 'admin') router.push('/admin');
                  else router.push('/');
                } else {
                  toast.error('يرجى اختيار فرع');
                }
              }}
              className="w-full bg-primary text-white py-3 rounded-xl hover:bg-primary/90 transition-all font-bold shadow-md shadow-primary/20"
            >
              متابعة
            </button>
          </div>
        ) : (
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-label text-gray-700 mb-1.5 flex items-center gap-2">
                معرف الصيدلية (Tenant ID)
                <div className="group relative">
                  <HelpCircle size={16} className="text-gray-400 cursor-help" />
                  <span className="absolute bottom-full mb-2 left-0 w-48 p-2 bg-gray-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity">
                    يمكن الحصول عليه من مدير السلسلة
                  </span>
                </div>
              </label>
              <div className="relative">
                <Building2 className="absolute left-3 top-3.5 text-gray-400" size={18} />
                <input 
                  type="text" 
                  className="w-full border border-gray-200 rounded-xl p-3 pl-10 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                  value={tenantId}
                  onChange={(e) => setTenantId(e.target.value)}
                  placeholder="مثال: demo_pharmacy"
                  dir="ltr"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-label text-gray-700 mb-1.5">البريد الإلكتروني</label>
              <input 
                type="email" 
                className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                dir="ltr"
              />
            </div>
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="block text-sm font-label text-gray-700">كلمة المرور</label>
                <button 
                  type="button" 
                  onClick={handleResetPassword}
                  className="text-xs text-primary hover:underline"
                >
                  نسيت كلمة المرور؟
                </button>
              </div>
              <input 
                type="password" 
                className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-all"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                dir="ltr"
              />
            </div>
            <button 
              type="submit" 
              disabled={loading || googleLoading}
              className="w-full bg-primary text-white py-3 rounded-xl hover:bg-primary/90 transition-all font-bold shadow-md shadow-primary/20 disabled:opacity-70 flex justify-center items-center"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                'تسجيل الدخول'
              )}
            </button>
          </form>
        )}

        <div className="mt-6 flex items-center justify-center space-x-4 space-x-reverse">
          <div className="h-px bg-gray-200 flex-1"></div>
          <span className="text-sm text-gray-500 font-medium">أو</span>
          <div className="h-px bg-gray-200 flex-1"></div>
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading || googleLoading}
          className="mt-6 w-full bg-white border border-gray-200 text-gray-700 py-3 rounded-xl hover:bg-gray-50 transition-all font-bold shadow-sm disabled:opacity-70 flex justify-center items-center gap-3"
        >
          {googleLoading ? (
            <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin"></div>
          ) : (
            <>
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
                <path fill="none" d="M1 1h22v22H1z" />
              </svg>
              تسجيل الدخول باستخدام Google
            </>
          )}
        </button>
      </div>
    </div>
  );
}
