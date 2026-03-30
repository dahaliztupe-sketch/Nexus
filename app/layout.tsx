import type {Metadata} from 'next';
import { Cairo, Inter, Geist } from 'next/font/google';
import './globals.css';
import AuthProvider from '@/components/AuthProvider';
import { Toaster } from 'react-hot-toast';
import EmergencyBanner from '@/components/EmergencyBanner';
import RootLayoutClient from '@/components/RootLayoutClient';
import SyncProgress from '@/components/SyncProgress';
import AppShell from '@/components/AppShell';

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const cairo = Cairo({ subsets: ['arabic', 'latin'], variable: '--font-headline' });
const inter = Inter({ subsets: ['latin'], variable: '--font-body' });

export const metadata: Metadata = {
  title: 'Nexus - Pharmacy Management System',
  description: 'نظام إدارة صيدليات Nexus',
  viewport: 'width=device-width, initial-scale=1',
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <RootLayoutClient cairo={cairo.variable} inter={inter.variable}>
      <EmergencyBanner />
      <SyncProgress />
      <AuthProvider>
        <AppShell>
          {children}
        </AppShell>
      </AuthProvider>
      <Toaster position="top-center" />
    </RootLayoutClient>
  );
}
