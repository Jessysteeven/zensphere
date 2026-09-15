'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { LifeBuoy, Paperclip } from 'lucide-react';
import { cn } from '@/lib/utils';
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
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_CATEGORY_LABELS,
  TICKET_PRIORITY_LABELS,
} from '@/lib/portal';
import type { TicketCategory, TicketPriority } from '@/lib/portal';
import { useHelpdeskStore } from '@/store/portal/useHelpdeskStore';

const PRIORITY_STYLES: Record<TicketPriority, string> = {
  LOW: 'border-slate-300 text-slate-600 hover:border-slate-400',
  MEDIUM: 'border-sky-300 text-sky-700 hover:border-sky-400',
  HIGH: 'border-amber-300 text-amber-700 hover:border-amber-400',
  URGENT: 'border-rose-300 text-rose-700 hover:border-rose-400',
};

const PRIORITY_ACTIVE: Record<TicketPriority, string> = {
  LOW: 'border-slate-800 bg-slate-800 text-white',
  MEDIUM: 'border-sky-600 bg-sky-600 text-white',
  HIGH: 'border-amber-500 bg-amber-500 text-white',
  URGENT: 'border-rose-600 bg-rose-600 text-white',
};

interface RaiseTicketModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RaiseTicketModal({ open, onOpenChange }: RaiseTicketModalProps) {
  const raiseTicket = useHelpdeskStore((s) => s.raiseTicket);

  const [category, setCategory] = useState<TicketCategory>('GENERAL');
  const [priority, setPriority] = useState<TicketPriority>('MEDIUM');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setCategory('GENERAL');
    setPriority('MEDIUM');
    setSubject('');
    setDescription('');
    setAttachments([]);
    setError(null);
  }

  function handleSubmit() {
    if (!subject.trim()) {
      setError('Add a short subject line.');
      return;
    }
    if (subject.trim().length < 3) {
      setError('Subject must be at least 3 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Describe the issue in a little more detail (min 10 characters).');
      return;
    }
    const ticket = raiseTicket({
      category,
      priority,
      subject: subject.trim(),
      description: description.trim(),
      attachments,
    });
    toast.success(`Ticket ${ticket.id} raised successfully.`);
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
            <LifeBuoy className="size-5 text-indigo-500" /> Raise a New Ticket
          </DialogTitle>
          <DialogDescription>Our HR team will pick this up from the queue.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label className="mb-1.5 block">Category</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as TicketCategory)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TICKET_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {TICKET_CATEGORY_LABELS[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="mb-1.5 block">Priority</Label>
            <div className="grid grid-cols-4 gap-2">
{TICKET_PRIORITIES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={cn(
                        'rounded-lg border-2 px-2 py-1.5 text-xs font-semibold transition-colors',
                        priority === p ? PRIORITY_ACTIVE[p] : PRIORITY_STYLES[p],
                      )}
                    >
                      {TICKET_PRIORITY_LABELS[p]}
                    </button>
                  ))}
            </div>
          </div>

          <div>
            <Label htmlFor="ticket-subject" className="mb-1.5 block">Subject</Label>
            <Input
              id="ticket-subject"
              placeholder="Brief summary of your issue…"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="ticket-desc" className="mb-1.5 block">Detailed description</Label>
            <Textarea
              id="ticket-desc"
              rows={4}
              placeholder="Describe what happened, what you expected, and any steps to reproduce…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div>
            <Label className="mb-1.5 flex items-center gap-1.5">
              <Paperclip className="size-3.5 text-slate-400" /> Attachments (screenshot or document)
            </Label>
            <FileDropzone files={attachments} onChange={setAttachments} />
          </div>

          {error && <p className="text-sm text-rose-600">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit}>Submit Ticket</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
