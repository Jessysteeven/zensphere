import type { Metadata } from 'next';
import { AttendanceView } from '@/components/portal/attendance/AttendanceView';

export const metadata: Metadata = {
  title: 'Attendance · ZenSphere',
};

export default function AttendancePage() {
  return <AttendanceView />;
}
