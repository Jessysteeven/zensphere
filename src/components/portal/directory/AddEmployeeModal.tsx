'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Loader2, UserPlus } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DEPARTMENTS, DESIGNATIONS, PORTAL_LOCATIONS } from '@/lib/portal';
import type { Role } from '@/lib/portal';
import { fetchWithAuth } from '@/lib/api';
import { AvatarPicker } from '@/components/portal/common/AvatarPicker';
import {
  useAuthStore,
  useCurrentUser,
  toEmployee,
  type BackendUser,
} from '@/store/portal/useAuthStore';

interface AddEmployeeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_RE = /^[A-Za-z][A-Za-z' -]*$/;
const PHONE_RE = /^\+?[0-9\s()-]{7,15}$/;
const ROLE_TO_API: Record<Role, 'EMPLOYEE' | 'HR' | 'ADMIN'> = {
  employee: 'EMPLOYEE',
  hr: 'HR',
  admin: 'ADMIN',
};

export function AddEmployeeModal({ open, onOpenChange }: AddEmployeeModalProps) {
  const addUser = useAuthStore((s) => s.addUser);
  const currentUser = useCurrentUser();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('employee');
  const [department, setDepartment] = useState<string>('Engineering');
  const [designation, setDesignation] = useState<string>('Frontend Engineer');
  const [phone, setPhone] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [region, setRegion] = useState<string>(PORTAL_LOCATIONS[0]);
  const [avatarImage, setAvatarImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = currentUser?.role === 'admin';

  function reset() {
    setFirstName('');
    setLastName('');
    setEmail('');
    setPassword('');
    setRole('employee');
    setDepartment('Engineering');
    setDesignation('Frontend Engineer');
    setPhone('');
    setJoiningDate('');
    setRegion(PORTAL_LOCATIONS[0]);
    setAvatarImage(null);
    setError(null);
  }

  async function handleSubmit() {
    if (submitting) return;
    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    const trimmedPhone = phone.trim();
    if (trimmedFirst.length < 2 || trimmedLast.length < 2) {
      setError('First and last name must be at least 2 characters each.');
      return;
    }
    if (!NAME_RE.test(trimmedFirst) || !NAME_RE.test(trimmedLast)) {
      setError('Names can only contain letters, spaces, hyphens and apostrophes.');
      return;
    }
    if (!EMAIL_RE.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (trimmedPhone && !PHONE_RE.test(trimmedPhone)) {
      setError('Enter a valid phone number (7–15 digits, optional +, spaces or dashes).');
      return;
    }
    if (role !== 'employee' && !isAdmin) {
      setError('Only an admin can create HR/Admin accounts.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const registered = await fetchWithAuth<BackendUser>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
          firstName: trimmedFirst,
          lastName: trimmedLast,
          department,
          designation,
          phone: trimmedPhone || null,
          joiningDate: joiningDate || undefined,
          region,
          role: ROLE_TO_API[role],
          avatarImage: avatarImage ?? undefined,
        }),
      });

      const employee = toEmployee(registered);
      addUser(employee);
      toast.success(`${employee.firstName} ${employee.lastName} added — login with ${employee.email} / ${password}`);
      reset();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create the account.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) reset();
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="size-5 text-indigo-500" /> Add New Employee
          </DialogTitle>
          <DialogDescription>
            Creates a login account — the employee signs in with these credentials.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label className="mb-1.5 block">Profile photo (optional)</Label>
            <AvatarPicker
              name={`${firstName.trim() || 'New'} ${lastName.trim() || 'Employee'}`}
              value={avatarImage}
              onChange={setAvatarImage}
              size="size-20"
            />
          </div>
          <div>
            <Label htmlFor="emp-first" className="mb-1.5 block">First name</Label>
            <Input id="emp-first" placeholder="Aarav" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="emp-last" className="mb-1.5 block">Last name</Label>
            <Input id="emp-last" placeholder="Patel" value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="emp-email" className="mb-1.5 block">Email</Label>
            <Input id="emp-email" type="email" placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="emp-password" className="mb-1.5 block">Password</Label>
            <Input
              id="emp-password"
              type="text"
              placeholder="Min 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p className="mt-1 text-[11px] text-slate-400">The employee uses this to sign in. Share it securely once.</p>
          </div>
          <div>
            <Label className="mb-1.5 block">Role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as Role)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="employee">Employee</SelectItem>
                {isAdmin && <SelectItem value="hr">HR</SelectItem>}
                {isAdmin && <SelectItem value="admin">Admin</SelectItem>}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="mb-1.5 block">Department</Label>
            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DEPARTMENTS.map((dept) => (
                  <SelectItem key={dept} value={dept}>
                    {dept}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="mb-1.5 block">Designation</Label>
            <Select value={designation} onValueChange={setDesignation}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DESIGNATIONS.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="emp-joining" className="mb-1.5 block">Joining date (optional)</Label>
            <Input id="emp-joining" type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="emp-phone" className="mb-1.5 block">Phone (optional)</Label>
            <Input
              id="emp-phone"
              type="tel"
              inputMode="tel"
              maxLength={20}
              placeholder="+91 98765 43210"
              value={phone}
              onChange={(e) =>
                setPhone(e.target.value.replace(/[^0-9+\s()-]/g, ''))
              }
            />
          </div>
          <div className="sm:col-span-2">
            <Label className="mb-1.5 block">Region</Label>
            <Select value={region} onValueChange={setRegion}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PORTAL_LOCATIONS.map((loc) => (
                  <SelectItem key={loc} value={loc}>
                    {loc}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {error && <p className="text-sm text-rose-600">{error}</p>}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={() => void handleSubmit()} disabled={submitting}>
            {submitting && <Loader2 className="size-4 animate-spin" />}
            {submitting ? 'Creating…' : 'Create Account'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}