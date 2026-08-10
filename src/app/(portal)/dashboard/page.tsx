import type { Metadata } from 'next';
import { DashboardView } from '@/components/portal/dashboard/DashboardView';

export const metadata: Metadata = {
  title: 'Dashboard · PulseHR',
};

export default function DashboardPage() {
  return <DashboardView />;
}
