'use client';

import { usePathname } from 'next/navigation';
import Sidebar from './Sidebar';
import BottomNavBar from './BottomNavBar';
import NotificationCenter from './NotificationCenter';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLoginPage = pathname === '/login';

  if (isLoginPage) {
    return <>{children}</>;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-gray-100 flex items-center justify-between px-6 shrink-0 z-30">
          <div className="md:hidden">
            <h1 className="text-xl font-bold text-primary font-headline">Nexus</h1>
          </div>
          <div className="hidden md:block">
            {/* Breadcrumbs or Page Title could go here */}
          </div>
          <div className="flex items-center gap-4">
            <NotificationCenter />
            <div className="w-8 h-8 bg-gray-100 rounded-full border border-gray-200" />
          </div>
        </header>
        <main className="flex-1 overflow-y-auto pb-16 md:pb-0 relative">
          {children}
        </main>
      </div>
      <BottomNavBar />
    </div>
  );
}
