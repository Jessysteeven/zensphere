'use client';

import { useEffect } from 'react';
import { signaling } from '@/lib/signaling';
import { useAuthStore } from '@/store/portal/useAuthStore';
import { useChatStore } from '@/store/portal/useChatStore';

/**
 * Bridges live chat events from the signaling socket into the chat store.
 * Mounted once at the app shell so message relays are captured app-wide
 * (including the global unread sidebar badge).
 */
export function useChatSync() {
  const currentUser = useAuthStore((s) => s.currentUser);

  useEffect(() => {
    if (!currentUser) return;

    const unsubscribe = signaling.on((msg) => {
      if (msg.type === 'chat:new-message' && msg.message) {
        useChatStore.getState().applyIncoming(msg.message);
      } else if (
        msg.type === 'chat:typing' &&
        msg.conversationId &&
        msg.fromEmail &&
        msg.fromEmail !== currentUser.email
      ) {
        useChatStore.getState().setTyping(msg.conversationId, msg.fromEmail);
      }
    });

    const { conversationsLoaded, fetchConversations } = useChatStore.getState();
    if (!conversationsLoaded) void fetchConversations();

    return unsubscribe;
  }, [currentUser]);
}