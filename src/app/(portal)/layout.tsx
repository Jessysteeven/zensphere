import type { ReactNode } from 'react';
import { MainLayout } from '@/components/portal/MainLayout';

export default function PortalLayout({ children }: { children: ReactNode }) {
  return <MainLayout>{children}</MainLayout>;
}
