'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Bell, Fingerprint, Globe2, Loader2 as Loader, RefreshCw, ShieldCheck, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatMedium, fromDstr } from '@/lib/portal';
import { PageHeader } from '@/components/portal/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuthStore } from '@/store/portal/useAuthStore';
import { useAttendanceStore } from '@/store/portal/useAttendanceStore';
import { useLeaveStore } from '@/store/portal/useLeaveStore';
import { useHelpdeskStore } from '@/store/portal/useHelpdeskStore';
import { SettingsPageSkeleton } from '@/components/portal/skeletons';
import { usePortalLoading } from '@/hooks/usePortalLoading';
import { fetchWithAuth } from '@/lib/api';
import { AvatarPicker } from '@/components/portal/common/AvatarPicker';
import { FaceEnrollmentModal } from '@/components/portal/profile/FaceEnrollmentModal';

type FaceStatus = 'loading' | 'enrolled' | 'none' | 'error';

/** Reads the signed-in user's Face ID enrollment status from the API. */
async function fetchFaceStatus(): Promise<FaceStatus> {
  try {
    const data = await fetchWithAuth<{ faceEnrolled: boolean }>('/profile/me');
    return data.faceEnrolled ? 'enrolled' : 'none';
  } catch {
    return 'error';
  }
}

function Toggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-6 w-11 shrink-0 rounded-full transition-colors',
        checked ? 'bg-indigo-600' : 'bg-slate-200',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 size-5 rounded-full bg-white shadow transition-all',
          checked ? 'left-[22px]' : 'left-0.5',
        )}
      />
    </button>
  );
}

