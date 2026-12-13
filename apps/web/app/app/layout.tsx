import type { Metadata } from 'next';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { Vitals } from '@/components/app/Vitals';
import { ErrorReporter } from '@/components/app/ErrorReporter';

export const metadata: Metadata = { title: 'Rides' };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <Vitals />
      <ErrorReporter />
      {children}
    </AuthProvider>
  );
}
