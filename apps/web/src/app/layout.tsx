import type { Metadata } from 'next';
import './globals.css';
import { AppProviders } from '@/lib/auth-context';

export const metadata: Metadata = {
  title: 'Multi-Business Management Platform | Ashiyana Space PG & Suhani Kitchen',
  description:
    'Secure multi-business operations platform for PG Management (Ashiyana Space – Premium PG), Mess Management (Suhani Kitchen), and Resident & Customer Portals.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
