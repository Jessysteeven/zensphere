import type { Metadata } from 'next';
import { HelpdeskView } from '@/components/portal/helpdesk/HelpdeskView';

export const metadata: Metadata = {
  title: 'HR Helpdesk · PulseHR',
};

export default function HelpdeskPage() {
  return <HelpdeskView />;
}
