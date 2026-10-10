'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { FileText, MessageSquarePlus, Send, UserRound } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StatusBadge } from '@/components/portal/common/StatusBadge';
import { Avatar } from '@/components/portal/common/Avatar';
import { shortDate, TICKET_CATEGORY_LABELS, TICKET_PRIORITY_LABELS } from '@/lib/portal';
import { TICKET_CATEGORIES, TICKET_PRIORITIES, TICKET_STATUSES } from '@/lib/portal';
import type { Ticket, TicketStatus } from '@/lib/portal';
import { useAuthStore, userName } from '@/store/portal/useAuthStore';
import { useHelpdeskStore } from '@/store/portal/useHelpdeskStore';

interface TicketDetailModalProps {
  ticket: Ticket | null;
  onClose: () => void;
}

export function TicketDetailModal({ ticket, onClose }: TicketDetailModalProps) {
  const users = useAuthStore((s) => s.users);
  const currentUser = useAuthStore((s) => s.currentUser);
  const updateTicketStatus = useHelpdeskStore((s) => s.updateTicketStatus);
  const assignTicket = useHelpdeskStore((s) => s.assignTicket);
  const addResponse = useHelpdeskStore((s) => s.addResponse);

  const [note, setNote] = useState('');

  useEffect(() => {
    setNote('');
  }, [ticket?.id]);

  if (!ticket) return null;

  const currentTicket = ticket;
  const requester = userName(users, currentTicket.userId);
  const requesterUser = users.find((u) => u.id === currentTicket.userId);
  const hrStaff = users.filter((u) => u.role === 'hr' || u.role === 'admin');

  function handleStatusChange(status: TicketStatus) {
    updateTicketStatus(currentTicket.id, status);
    toast.success(`Ticket ${currentTicket.id} → ${status}.`);
  }

  function handleAssign(assigneeId: string) {
    assignTicket(currentTicket.id, assigneeId);
    toast.success(`Ticket reassigned to ${userName(users, assigneeId)}.`);
  }

  function handlePost() {
    if (!note.trim()) return;
    addResponse(
      currentTicket.id,
      `${currentUser?.firstName} ${currentUser?.lastName}`,
      currentUser?.role === 'hr' ? 'HR Manager' : 'Employee',
      note.trim(),
    );
    toast.success('Response posted to the ticket.');
    setNote('');
  }

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <DialogTitle className="text-base">{ticket.subject}</DialogTitle>
          </div>
          <DialogDescription>
            {ticket.id} · raised {shortDate(ticket.createdAt)}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <Label className="text-xs text-slate-400">Status</Label>
            <Select value={ticket.status} onValueChange={(v) => handleStatusChange(v as TicketStatus)}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TICKET_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs text-slate-400">Assigned to</Label>
            <Select value={ticket.assignedTo} onValueChange={handleAssign}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {hrStaff.map((staff) => (
                  <SelectItem key={staff.id} value={staff.id}>
                    {staff.firstName} {staff.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs text-slate-400">Category / Priority</Label>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">{TICKET_CATEGORY_LABELS[ticket.category]}</span>
              <StatusBadge status={ticket.priority} label={TICKET_PRIORITY_LABELS[ticket.priority]} />
            </div>
          </div>
        </div>

        {/* Requester */}
        <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
          <Avatar name={requester} color={requesterUser?.avatarColor} src={requesterUser?.avatarImage} className="size-9" />
          <div>
            <p className="text-sm font-medium text-slate-800">{requester}</p>
            <p className="text-xs text-slate-500">
              {requesterUser?.department} · {requesterUser?.designation}
            </p>
          </div>
        </div>

        {/* Description */}
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">Description</p>
          <p className="rounded-xl border border-slate-100 bg-white p-3 text-sm leading-relaxed text-slate-700">
            {ticket.description}
          </p>
        </div>

        {/* Attachments */}
        {ticket.attachments.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">Attachments</p>
            <div className="flex flex-wrap gap-2">
              {ticket.attachments.map((file) => (
                <span
                  key={file}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600"
                >
                  <FileText className="size-3.5 text-indigo-500" /> {file}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Responses */}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Response thread ({ticket.responses.length})
          </p>
          <div className="space-y-3">
            {ticket.responses.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-400">
                No responses yet — post the first note below.
              </p>
            )}
            {ticket.responses.map((response) => (
              <div key={response.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                <div className="mb-1 flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-slate-200 text-slate-500">
                    <UserRound className="size-3.5" />
                  </span>
                  <span className="text-sm font-medium text-slate-800">{response.author}</span>
                  <span className="text-xs text-slate-400">· {response.authorRole}</span>
                  <span className="ml-auto text-xs text-slate-400">{shortDate(response.createdAt)}</span>
                </div>
                <p className="text-sm leading-relaxed text-slate-600">{response.body}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Post response */}
        <div>
          <Label htmlFor="ticket-note" className="mb-1.5 flex items-center gap-1.5">
            <MessageSquarePlus className="size-3.5 text-slate-400" /> Post a response note
          </Label>
          <Textarea
            id="ticket-note"
            rows={3}
            placeholder="Type an internal or public note for the employee…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="mt-2 flex justify-end">
            <Button size="sm" onClick={handlePost} disabled={!note.trim()}>
              <Send className="size-4" /> Post Response
            </Button>
          </div>
        </div>

        <div className="flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
