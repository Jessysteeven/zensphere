import type { Metadata } from 'next';
import { LeavesView } from '@/components/portal/leaves/LeavesView';

export const metadata: Metadata = {
  title: 'Leave Management · ZenSphere',
};

export default function LeavesPage() {
  return <LeavesView />;
}
