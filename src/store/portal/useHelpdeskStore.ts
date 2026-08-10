import { create } from 'zustand';
import type {
  Ticket,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from '@/lib/portal';
import { dstr } from '@/lib/portal';
import { TICKETS } from '@/mockData/tickets';

export interface RaiseTicketInput {
  category: TicketCategory;
  priority: TicketPriority;
  subject: string;
  description: string;
  attachments: string[];
}

interface HelpdeskStore {
  tickets: Ticket[];
  raiseTicket: (input: RaiseTicketInput) => Ticket;
  updateTicketStatus: (id: string, status: TicketStatus) => void;
  assignTicket: (id: string, assigneeId: string) => void;
  addResponse: (id: string, author: string, authorRole: string, body: string) => void;
  reset: () => void;
}

let ticketSeq = 16;

function nextTicketId(): string {
  ticketSeq += 1;
  return `TK-2026-${String(ticketSeq).padStart(3, '0')}`;
}

export const useHelpdeskStore = create<HelpdeskStore>()((set, get) => ({
  tickets: TICKETS,

  raiseTicket: (input) => {
    const ticket: Ticket = {
      id: nextTicketId(),
      userId: 'EMP0042',
      category: input.category,
      priority: input.priority,
      subject: input.subject,
      description: input.description,
      status: 'Open',
      createdAt: dstr(new Date()),
      assignedTo: 'EMP0001',
      attachments: input.attachments,
      responses: [],
    };
    set((s) => ({ tickets: [ticket, ...s.tickets] }));
    return ticket;
  },

  updateTicketStatus: (id, status) => {
    set((s) => ({
      tickets: s.tickets.map((t) => (t.id === id ? { ...t, status } : t)),
    }));
  },

  assignTicket: (id, assigneeId) => {
    set((s) => ({
      tickets: s.tickets.map((t) => (t.id === id ? { ...t, assignedTo: assigneeId } : t)),
    }));
  },

  addResponse: (id, author, authorRole, body) => {
    set((s) => ({
      tickets: s.tickets.map((t) =>
        t.id === id
          ? {
              ...t,
              responses: [
                ...t.responses,
                {
                  id: `R-${t.responses.length + 1}-${Date.now()}`,
                  author,
                  authorRole,
                  body,
                  createdAt: dstr(new Date()),
                },
              ],
            }
          : t,
      ),
    }));
  },

  reset: () => set({ tickets: TICKETS }),
}));

export function useMyTickets(): Ticket[] {
  return useHelpdeskStore((s) => s.tickets.filter((t) => t.userId === 'EMP0042'));
}

export function useOpenTicketCount(): number {
  return useHelpdeskStore(
    (s) => s.tickets.filter((t) => t.status === 'Open' || t.status === 'In Progress').length,
  );
}
