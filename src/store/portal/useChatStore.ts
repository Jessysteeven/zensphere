import { create } from 'zustand';
import { chatApi, type ChatConversation } from '@/lib/chat';
import type { ChatMessagePayload } from '@/lib/signaling';

const TYPING_TTL_MS = 3200;
const PAGE_SIZE = 50;

/** Insert a message into an ascending list, deduplicating by id. */
function insertMessage(list: ChatMessagePayload[], msg: ChatMessagePayload): ChatMessagePayload[] {
  if (list.some((m) => m.id === msg.id)) return list;
  const next = [...list, msg];
  next.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  return next;
}

/** Move a conversation to the top and update its preview. */
function bumpConversation(list: ChatConversation[], id: string): ChatConversation[] {
  const match = list.find((c) => c.id === id);
  if (!match) return list;
  const rest = list.filter((c) => c.id !== id);
  return [match, ...rest];
}

interface ChatStore {
  conversations: ChatConversation[];
  messages: Record<string, ChatMessagePayload[]>;
  hasMore: Record<string, boolean>;
  messagesLoading: Record<string, boolean>;
  conversationsLoaded: boolean;
  activeId: string | null;
  typing: Record<string, string[]>;

  fetchConversations: () => Promise<void>;
  createConversation: (memberEmails: string[]) => Promise<ChatConversation | null>;
  openConversation: (id: string) => Promise<void>;
  closeConversation: () => void;
  loadOlder: (id: string) => Promise<void>;
  sendMessage: (id: string, body: string) => Promise<void>;
  applyIncoming: (msg: ChatMessagePayload) => void;
  setTyping: (conversationId: string, fromEmail: string) => void;
}

const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

export const useChatStore = create<ChatStore>((set, get) => ({
  conversations: [],
  messages: {},
  hasMore: {},
  messagesLoading: {},
  conversationsLoaded: false,
  activeId: null,
  typing: {},

  fetchConversations: async () => {
    try {
      const list = await chatApi.list();
      set({ conversations: list, conversationsLoaded: true });
    } catch {
      set({ conversationsLoaded: true });
    }
  },

  createConversation: async (memberEmails) => {
    try {
      const conversation = await chatApi.create(memberEmails);
      const existing = get().conversations.some((c) => c.id === conversation.id);
      set((state) => ({
        conversations: existing
          ? bumpConversation(
              state.conversations.map((c) => (c.id === conversation.id ? conversation : c)),
              conversation.id,
            )
          : [conversation, ...state.conversations],
      }));
      return conversation;
    } catch {
      return null;
    }
  },

  openConversation: async (id) => {
    set({ activeId: id });
    void chatApi.markRead(id).catch(() => {});
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === id ? { ...c, unreadCount: 0 } : c,
      ),
    }));

    const existing = get().messages[id];
    if (existing && existing.length === 0) {
      await get().loadOlder(id);
      return;
    }
    if (!existing) {
      await get().loadOlder(id);
    }
  },

  closeConversation: () => set({ activeId: null }),

  loadOlder: async (id) => {
    if (get().messagesLoading[id]) return;
    const list = get().messages[id] ?? [];
    const beforeId = list.length > 0 ? list[0].id : undefined;
    set((state) => ({ messagesLoading: { ...state.messagesLoading, [id]: true } }));
    try {
      const page = await chatApi.listMessages(id, { beforeId, limit: PAGE_SIZE });
      const merged = page.messages.reduce(
        (acc, m) => insertMessage(acc, m),
        list as ChatMessagePayload[],
      );
      set((state) => ({
        messages: {
          ...state.messages,
          [id]: merged,
        },
        hasMore: { ...state.hasMore, [id]: page.hasMore },
      }));
    } finally {
      set((state) => ({ messagesLoading: { ...state.messagesLoading, [id]: false } }));
    }
  },

  sendMessage: async (id, body) => {
    const text = body.trim();
    if (!text) return;
    try {
      const created = await chatApi.send(id, text);
      get().applyIncoming(created);
      set((state) => ({
        conversations: bumpConversation(
          state.conversations.map((c) =>
            c.id === id
              ? {
                  ...c,
                  lastMessage: {
                    id: created.id,
                    senderEmail: created.senderEmail,
                    senderName: created.senderName,
                    body: created.body,
                    createdAt: created.createdAt,
                  },
                  unreadCount: 0,
                }
              : c,
          ),
          id,
        ),
      }));
    } catch {
      return;
    }
  },

  applyIncoming: (msg) => {
    const state = get();
    const list = state.messages[msg.conversationId] ?? [];

    // Ensure the conversation exists; refresh the list if it was created elsewhere.
    if (!state.conversations.some((c) => c.id === msg.conversationId)) {
      void get().fetchConversations();
    }

    if (state.activeId === msg.conversationId) {
      void chatApi.markRead(msg.conversationId).catch(() => {});
    }

    set((prev) => {
      const alreadyKnown = (prev.messages[msg.conversationId] ?? []).some(
        (m) => m.id === msg.id,
      );
      const isActive = prev.activeId === msg.conversationId;
      return {
        messages: {
          ...prev.messages,
          [msg.conversationId]: insertMessage(list, msg),
        },
        conversations: prev.conversations.map((c) => {
          if (c.id !== msg.conversationId) return c;
          const unreadCount =
            alreadyKnown || isActive ? c.unreadCount : c.unreadCount + 1;
          return {
            ...c,
            unreadCount,
            lastMessage: {
              id: msg.id,
              senderEmail: msg.senderEmail,
              senderName: msg.senderName,
              body: msg.body,
              createdAt: msg.createdAt,
            },
          };
        }),
      };
    });
  },

  setTyping: (conversationId, fromEmail) => {
    const key = `${conversationId}:${fromEmail}`;
    const existing = get().typing[conversationId] ?? [];
    if (!existing.includes(fromEmail)) {
      set((state) => ({
        typing: { ...state.typing, [conversationId]: [...existing, fromEmail] },
      }));
    }
    const timer = typingTimers.get(key);
    if (timer) clearTimeout(timer);
    typingTimers.set(
      key,
      setTimeout(() => {
        typingTimers.delete(key);
        const current = get().typing[conversationId] ?? [];
        const next = current.filter((e) => e !== fromEmail);
        set((state) => ({
          typing: { ...state.typing, [conversationId]: next },
        }));
      }, TYPING_TTL_MS),
    );
  },
}));