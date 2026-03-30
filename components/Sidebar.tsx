'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Package, 
  Truck, 
  BarChart3, 
  Users, 
  Settings,
  ShieldCheck,
  Brain
} from 'lucide-react';

const navItems = [
  { name: 'لوحة التحكم', href: '/admin', icon: LayoutDashboard },
  { name: 'نقطة البيع (POS)', href: '/pos', icon: ShoppingCart },
  { name: 'المخزون', href: '/inventory', icon: Package },
  { name: 'توقعات الذكاء الاصطناعي', href: '/admin/inventory/predictions', icon: Brain },
  { name: 'المشتريات', href: '/purchase', icon: Truck },
  { name: 'التقارير', href: '/admin/reports', icon: BarChart3 },
  { name: 'إدارة المستخدمين', href: '/admin/users', icon: Users },
  { name: 'سجل التدقيق', href: '/admin/audit', icon: ShieldCheck },
  { name: 'الإعدادات', href: '/admin/settings', icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex flex-col w-64 bg-white border-l border-gray-200 h-screen sticky top-0">
      <div className="p-6 border-b border-gray-100">
        <h1 className="text-2xl font-bold text-primary font-headline">Nexus Pharmacy</h1>
      </div>
      
      <nav className="flex-1 overflow-y-auto py-4">
        <ul className="space-y-1 px-3">
          {navItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== '/admin' && pathname.startsWith(item.href));
            const Icon = item.icon;
            
            return (
              <li key={item.name}>
                <Link 
                  href={item.href}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors font-medium ${
                    isActive 
                      ? 'bg-primary/10 text-primary' 
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`}
                >
                  <Icon size={20} className={isActive ? 'text-primary' : 'text-gray-400'} />
                  {item.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      
      <div className="p-4 border-t border-gray-100">
        <div className="bg-gray-50 rounded-xl p-4 text-sm text-gray-500">
          <p className="font-bold text-gray-700 mb-1">Nexus v1.0</p>
          <p>نظام إدارة الصيدليات</p>
        </div>
      </div>
    </aside>
  );
}
