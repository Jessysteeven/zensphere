import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import {
  CHAT_MESSAGE_RELAY,
  chatRelay,
  type ChatMessagePayload,
  type ChatMessageRelayEvent,
} from '../lib/chatRelay';

type UserWithProfile = {
  email: string;
  profile?: { firstName: string | null; lastName: string | null } | null;
};

function nameOf(user: UserWithProfile): string {
  const { firstName, lastName } = user.profile ?? {};
  return firstName && lastName ? `${firstName} ${lastName}` : user.email;
}

/** Normalize a persisted Message row into the client payload shape. */
function toMessagePayload(
  message: { id: string; conversationId: string; body: string; createdAt: Date; sender: UserWithProfile },
): ChatMessagePayload {
  return {
    id: message.id,
    conversationId: message.conversationId,
    senderEmail: message.sender.email,
    senderName: nameOf(message.sender),
    body: message.body,
    createdAt: message.createdAt.toISOString(),
  };
}

function toConversationItem(
  conversation: Awaited<ReturnType<typeof loadConversation>>,
  userId: string,
) {
  return {
    id: conversation.id,
    isGroup: conversation.isGroup,
    title: conversation.title,
    members: conversation.members.map((m) => ({
      email: m.user.email,
      name: nameOf(m.user),
    })),
    lastMessage:
      conversation.messages[0]
        ? {
            id: conversation.messages[0].id,
            body: conversation.messages[0].body,
            senderEmail: conversation.messages[0].sender.email,
            senderName: nameOf(conversation.messages[0].sender),
            createdAt: conversation.messages[0].createdAt.toISOString(),
          }
        : null,
    unreadCount: conversation.members.find((m) => m.userId === userId)?.unreadCount ?? 0,
  };
}

async function loadConversation(conversationId: string, userId: string) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      members: {
        include: {
          user: {
            include: { profile: true },
          },
        },
      },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        include: { sender: { include: { profile: true } } },
      },
    },
  });
  if (!conversation) throw new ApiError(404, 'Conversation not found.');
  if (!conversation.members.some((m) => m.userId === userId)) {
    throw new ApiError(403, 'Not a member of this conversation.');
  }

  const self = conversation.members.find((m) => m.userId === userId);
  const unread = self?.lastReadAt
    ? await prisma.message.count({
        where: {
          conversationId,
          senderId: { not: userId },
          createdAt: { gt: self.lastReadAt },
        },
      })
    : await prisma.message.count({
        where: { conversationId, senderId: { not: userId } },
      });

  return {
    ...conversation,
    members: conversation.members.map((m) => ({ ...m, unreadCount: m.userId === userId ? unread : 0 })),
  };
}

/** GET /api/chat/conversations — list the caller's conversations (newest first). */
export const list = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const memberships = await prisma.conversationMember.findMany({
    where: { userId },
    orderBy: { conversation: { updatedAt: 'desc' } },
    include: {
      conversation: {
        include: {
          members: { include: { user: { include: { profile: true } } } },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { sender: { include: { profile: true } } },
          },
        },
      },
    },
  });

  const items = [];
  for (const membership of memberships) {
    const c = membership.conversation;
    const selfRead = membership.lastReadAt;
    const unreadCount = selfRead
      ? await prisma.message.count({
          where: {
            conversationId: c.id,
            senderId: { not: userId },
            createdAt: { gt: selfRead },
          },
        })
      : await prisma.message.count({
          where: { conversationId: c.id, senderId: { not: userId } },
        });
    const last = c.messages[0];
    items.push({
      id: c.id,
      isGroup: c.isGroup,
      title: c.title,
      members: c.members.map((m) => ({ email: m.user.email, name: nameOf(m.user) })),
      lastMessage: last
        ? {
            id: last.id,
            body: last.body,
            senderEmail: last.sender.email,
            senderName: nameOf(last.sender),
            createdAt: last.createdAt.toISOString(),
          }
        : null,
      unreadCount,
    });
  }

  res.json({ success: true, data: items });
});

/** POST /api/chat/conversations — create a 1:1 (find-or-create) or group conversation. */
export const create = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const memberEmails = req.body.memberEmails as string[];
  const emails = Array.from(new Set([req.user!.email, ...memberEmails]));
  if (emails.length === 1) throw new ApiError(400, 'Select at least one other person.');

  const users = await prisma.user.findMany({
    where: { email: { in: emails } },
    include: { profile: true },
  });
  if (users.length !== emails.length) throw new ApiError(404, 'One or more members could not be found.');

  // 1:1 — reuse an existing pair if present.
  if (emails.length === 2) {
    const otherEmail = emails.find((e) => e !== req.user!.email)!;
    const other = users.find((u) => u.email === otherEmail)!;
    const mine = await prisma.conversationMember.findMany({
      where: { userId, conversation: { isGroup: false } },
      include: {
        conversation: {
          include: { members: true },
        },
      },
    });
    const existing = mine.find((m) => {
      const others = m.conversation.members.filter((x) => x.userId !== userId);
      return others.length === 1 && others[0].userId === other.id;
    });
    if (existing) {
      const conversation = await loadConversation(existing.conversation.id, userId);
      res.json({ success: true, data: toConversationItem(conversation, userId) });
      return;
    }
  }

  const isGroup = emails.length > 2;
  const conversation = await prisma.conversation.create({
    data: {
      isGroup,
      members: {
        create: users.map((u) => ({ userId: u.id })),
      },
    },
  });

  const loaded = await loadConversation(conversation.id, userId);
  res.json({ success: true, data: toConversationItem(loaded, userId) });
});

/** GET /api/chat/conversations/:id/messages — newest-first page, returned ascending. */
export const listMessages = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const conversationId = req.params.id;
  const limit = Math.min(Number(req.query.limit) || 50, 100);
  const beforeId = typeof req.query.beforeId === 'string' ? req.query.beforeId : undefined;

  const member = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
  });
  if (!member) throw new ApiError(403, 'Not a member of this conversation.');

  const messages = await prisma.message.findMany({
    where: { conversationId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit,
    skip: beforeId ? 1 : 0,
    ...(beforeId ? { cursor: { id: beforeId } } : {}),
    include: { sender: { include: { profile: true } } },
  });

  const page = messages
    .map((m) => toMessagePayload(m))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  res.json({ success: true, data: { messages: page, hasMore: messages.length === limit } });
});

/** POST /api/chat/conversations/:id/messages — persist + relay to live members. */
export const createMessage = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const conversationId = req.params.id;
  const body = (req.body.body as string).trim();

  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      members: {
        include: { user: { include: { profile: true } } },
      },
    },
  });
  if (!conversation) throw new ApiError(404, 'Conversation not found.');
  const self = conversation.members.find((m) => m.userId === userId);
  if (!self) throw new ApiError(403, 'Not a member of this conversation.');

  const message = await prisma.message.create({
    data: { conversationId, senderId: userId, body },
    include: { sender: { include: { profile: true } } },
  });
  await prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date() },
  });

  const payload = toMessagePayload(message);
  const event: ChatMessageRelayEvent = {
    conversationId,
    message: payload,
    memberEmails: conversation.members.map((m) => m.user.email),
  };
  chatRelay.emit(CHAT_MESSAGE_RELAY, event);

  res.json({ success: true, data: payload });
});

/** POST /api/chat/conversations/:id/read — mark the conversation as read up to now. */
export const markRead = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const conversationId = req.params.id;
  try {
    await prisma.conversationMember.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { lastReadAt: new Date() },
    });
  } catch {
    throw new ApiError(403, 'Not a member of this conversation.');
  }
  res.json({ success: true, data: { ok: true } });
});