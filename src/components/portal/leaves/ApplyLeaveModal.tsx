'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Paperclip, Palmtree } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import { FileDropzone } from '@/components/portal/common/FileDropzone';
import { LEAVE_TYPES, LEAVE_TYPE_LABELS } from '@/lib/portal';
import type { LeaveType } from '@/lib/portal';
import { useLeaveStore } from '@/store/portal/useLeaveStore';

interface ApplyLeaveModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ApplyLeaveModal({ open, onOpenChange }: ApplyLeaveModalProps) {
  const applyLeave = useLeaveStore((s) => s.applyLeave);

  const [type, setType] = useState<LeaveType>('CASUAL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setType('CASUAL');
    setStartDate('');
    setEndDate('');
    setReason('');
    setAttachments([]);
    setError(null);
  }

  function handleSubmit() {
    if (!startDate || !endDate) {
      setError('Select both start and end dates.');
      return;
    }
    if (endDate < startDate) {
      setError('End date cannot be before the start date.');
      return;
    }
    if (!reason.trim()) {
      setError('Please provide a reason for your leave.');
      return;
    }
    if (reason.trim().length < 5) {
      setError('Reason must be at least 5 characters.');
      return;
    }
    applyLeave({ type, startDate, endDate, reason: reason.trim() });
    toast.success('Leave request submitted for approval.');
    reset();
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) reset();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Palmtree className="size-5 text-indigo-500" /> Apply for Leave
          </DialogTitle>
          <DialogDescription>Submit a leave request — it will route to HR for approval.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label className="mb-1.5 block">Leave type</Label>
            <Select value={type} onValueChange={(v) => setType(v as LeaveType)}>
              <SelectTrigger>
                <SelectValue placeholder="Select leave type" />
              </SelectTrigger>
              <SelectContent>
                {LEAVE_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {LEAVE_TYPE_LABELS[t]} Leave
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="leave-start" className="mb-1.5 block">Start date</Label>
              <Input id="leave-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="leave-end" className="mb-1.5 block">End date</Label>
              <Input id="leave-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>

          <div>
            <Label htmlFor="leave-reason" className="mb-1.5 block">Reason</Label>
            <Textarea
              id="leave-reason"
              rows={3}
              placeholder="Briefly describe the reason for your absence…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <div>
            <Label className="mb-1.5 flex items-center gap-1.5">
              <Paperclip className="size-3.5 text-slate-400" /> Supporting documents (optional)
            </Label>
            <FileDropzone files={attachments} onChange={setAttachments} />
          </div>

          {error && <p className="text-sm text-rose-600">{error}</p>}
        </div>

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
