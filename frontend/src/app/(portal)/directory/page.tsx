import type { Metadata } from 'next';
import { DirectoryView } from '@/components/portal/directory/DirectoryView';

export const metadata: Metadata = {
  title: 'Employee Directory · ZenSphere',
};

export default function DirectoryPage() {
  return <DirectoryView />;
}
