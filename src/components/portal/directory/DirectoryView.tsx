'use client';

import { useMemo, useState } from 'react';
import { LayoutGrid, List, Lock, Mail, Phone, Plus, Search, Users, Video } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/portal/common/PageHeader';
import { Avatar } from '@/components/portal/common/Avatar';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DEPARTMENTS, DESIGNATIONS } from '@/lib/portal';
import { useAuthStore } from '@/store/portal/useAuthStore';
import { DirectorySkeleton } from '@/components/portal/skeletons';
import { usePortalLoading } from '@/hooks/usePortalLoading';
import { useCall } from '@/components/portal/call/CallProvider';
import { GroupCallModal } from '@/components/portal/call/GroupCallModal';
import { AddEmployeeModal } from './AddEmployeeModal';

type ViewMode = 'grid' | 'table';

function CallButtons({
  targetEmail,
  online,
}: {
  targetEmail: string;
  online: boolean;
}) {
  const { callUser } = useCall();

  const make = (type: 'audio' | 'video') => () => {
    if (!online) return;
    void callUser(targetEmail, type);
  };

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={make('audio')}
        disabled={!online}
        title={online ? 'Start audio call' : 'User is offline'}
        className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-indigo-50 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-400"
        aria-label="Start audio call"
      >
        <Phone className="size-4" />
      </button>
      <button
        type="button"
        onClick={make('video')}
        disabled={!online}
        title={online ? 'Start video call' : 'User is offline'}
        className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-indigo-50 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-400"
        aria-label="Start video call"
      >
        <Video className="size-4" />
      </button>
    </div>
  );
}

export function DirectoryView() {
  const users = useAuthStore((s) => s.users);
  const currentUser = useAuthStore((s) => s.currentUser);
  const { isOnline } = useCall();

  const [view, setView] = useState<ViewMode>('grid');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState<string>('All');
  const [designation, setDesignation] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [groupCallOpen, setGroupCallOpen] = useState(false);

  const isHR = currentUser?.role === 'hr' || currentUser?.role === 'admin';

  const filtered = useMemo(() => {
    return users
      .filter((u) => department === 'All' || u.department === department)
      .filter((u) => designation === 'All' || u.designation === designation)
      .filter((u) =>
        search.trim()
          ? `${u.firstName} ${u.lastName} ${u.email} ${u.designation}`
              .toLowerCase()
              .includes(search.trim().toLowerCase())
          : true,
      )
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
  }, [users, search, department, designation]);

  const loading = usePortalLoading();
  if (loading) return <DirectorySkeleton />;

  const roleBadge = (role: string) =>
    role === 'employee' ? (
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">Employee</span>
    ) : (
      <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">HR / Admin</span>
    );

  if (!isHR) {
    return (
      <div>
        <PageHeader title="Employee Directory" subtitle="Team directory." />
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white py-20 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-slate-100">
            <Lock className="size-6 text-slate-400" />
          </span>
          <p className="mt-4 text-sm font-semibold text-slate-700">HR access required</p>
          <p className="mt-1 max-w-sm text-xs text-slate-400">
            The employee directory is restricted to HR and Admin roles. Sign in with the demo HR account to explore it.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Employee Directory"
        subtitle={`${users.length} employees · ${filtered.length} shown`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => setGroupCallOpen(true)}>
              <Users className="size-4" /> Start Group Call
            </Button>
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="size-4" /> Add New Employee
            </Button>
          </div>
        }
      />

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by name, email or designation…"
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:flex">
          <Select value={department} onValueChange={setDepartment}>
            <SelectTrigger className="w-full lg:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All departments</SelectItem>
              {DEPARTMENTS.map((dept) => (
                <SelectItem key={dept} value={dept}>
                  {dept}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={designation} onValueChange={setDesignation}>
            <SelectTrigger className="w-full lg:w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All designations</SelectItem>
              {DESIGNATIONS.map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setView('grid')}
            className={cn('rounded-md p-1.5 transition-colors', view === 'grid' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500')}
            aria-label="Grid view"
          >
            <LayoutGrid className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setView('table')}
            className={cn('rounded-md p-1.5 transition-colors', view === 'table' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500')}
            aria-label="Table view"
          >
            <List className="size-4" />
          </button>
        </div>
      </div>

      {filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white py-20 text-center">
          <Users className="size-8 text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-600">No employees match your filters.</p>
        </div>
      )}

      {view === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((employee) => {
            const name = `${employee.firstName} ${employee.lastName}`;
            return (
              <Card
                key={employee.id}
                className="group border-slate-200 shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
              >
                <CardContent className="p-5">
                  <div className="flex items-start gap-3">
                    <Avatar name={name} color={employee.avatarColor} src={employee.avatarImage} className="size-12" textClassName="text-base" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">{name}</p>
                        {roleBadge(employee.role)}
                      </div>
                      <p className="truncate text-xs text-slate-500">{employee.designation}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400">{employee.employeeId}</p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                      {employee.department}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">{employee.location}</span>
                  </div>

                  <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <p className="flex items-center gap-2 truncate">
                      <Mail className="size-3.5 shrink-0 text-slate-400" /> {employee.email}
                    </p>
                    <p className="flex items-center gap-2 truncate">
                      <Phone className="size-3.5 shrink-0 text-slate-400" /> {employee.phone}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                    <CallButtons
                      targetEmail={employee.email}
                      online={employee.email !== currentUser?.email && isOnline(employee.email)}
                    />
                    {employee.email !== currentUser?.email && !isOnline(employee.email) && (
                      <span className="text-[11px] text-slate-400">Offline</span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-3 font-semibold">Employee</th>
                    <th className="px-4 py-3 font-semibold">Employee ID</th>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">Department</th>
                    <th className="px-4 py-3 font-semibold">Designation</th>
                    <th className="px-4 py-3 font-semibold">Location</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">Call</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((employee) => {
                    const name = `${employee.firstName} ${employee.lastName}`;
                    return (
                      <tr key={employee.id} className="transition-colors hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={name} color={employee.avatarColor} src={employee.avatarImage} className="size-8" />
                            <span className="font-medium text-slate-800">{name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">{employee.employeeId}</td>
                        <td className="px-4 py-3 text-slate-500">{employee.email}</td>
                        <td className="px-4 py-3 text-slate-700">{employee.department}</td>
                        <td className="px-4 py-3 text-slate-700">{employee.designation}</td>
                        <td className="px-4 py-3 text-slate-500">{employee.location}</td>
                        <td className="px-4 py-3">{roleBadge(employee.role)}</td>
                        <td className="px-4 py-3">
                          <CallButtons
                            targetEmail={employee.email}
                            online={employee.email !== currentUser?.email && isOnline(employee.email)}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      <AddEmployeeModal open={modalOpen} onOpenChange={setModalOpen} />
      <GroupCallModal open={groupCallOpen} onOpenChange={setGroupCallOpen} />
    </div>
  );
}
