'use client';

import { useMemo, useState } from 'react';
import { Users } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/portal/common/Avatar';
import { useAuthStore } from '@/store/portal/useAuthStore';
import { useChatStore } from '@/store/portal/useChatStore';

interface NewChatModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NewChatModal({ open, onOpenChange }: NewChatModalProps) {
  const users = useAuthStore((s) => s.users);
  const currentUser = useAuthStore((s) => s.currentUser);
  const createConversation = useChatStore((s) => s.createConversation);
  const openConversation = useChatStore((s) => s.openConversation);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const colleagues = useMemo(
    () => users.filter((u) => u.email !== currentUser?.email),
    [users, currentUser],
  );

  const toggle = (email: string) => {
    setSelected((cur) =>
      cur.includes(email) ? cur.filter((e) => e !== email) : [...cur, email],
    );
  };

  const start = async () => {
    if (selected.length === 0 || busy) return;
    setBusy(true);
    const conversation = await createConversation(selected);
    setBusy(false);
    if (conversation) {
      await openConversation(conversation.id);
      onOpenChange(false);
      setSelected([]);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) setSelected([]);
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="size-5 text-indigo-500" /> New message
          </DialogTitle>
          <DialogDescription>
            Select one person for a 1:1 chat, or several for a group chat.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
          {colleagues.map((colleague) => {
            const name = `${colleague.firstName} ${colleague.lastName}`;
            const checked = selected.includes(colleague.email);
            return (
              <button
                key={colleague.email}
                type="button"
                onClick={() => toggle(colleague.email)}
                className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors ${
                  checked
                    ? 'border-indigo-300 bg-indigo-50'
                    : 'border-slate-100 hover:bg-slate-50'
                }`}
              >
                <Avatar name={name} color={colleague.avatarColor} src={colleague.avatarImage} className="size-9" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">{name}</p>
                  <p className="truncate text-xs text-slate-400">{colleague.designation}</p>
                </div>
                <span
                  className={`flex size-5 items-center justify-center rounded-full border ${
                    checked ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'
                  }`}
                  aria-hidden
                >
                  {checked && <span className="size-2 rounded-full bg-white" />}
                </span>
              </button>
            );
          })}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => void start()} disabled={selected.length === 0 || busy}>
            {selected.length > 1 ? 'Start group chat' : 'Start chat'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}