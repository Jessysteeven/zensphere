/* ZenSphere — database seed
 * Creates demo users (employee / hr / admin), profiles, holidays,
 * a few attendance logs and sample tickets/leaves for the employee.
 *
 * Idempotent: safe to run repeatedly.
 */
import 'dotenv/config';
import {
  PrismaClient,
  Role,
  LeaveStatus,
  LeaveType,
  TicketPriority,
  TicketStatus,
} from '../backend/node_modules/.prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Company timezone — day keys must match the runtime's IST day boundaries.
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function dayStartInTz(date: Date): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return new Date(
    Date.UTC(get('year'), get('month') - 1, get('day')) - IST_OFFSET_MS,
  );
}

function startOfToday(): Date {
  return dayStartInTz(new Date());
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function at(date: Date, hours: number, minutes: number): Date {
  const d = new Date(date);
  d.setHours(hours, minutes, 0, 0);
  return d;
}

function dateOnly(date: Date): Date {
  return dayStartInTz(date);
}

async function seed() {
  console.log('Seeding ZenSphere database…');

  const passwordHash = await bcrypt.hash('pulsehr-demo', 10);

  // --- Users + profiles (upsert by email) ---
  const users = [
    {
      email: 'employee@company.com',
      password: 'employee123',
      role: Role.EMPLOYEE,
      profile: {
        firstName: 'Emma',
        lastName: 'Chen',
        department: 'Design',
        designation: 'Senior Product Designer',
        joiningDate: dateOnly(new Date(2023, 2, 15)),
        phone: '+91 98765 00420',
        region: 'Hyderabad - India',
      },
    },
    {
      email: 'hr@company.com',
      password: 'hr123',
      role: Role.HR,
      profile: {
        firstName: 'Priya',
        lastName: 'Sharma',
        department: 'Human Resources',
        designation: 'HR Manager',
        joiningDate: dateOnly(new Date(2019, 0, 7)),
        phone: '+91 90000 00001',
        region: 'Hyderabad - India',
      },
    },
    {
      email: 'admin@company.com',
      password: 'admin123',
      role: Role.ADMIN,
      profile: {
        firstName: 'Arjun',
        lastName: 'Mehta',
        department: 'Operations',
        designation: 'System Administrator',
        joiningDate: dateOnly(new Date(2018, 5, 1)),
        phone: '+91 80000 00002',
        region: 'Hyderabad - India',
      },
    },
    {
      email: 'david@company.com',
      password: 'david123',
      role: Role.EMPLOYEE,
      profile: {
        firstName: 'David',
        lastName: 'Kim',
        department: 'Engineering',
        designation: 'Software Engineer',
        joiningDate: dateOnly(new Date(2022, 6, 20)),
        phone: '+91 70000 00003',
        region: 'Hyderabad - India',
      },
    },
  ];

  const created: Record<string, string> = {};
  for (const u of users) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        email: u.email,
        passwordHash: await bcrypt.hash(u.password, 10),
        role: u.role,
        profile: { create: u.profile },
      },
    });
    created[u.email] = user.id;
    console.log(`  user ${u.email} (${u.role})`);
  }

  const employeeId = created['employee@company.com'];
  const hrId = created['hr@company.com'];

  // --- Attendance logs for the last 5 workdays + today (employee) ---
  const today = startOfToday();
  const logs: Array<{ date: Date; checkIn?: Date; checkOut?: Date; activeSince?: Date }> = [];
  for (let i = 5; i >= 1; i -= 1) {
    const d = addDays(today, -i);
    const dow = d.getDay();
    if (dow === 0 || dow === 6) continue;
    logs.push({ date: d, checkIn: at(d, 9, 2 + i), checkOut: at(d, 18, 10) });
  }
  logs.push({ date: today, checkIn: at(today, 9, 5), activeSince: at(today, 9, 5) });

  for (const log of logs) {
    const workedSeconds =
      log.checkIn && log.checkOut
        ? Math.round((log.checkOut.getTime() - log.checkIn.getTime()) / 1000)
        : 0;
    const durationMinutes = Math.round(workedSeconds / 60);
    await prisma.attendance.upsert({
      where: { userId_date: { userId: employeeId, date: log.date } },
      update: {},
      create: {
        userId: employeeId,
        date: log.date,
        checkIn: log.checkIn,
        checkOut: log.checkOut,
        activeSince: log.activeSince ?? null,
        workedSeconds,
        durationMinutes,
      },
    });
  }
  console.log(`  attendance: ${logs.length} days for employee`);

  // --- Holidays (Hyderabad region) ---
  const holidays = [
    { title: 'Independence Day', date: dateOnly(new Date(2026, 7, 15)), region: 'Hyderabad - India', isOptional: false },
    { title: 'Ganesh Chaturthi', date: dateOnly(new Date(2026, 8, 9)), region: 'Hyderabad - India', isOptional: false },
    { title: 'Gandhi Jayanti', date: dateOnly(new Date(2026, 9, 2)), region: 'Hyderabad - India', isOptional: false },
    { title: 'Deepavali', date: dateOnly(new Date(2026, 10, 8)), region: 'Hyderabad - India', isOptional: false },
    { title: 'Christmas', date: dateOnly(new Date(2026, 11, 25)), region: 'Hyderabad - India', isOptional: false },
    { title: 'Thanksgiving', date: dateOnly(new Date(2026, 10, 26)), region: 'US - Remote', isOptional: true },
  ];
  for (const h of holidays) {
    const dayOfWeek = h.date.toLocaleDateString('en-US', { weekday: 'long' });
    await prisma.holiday.deleteMany({ where: { title: h.title, date: h.date } });
    await prisma.holiday.create({ data: { ...h, dayOfWeek } });
  }
  console.log(`  holidays: ${holidays.length}`);

  // --- Sample leaves for the employee ---
  const existingLeaves = await prisma.leaveRequest.count({ where: { userId: employeeId } });
  if (existingLeaves === 0) {
    await prisma.leaveRequest.create({
      data: {
        userId: employeeId,
        type: LeaveType.SICK,
        startDate: addDays(today, 3),
        endDate: addDays(today, 3),
        totalDays: 1,
        reason: 'Not feeling well and need to rest.',
        status: LeaveStatus.PENDING,
      },
    });
    await prisma.leaveRequest.create({
      data: {
        userId: employeeId,
        type: LeaveType.CASUAL,
        startDate: addDays(today, 12),
        endDate: addDays(today, 13),
        totalDays: 2,
        reason: 'Family function in town.',
        status: LeaveStatus.APPROVED,
      },
    });
    console.log('  leaves: 2 sample requests');
  }

  // --- Sample ticket for the employee ---
  const existingTickets = await prisma.ticket.count({ where: { userId: employeeId } });
  if (existingTickets === 0) {
    await prisma.ticket.create({
      data: {
        userId: employeeId,
        category: 'IT_EQUIPMENT',
        priority: TicketPriority.HIGH,
        subject: 'Laptop battery drains too fast',
        description: 'My work laptop battery drops from 100% to 20% in under an hour. Requesting a battery replacement.',
        status: TicketStatus.OPEN,
        assignedTo: hrId,
      },
    });
    await prisma.ticket.create({
      data: {
        userId: employeeId,
        category: 'PAYROLL',
        priority: TicketPriority.MEDIUM,
        subject: 'Payslip not visible for last month',
        description: 'I cannot see my previous month payslip in the payroll portal.',
        status: TicketStatus.IN_PROGRESS,
      },
    });
    console.log('  tickets: 2 sample tickets');
  }

  console.log('Seed complete.');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