export function SettingsView() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const updateCurrentUser = useAuthStore((s) => s.updateCurrentUser);
  const [emailNotif, setEmailNotif] = useState(true);
  const [desktopNotif, setDesktopNotif] = useState(true);
  const [digestNotif, setDigestNotif] = useState(false);
  const [language, setLanguage] = useState('English (US)');
  const [faceStatus, setFaceStatus] = useState<FaceStatus>('loading');
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [avatarSaving, setAvatarSaving] = useState(false);

  async function saveAvatar(dataUrl: string | null) {
    if (!currentUser) return;
    setAvatarSaving(true);
    try {
      await fetchWithAuth<{ message: string }>('/profile/avatar', {
        method: 'PATCH',
        body: JSON.stringify({ avatarImage: dataUrl }),
      });
      updateCurrentUser({ avatarImage: dataUrl });
      toast.success(dataUrl ? 'Profile photo updated.' : 'Profile photo removed.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update the profile photo.');
    } finally {
      setAvatarSaving(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetchFaceStatus().then((status) => {
      if (active) setFaceStatus(status);
    });
    return () => {
      active = false;
    };
  }, []);

  function handleEnrollmentSuccess() {
    fetchFaceStatus().then(setFaceStatus);
    toast.success('Face ID is now active for attendance check-in.');
  }

  const loading = usePortalLoading();
  if (loading) return <SettingsPageSkeleton />;

  function resetDemo() {
    useAttendanceStore.getState().reset();
    useLeaveStore.getState().reset();
    useHelpdeskStore.getState().reset();
    toast.success('Demo data has been reset to the original mock state.');
  }

  if (!currentUser) return null;
  const name = `${currentUser.firstName} ${currentUser.lastName}`;

  return (
    <div>
      <PageHeader title="Settings" subtitle="Profile, preferences and demo controls." />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="space-y-5">
        {/* Profile */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <UserRound className="size-4 text-indigo-500" /> Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <AvatarPicker
              name={name}
              value={currentUser.avatarImage ?? null}
              onChange={(dataUrl) => void saveAvatar(dataUrl)}
              size="size-20"
            />
            <div>
                <p className="text-base font-semibold text-slate-900">{name}</p>
                <p className="text-sm text-slate-500">{currentUser.designation}</p>
                <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                  <ShieldCheck className="size-3.5 text-indigo-500" />
                  {currentUser.role === 'hr' ? 'HR / Admin' : 'Employee'}
                </p>
              </div>
            {avatarSaving && (
              <p className="flex items-center gap-1.5 text-xs text-slate-400">
                <Loader className="size-3.5 animate-spin" /> Saving photo…
              </p>
            )}

            <dl className="mt-5 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              {[
                ['Employee ID', currentUser.employeeId],
                ['Department', currentUser.department],
                ['Email', currentUser.email],
                ['Location', currentUser.location],
                ['Joined', formatMedium(fromDstr(currentUser.joinedOn))],
                ['Phone', currentUser.phone],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-slate-50 px-3 py-2">
                  <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{label}</dt>
                  <dd className="mt-0.5 truncate text-slate-700">{value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

          {/* Face ID enrollment */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <Fingerprint className="size-4 text-indigo-500" /> Face ID
              </CardTitle>
            </CardHeader>
            <CardContent>
              {faceStatus === 'loading' ? (
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <Loader className="size-4 animate-spin" /> Checking enrollment status…
                </div>
              ) : faceStatus === 'error' ? (
                <p className="text-sm text-slate-500">Face ID status is unavailable right now.</p>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span
                    className={cn(
                      'inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold',
                      faceStatus === 'enrolled'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700',
                    )}
                  >
                    <span
                      className={cn(
                        'h-2 w-2 rounded-full',
                        faceStatus === 'enrolled' ? 'bg-emerald-500' : 'bg-amber-500',
                      )}
                    />
                    {faceStatus === 'enrolled' ? 'Face ID Registered' : 'Face ID Not Configured'}
                  </span>

                  {faceStatus === 'enrolled' ? (
                    <Button variant="outline" onClick={() => setEnrollOpen(true)}>
                      <Fingerprint className="size-4" /> Re-enroll Face ID
                    </Button>
                  ) : (
                    <Button onClick={() => setEnrollOpen(true)}>
                      <Fingerprint className="size-4" /> Set Up Face ID
                    </Button>
                  )}
                </div>
              )}
              <p className="mt-3 text-xs leading-relaxed text-slate-400">
                Your face template is a 128-dimension mathematical vector — photos are never stored.
                It is used to verify check-in and check-out on the dashboard.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          {/* Preferences */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <Bell className="size-4 text-indigo-500" /> Notifications
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { label: 'Email notifications', description: 'Leave approvals, ticket updates and payroll alerts.', checked: emailNotif, setter: setEmailNotif },
                { label: 'Desktop notifications', description: 'In-browser alerts for check-in reminders.', checked: desktopNotif, setter: setDesktopNotif },
                { label: 'Weekly digest', description: 'A summary of attendance and leaves every Monday.', checked: digestNotif, setter: setDigestNotif },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-800">{row.label}</p>
                    <p className="text-xs text-slate-400">{row.description}</p>
                  </div>
                  <Toggle checked={row.checked} onChange={row.setter} />
                </div>
              ))}

              <div className="border-t border-slate-100 pt-4">
                <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-800">
                  <Globe2 className="size-4 text-indigo-500" /> Language
                </label>
                <Select value={language} onValueChange={setLanguage}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="English (US)">English (US)</SelectItem>
                    <SelectItem value="English (UK)">English (UK)</SelectItem>
                    <SelectItem value="Hindi">Hindi</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Demo controls */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <RefreshCw className="size-4 text-indigo-500" /> Demo Controls
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-500">
                Restore attendance, leave and ticket mock data to the original state.
              </p>
              <Button variant="outline" className="mt-3" onClick={resetDemo}>
                <RefreshCw className="size-4" /> Reset Demo Data
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <FaceEnrollmentModal
        isOpen={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        onSuccess={handleEnrollmentSuccess}
      />
    </div>
  );
}
