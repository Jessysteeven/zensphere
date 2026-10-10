import type { Ticket } from '@/lib/portal';

export const TICKETS: Ticket[] = [
  {
    id: 'TK-2026-014',
    userId: 'EMP0042',
    category: 'PAYROLL',
    priority: 'URGENT',
    subject: 'Payslip mismatch for July',
    description:
      'The July payslip shows a different HRA amount than my offer letter. Could you verify the component split and correct it before the bank transfer?',
    status: 'Open',
    createdAt: '2026-08-06',
    assignedTo: 'EMP0001',
    attachments: ['july_payslip.pdf'],
    responses: [],
  },
  {
    id: 'TK-2026-012',
    userId: 'EMP0042',
    category: 'IT_EQUIPMENT',
    priority: 'MEDIUM',
    subject: 'Wifi adapter not connecting after update',
    description:
      'After the latest OS update my external wifi adapter keeps disconnecting every few minutes.',
    status: 'Resolved',
    createdAt: '2026-07-28',
    assignedTo: 'EMP0001',
    attachments: ['network_log.txt'],
    responses: [
      {
        id: 'R-1',
        author: 'Priya Sharma',
        authorRole: 'HR Manager',
        body: 'Logged with IT. A replacement adapter has been shipped. Please sync with the helpdesk desk in B-12.',
        createdAt: '2026-07-29',
      },
    ],
  },
  {
    id: 'TK-2026-013',
    userId: 'EMP0101',
    category: 'IT_EQUIPMENT',
    priority: 'HIGH',
    subject: 'Laptop replacement request',
    description:
      'My MacBook Pro (2019) is 7 years old, battery health at 63% and fans are very loud during builds. Requesting a replacement.',
    status: 'In Progress',
    createdAt: '2026-08-04',
    assignedTo: 'EMP0001',
    attachments: ['battery_report.png'],
    responses: [
      {
        id: 'R-2',
        author: 'Priya Sharma',
        authorRole: 'HR Manager',
        body: 'Checked with IT asset team â€” you are eligible under the 4-year refresh policy. Quoting new hardware this week.',
        createdAt: '2026-08-05',
      },
    ],
  },
  {
    id: 'TK-2026-011',
    userId: 'EMP0102',
    category: 'PAYROLL',
    priority: 'MEDIUM',
    subject: 'Tax deduction query for US',
    description:
      'Need clarification on how the 401(k) employer match shows up on the W-2 and whether I need to file anything extra.',
    status: 'Open',
    createdAt: '2026-08-02',
    assignedTo: 'EMP0001',
    attachments: [],
    responses: [],
  },
  {
    id: 'TK-2026-010',
    userId: 'EMP0103',
    category: 'HR_POLICY',
    priority: 'LOW',
    subject: 'Remote work policy for Bengaluru',
    description:
      'Is 3 days a week mandatory in office for engineering? Wanted to confirm the hybrid policy for next quarter.',
    status: 'Resolved',
    createdAt: '2026-07-24',
    assignedTo: 'EMP0001',
    attachments: [],
    responses: [
      {
        id: 'R-3',
        author: 'Priya Sharma',
        authorRole: 'HR Manager',
        body: 'Hybrid mandate is 2 office days/week for Bengaluru campus from Q3. Policy doc updated in the HR handbook.',
        createdAt: '2026-07-25',
      },
    ],
  },
  {
    id: 'TK-2026-009',
    userId: 'EMP0104',
    category: 'GENERAL',
    priority: 'URGENT',
    subject: 'Parking access card not working',
    description:
      'My access card stopped working at the basement gate this morning and I am unable to enter the parking.',
    status: 'Closed',
    createdAt: '2026-07-21',
    assignedTo: 'EMP0001',
    attachments: ['IMG_2140.jpg'],
    responses: [
      {
        id: 'R-4',
        author: 'Priya Sharma',
        authorRole: 'HR Manager',
        body: 'Card re-encoded by security. Tested and working â€” closing ticket.',
        createdAt: '2026-07-21',
      },
    ],
  },
  {
    id: 'TK-2026-015',
    userId: 'EMP0105',
    category: 'GENERAL',
    priority: 'LOW',
    subject: 'Health insurance add-on for parents',
    description:
      'Can I add my parents to the company health insurance during this open enrollment cycle? What is the deadline?',
    status: 'Open',
    createdAt: '2026-08-07',
    assignedTo: 'EMP0001',
    attachments: [],
    responses: [],
  },
  {
    id: 'TK-2026-008',
    userId: 'EMP0106',
    category: 'IT_EQUIPMENT',
    priority: 'MEDIUM',
    subject: 'Second monitor mount for remote setup',
    description:
      'Requesting an adjustable monitor arm for my home office setup. Work-from-home equipment budget covers peripherals?',
    status: 'In Progress',
    createdAt: '2026-07-15',
    assignedTo: 'EMP0001',
    attachments: ['setup_photo.jpg'],
    responses: [
      {
        id: 'R-5',
        author: 'Priya Sharma',
        authorRole: 'HR Manager',
        body: 'Monitor arm is covered. Order placed with Amazon Business, ETA 3 days.',
        createdAt: '2026-07-16',
      },
    ],
  },
];

