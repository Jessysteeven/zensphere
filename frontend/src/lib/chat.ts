import { fetchWithAuth } from '@/lib/api';
import type { ChatMessagePayload } from '@/lib/signaling';

/** A chat message as displayed. Real-time relays use ChatMessagePayload. */
export interface ChatMessage extends ChatMessagePayload {}

/** Minimal last-message summary included in conversation list items. */
export interface ChatLastMessage {
  id: string;
  senderEmail: string;
  senderName: string;
  body: string;
  createdAt: string;
}

export interface ChatMember {
  email: string;
  name: string;
}

export interface ChatConversation {
  id: string;
  isGroup: boolean;
  title: string | null;
  members: ChatMember[];
  unreadCount: number;
  lastMessage: ChatLastMessage | null;
}

export interface ChatPage {
  messages: ChatMessagePayload[];
  hasMore: boolean;
}

export const chatApi = {
  list: () => fetchWithAuth<ChatConversation[]>('/chat/conversations'),

  create: (memberEmails: string[]) =>
    fetchWithAuth<ChatConversation>('/chat/conversations', {
      method: 'POST',
      body: JSON.stringify({ memberEmails }),
    }),

  listMessages: (conversationId: string, opts: { beforeId?: string; limit?: number } = {}) => {
    const params = new URLSearchParams();
    if (opts.beforeId) params.set('beforeId', opts.beforeId);
    if (opts.limit) params.set('limit', String(opts.limit));
    const qs = params.toString();
    return fetchWithAuth<ChatPage>(
      `/chat/conversations/${conversationId}/messages${qs ? `?${qs}` : ''}`,
    );
  },

  send: (conversationId: string, body: string) =>
    fetchWithAuth<ChatMessagePayload>(`/chat/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),

  markRead: (conversationId: string) =>
    fetchWithAuth<{ ok: boolean }>(`/chat/conversations/${conversationId}/read`, {
      method: 'POST',
    }),
};