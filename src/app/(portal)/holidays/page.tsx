import type { Metadata } from 'next';
import { HolidaysView } from '@/components/portal/holidays/HolidaysView';

export const metadata: Metadata = {
  title: 'Holiday Calendar · PulseHR',
};

export default function HolidaysPage() {
  return <HolidaysView />;
}
