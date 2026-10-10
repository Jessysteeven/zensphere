import { EventEmitter } from 'node:events';

/** Message payload pushed to clients (shape matches the REST responses). */
export interface ChatMessagePayload {
  id: string;
  conversationId: string;
  senderEmail: string;
  senderName: string;
  body: string;
  createdAt: string;
}

/** Emitted by the REST layer after a message is persisted; the signaling server fans it out. */
export interface ChatMessageRelayEvent {
  conversationId: string;
  message: ChatMessagePayload;
  memberEmails: string[];
}

export interface ChatTypingRelayEvent {
  conversationId: string;
  fromEmail: string;
  memberEmails: string[];
}

export const CHAT_MESSAGE_RELAY = 'chat:new-message';
export const CHAT_TYPING_RELAY = 'chat:typing';

export const chatRelay = new EventEmitter();