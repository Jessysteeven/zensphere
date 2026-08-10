import type { Metadata } from 'next';
import { DirectoryView } from '@/components/portal/directory/DirectoryView';

export const metadata: Metadata = {
  title: 'Employee Directory · PulseHR',
};

export default function DirectoryPage() {
  return <DirectoryView />;
}
