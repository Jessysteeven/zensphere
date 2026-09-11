import {
  CalendarClock,
  CalendarDays,
  LayoutDashboard,
  LifeBuoy,
  MessageSquare,
  Palmtree,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  hrOnly?: boolean;
  badgeKey?: 'pendingApprovals' | 'openTickets' | 'unreadMessages';
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Overview',
    items: [{ label: 'Dashboard Overview', href: '/dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'Workplace',
    items: [
      { label: 'Messages', href: '/chat', icon: MessageSquare, badgeKey: 'unreadMessages' },
      { label: 'Attendance Tracker', href: '/attendance', icon: CalendarClock },
      { label: 'Leave Management', href: '/leaves', icon: Palmtree, badgeKey: 'pendingApprovals' },
      { label: 'Holiday Calendar', href: '/holidays', icon: CalendarDays },
    ],
  },
  {
    title: 'Support',
    items: [
      { label: 'HR Helpdesk & Tickets', href: '/helpdesk', icon: LifeBuoy, badgeKey: 'openTickets' },
      { label: 'Employee Directory', href: '/directory', icon: Users, hrOnly: true },
      { label: 'Settings', href: '/settings', icon: Settings },
    ],
  },
];
