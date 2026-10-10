import type { Metadata } from 'next';
import { ChatView } from '@/components/portal/chat/ChatView';

export const metadata: Metadata = {
  title: 'Messages · ZenSphere',
};

export default function ChatPage() {
  return <ChatView />;
}