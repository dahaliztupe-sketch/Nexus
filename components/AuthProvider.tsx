'use client';

import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useRouter, usePathname } from 'next/navigation';
import { useUserStore } from '@/store/userStore';

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const { setUser, clearUser } = useUserStore();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        // Get ID token to check for custom claims (role, tenantId)
        const idTokenResult = await user.getIdTokenResult();
        const role = (idTokenResult.claims.role as 'admin' | 'pharmacist') || 'pharmacist';
        const tenantId = (user as any).tenantId || (idTokenResult.claims.firebase as any)?.tenant || null;

        setUser({
          uid: user.uid,
          email: user.email,
          role: role,
          tenantId: tenantId
        });

        if (pathname === '/login') {
          router.push('/');
        }
        setLoading(false);
      } else {
        clearUser();
        if (pathname !== '/login' && pathname !== '/cart') {
          router.push('/login');
        } else {
          setLoading(false);
        }
      }
    });

    return () => unsubscribe();
  }, [pathname, router, setUser, clearUser]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-10 h-10 border-4 border-primary/30 border-t-primary rounded-full animate-spin"></div>
      </div>
    );
  }

  return <>{children}</>;
}
