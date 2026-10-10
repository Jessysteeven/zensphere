import type { Metadata } from 'next';
import { HelpdeskView } from '@/components/portal/helpdesk/HelpdeskView';

export const metadata: Metadata = {
  title: 'HR Helpdesk · ZenSphere',
};

export default function HelpdeskPage() {
  return <HelpdeskView />;
}
