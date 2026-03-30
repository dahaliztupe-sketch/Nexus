'use client';

import { useUserStore } from '@/store/userStore';
import { useUiStore } from '@/store/uiStore';
import { useEffect, useState } from 'react';
import { cleanupOldData } from '@/services/syncService';
import { ThemeProvider } from 'next-themes';
import { cleanupLocalStorage } from '@/services/storageMonitor';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient();

export default function RootLayoutClient({
  children,
  cairo,
  inter
}: {
  children: React.ReactNode;
  cairo: string;
  inter: string;
}) {
  const { language, user } = useUserStore();
  const { setOfflineMode } = useUiStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    // Initial status
    setOfflineMode(!navigator.onLine);

    const handleOnline = () => {
      setOfflineMode(false);
      if (user?.tenantId) {
        import('@/services/syncService').then(({ syncOfflineSales }) => {
          syncOfflineSales(user.tenantId!);
        });
      }
    };
    const handleOffline = () => setOfflineMode(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Weekly cleanup logic
    const checkAndRunCleanup = async () => {
      cleanupLocalStorage();
      const lastCleanup = localStorage.getItem('nexus_last_cleanup');
      const now = Date.now();
      const oneWeek = 7 * 24 * 60 * 60 * 1000;

      if (!lastCleanup || now - parseInt(lastCleanup, 10) > oneWeek) {
        try {
          if (user?.tenantId) {
            await cleanupOldData(user.tenantId);
            localStorage.setItem('nexus_last_cleanup', now.toString());
            console.log('Weekly data cleanup completed successfully.');
          }
        } catch (error) {
          console.error('Failed to run weekly data cleanup:', error);
        }
      }
    };

    checkAndRunCleanup();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setOfflineMode, user?.tenantId]);

  const dir = language === 'ar' ? 'rtl' : 'ltr';

  return (
    <html lang={language} dir={dir} className={`${cairo} ${inter}`} suppressHydrationWarning>
      <body className="antialiased bg-background text-on-surface min-h-screen flex flex-col" suppressHydrationWarning>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
            {mounted ? children : <div className="invisible">{children}</div>}
          </ThemeProvider>
        </QueryClientProvider>
      </body>
    </html>
  );
}
