'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShoppingCart, Package, Calendar, Activity, Users } from 'lucide-react';

export default function BottomNavBar() {
  const pathname = usePathname();

  const navItems = [
    { name: 'POS', href: '/pos', icon: ShoppingCart },
    { name: 'Inventory', href: '/inventory', icon: Package },
    { name: 'Purchases', href: '/purchase', icon: Calendar },
    { name: 'Prescriptions', href: '/prescription', icon: Activity },
    { name: 'Admin', href: '/admin', icon: Users },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex justify-around items-center p-2 z-50">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = pathname === item.href;
        return (
          <Link
            key={item.name}
            href={item.href}
            className={`flex flex-col items-center p-2 rounded-lg ${
              isActive ? 'text-primary' : 'text-gray-500'
            }`}
          >
            <Icon size={20} />
            <span className="text-[10px] font-bold mt-1">{item.name}</span>
          </Link>
        );
      })}
    </nav>
  );
}
