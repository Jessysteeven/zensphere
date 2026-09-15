'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, MessageSquare, Pencil, Send } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/portal/common/PageHeader';
import { Avatar } from '@/components/portal/common/Avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuthStore } from '@/store/portal/useAuthStore';
import { useChatStore } from '@/store/portal/useChatStore';
import { signaling } from '@/lib/signaling';
import type { ChatConversation, ChatMessage } from '@/lib/chat';
import { NewChatModal } from './NewChatModal';

const EMPTY_MESSAGES: ChatMessage[] = [];
const EMPTY_TYPING: string[] = [];

function otherMembers(conversation: ChatConversation, myEmail: string) {
  return conversation.members.filter((m) => m.email !== myEmail);
}

function conversationTitle(conversation: ChatConversation, myEmail: string): string {
  if (conversation.isGroup && conversation.title) return conversation.title;
  const others = otherMembers(conversation, myEmail);
  return others.map((m) => m.name).join(', ') || 'Conversation';
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function Bubble({ message, isMine }: { message: ChatMessage; isMine: boolean }) {
  return (
    <div className={cn('flex items-end gap-2', isMine && 'flex-row-reverse')}>
      <div
        className={cn(
          'max-w-[75%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed',
          isMine
            ? 'rounded-br-md bg-indigo-600 text-white'
            : 'rounded-bl-md bg-slate-100 text-slate-800',
        )}
      >
        <p className="whitespace-pre-wrap break-words">{message.body}</p>
        <p
          className={cn(
            'mt-0.5 text-right text-[10px]',
            isMine ? 'text-indigo-200' : 'text-slate-400',
          )}
        >
          {formatTime(message.createdAt)}
        </p>
      </div>
    </div>
  );
}

function Thread({ conversation }: { conversation: ChatConversation }) {
  const myEmail = useAuthStore((s) => s.currentUser?.email ?? '');
  const users = useAuthStore((s) => s.users);
  const messageList = useChatStore((s) => s.messages[conversation.id]);
  const messages = messageList ?? EMPTY_MESSAGES;
  const hasMore = useChatStore((s) => !!s.hasMore[conversation.id]);
  const loadingOlder = useChatStore((s) => !!s.messagesLoading[conversation.id]);
  const typingList = useChatStore((s) => s.typing[conversation.id]);
  const typing = typingList ?? EMPTY_TYPING;
  const loadOlder = useChatStore((s) => s.loadOlder);
  const sendMessage = useChatStore((s) => s.sendMessage);
  const closeConversation = useChatStore((s) => s.closeConversation);

  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastTypingSent = useRef(0);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, conversation.id]);

  const nameFor = useMemo(
    () => new Map(conversation.members.map((m) => [m.email, m.name])),
    [conversation.members],
  );

  const avatarByEmail = useMemo(
    () => new Map(users.map((u) => [u.email, u.avatarImage ?? null])),
    [users],
  );

  const typingNames = typing.map((email) => nameFor.get(email) ?? email);

  const submit = () => {
    const text = draft.trim();
    if (!text) return;
    void sendMessage(conversation.id, text);
    setDraft('');
  };

  const onDraftChange = (value: string) => {
    setDraft(value);
    const now = Date.now();
    if (now - lastTypingSent.current > 1500) {
      lastTypingSent.current = now;
      signaling.sendTyping(conversation.id);
    }
  };

  return (
    <>
      <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
        <button
          type="button"
          onClick={closeConversation}
          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
          aria-label="Back to conversations"
        >
          <ChevronLeft className="size-5" />
        </button>
        <Avatar
          name={conversationTitle(conversation, myEmail)}
          src={
            conversation.isGroup
              ? undefined
              : (avatarByEmail.get(otherMembers(conversation, myEmail)[0]?.email ?? '') ?? undefined)
          }
          className="size-9"
          textClassName="text-sm"
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-800">
            {conversationTitle(conversation, myEmail)}
          </p>
          <p className="truncate text-xs text-slate-400">
            {conversation.isGroup
              ? `Group · ${conversation.members.length} members`
              : (otherMembers(conversation, myEmail)[0]?.name ?? 'Conversation')}
          </p>
        </div>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {hasMore && (
          <div className="flex justify-center">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void loadOlder(conversation.id)}
              disabled={loadingOlder}
            >
              {loadingOlder ? 'Loading…' : 'Load older messages'}
            </Button>
          </div>
        )}

        {messages.map((message) => (
          <div key={message.id} className={cn('flex', message.senderEmail === myEmail && 'justify-end')}>
            {conversation.isGroup && message.senderEmail !== myEmail && (
              <div className="mr-2 mt-auto">
                <Avatar name={message.senderName} src={avatarByEmail.get(message.senderEmail) ?? undefined} className="size-6" textClassName="text-[10px]" />
              </div>
            )}
            <Bubble message={message} isMine={message.senderEmail === myEmail} />
          </div>
        ))}

        {typingNames.length > 0 && (
          <p className="text-xs text-slate-400">
            {typingNames.join(', ')} {typingNames.length === 1 ? 'is' : 'are'} typing…
          </p>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-slate-100 p-3">
        <div className="flex items-center gap-2">
          <Input
            placeholder="Type a message…"
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
          />
          <Button onClick={submit} disabled={!draft.trim()} aria-label="Send message">
            <Send className="size-4" />
          </Button>
        </div>
      </div>
    </>
  );
}

