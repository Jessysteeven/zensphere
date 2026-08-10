'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { CalendarCheck } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import { StatusBadge } from '@/components/portal/common/StatusBadge';
import { dstr } from '@/lib/portal';
import { useAttendanceStore } from '@/store/portal/useAttendanceStore';

interface RegularizationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RegularizationModal({ open, onOpenChange }: RegularizationModalProps) {
  const submitRegularization = useAttendanceStore((s) => s.submitRegularization);
  const regularizations = useAttendanceStore((s) => s.regularizations);

  const [date, setDate] = useState(dstr(new Date()));
  const [checkIn, setCheckIn] = useState('09:00');
  const [checkOut, setCheckOut] = useState('18:00');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit() {
    if (!date || !checkIn || !checkOut) {
      setError('Please fill in the date and both punch times.');
      return;
    }
    if (!reason.trim()) {
      setError('Please provide a reason for the correction.');
      return;
    }
    submitRegularization({ date, checkIn, checkOut, reason: reason.trim() });
    toast.success('Regularization request submitted for review.');
    setReason('');
    setError(null);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarCheck className="size-5 text-indigo-500" /> Request Regularization
          </DialogTitle>
          <DialogDescription>
            Request a correction for a missed or inaccurate punch.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <Label htmlFor="reg-date" className="mb-1.5 block">Date</Label>
              <Input id="reg-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="reg-in" className="mb-1.5 block">Check-in</Label>
              <Input id="reg-in" type="time" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="reg-out" className="mb-1.5 block">Check-out</Label>
              <Input id="reg-out" type="time" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
            </div>
          </div>

          <div>
            <Label htmlFor="reg-reason" className="mb-1.5 block">Reason</Label>
            <Textarea
              id="reg-reason"
              rows={3}
              placeholder="e.g. Missed the morning punch while commuting…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          {error && <p className="text-sm text-rose-600">{error}</p>}
        </div>

        {regularizations.length > 0 && (
          <div className="max-h-40 space-y-2 overflow-y-auto rounded-lg border border-slate-100 bg-slate-50/60 p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Recent requests</p>
            {regularizations.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0 truncate text-slate-700">
                  {r.date} · {r.checkIn}–{r.checkOut}
                </span>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit}>Submit Request</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
