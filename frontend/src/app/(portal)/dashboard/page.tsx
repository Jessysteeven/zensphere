import type { Metadata } from 'next';
import { DashboardView } from '@/components/portal/dashboard/DashboardView';

export const metadata: Metadata = {
  title: 'Dashboard · ZenSphere',
};

export default function DashboardPage() {
  return <DashboardView />;
}