export function ChatView() {
  const conversations = useChatStore((s) => s.conversations);
  const loaded = useChatStore((s) => s.conversationsLoaded);
  const activeId = useChatStore((s) => s.activeId);
  const typing = useChatStore((s) => s.typing);
  const openConversation = useChatStore((s) => s.openConversation);
  const myEmail = useAuthStore((s) => s.currentUser?.email ?? '');
  const users = useAuthStore((s) => s.users);
  const [modalOpen, setModalOpen] = useState(false);

  const active = conversations.find((c) => c.id === activeId) ?? null;

  const nameFor = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of conversations) {
      for (const m of c.members) map.set(m.email, m.name);
    }
    return map;
  }, [conversations]);

  const avatarByEmail = useMemo(
    () => new Map(users.map((u) => [u.email, u.avatarImage ?? null])),
    [users],
  );

  return (
    <div className="flex h-[calc(100vh-9rem)] flex-col">
      <div className="mb-4 shrink-0">
        <PageHeader
          title="Messages"
          subtitle="Work chat with your team. Messages are saved to the server."
          actions={
            <Button onClick={() => setModalOpen(true)}>
              <Pencil className="size-4" /> New message
            </Button>
          }
        />
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Conversation list */}
        <aside
          className={cn(
            'w-full shrink-0 flex-col border-r border-slate-100 lg:flex lg:w-80',
            active ? 'hidden' : 'flex',
          )}
        >
          <div className="flex-1 overflow-y-auto">
            {loaded && conversations.length === 0 && (
              <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
                <MessageSquare className="size-8 text-slate-300" />
                <p className="text-sm font-medium text-slate-600">No conversations yet</p>
                <p className="text-xs text-slate-400">
                  Start a new message to chat with a colleague.
                </p>
              </div>
            )}
            {!loaded && (
              <div className="space-y-2 p-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />
                ))}
              </div>
            )}
            <ul className="divide-y divide-slate-50">
              {conversations.map((conversation) => {
                const title = conversationTitle(conversation, myEmail);
                const isActive = conversation.id === activeId;
                const preview = conversation.lastMessage;
                const others = otherMembers(conversation, myEmail);
                const typingHere = typing[conversation.id] ?? [];
                return (
                  <li key={conversation.id}>
                    <button
                      type="button"
                      onClick={() => void openConversation(conversation.id)}
                      className={cn(
                        'flex w-full items-center gap-3 px-4 py-3 text-left transition-colors',
                        isActive ? 'bg-indigo-50/70' : 'hover:bg-slate-50',
                      )}
                    >
                      <Avatar
                          name={title}
                          src={
                            conversation.isGroup
                              ? undefined
                              : (avatarByEmail.get(others[0]?.email ?? '') ?? undefined)
                          }
                          className="size-11"
                          textClassName="text-sm"
                        />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p
                            className={cn(
                              'truncate text-sm',
                              conversation.unreadCount > 0
                                ? 'font-semibold text-slate-900'
                                : 'font-medium text-slate-700',
                            )}
                          >
                            {title}
                          </p>
                          {preview && (
                            <span className="shrink-0 text-[10px] text-slate-400">
                              {formatTime(preview.createdAt)}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          {typingHere.length > 0 ? (
                            <p className="truncate text-xs italic text-emerald-600">
                              {typingHere
                                .map((e) => nameFor.get(e) ?? 'Someone')
                                .join(', ')}{' '}
                              typing…
                            </p>
                          ) : (
                            <p
                              className={cn(
                                'truncate text-xs',
                                conversation.unreadCount > 0
                                  ? 'font-medium text-slate-600'
                                  : 'text-slate-400',
                              )}
                            >
                              {preview
                                ? `${conversation.isGroup && preview.senderEmail !== myEmail ? `${nameFor.get(preview.senderEmail) ?? preview.senderName}: ` : ''}${preview.body}`
                                : others.map((m) => m.name).join(', ') || 'Say hello'}
                            </p>
                          )}
                          {conversation.unreadCount > 0 && (
                            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[10px] font-semibold text-white">
                              {conversation.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>

        {/* Thread pane */}
        <section className="flex min-w-0 flex-1 flex-col">
          {active ? (
            <Thread key={active.id} conversation={active} />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-indigo-50">
                <MessageSquare className="size-7 text-indigo-400" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-700">
                  {loaded ? 'Select a conversation' : 'Loading conversations…'}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Choose a conversation from the list to start messaging.
                </p>
              </div>
            </div>
          )}
        </section>
      </div>

      <NewChatModal open={modalOpen} onOpenChange={setModalOpen} />
    </div>
  );
}