import type { Metadata } from 'next';
import { SettingsView } from '@/components/portal/settings/SettingsView';

export const metadata: Metadata = {
  title: 'Settings · ZenSphere',
};

export default function SettingsPage() {
  return <SettingsView />;
}
