import { useEffect } from 'react';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Employee } from '@/lib/portal';
import { pickAvatarColor, dstr } from '@/lib/portal';
import { fetchWithAuth } from '@/lib/api';
import { USERS } from '@/mockData/users';

/** User payload returned by the backend (POST /auth/login). */
export interface BackendProfile {
  firstName: string;
  lastName: string;
  department: string;
  designation: string;
  joiningDate?: string | null;
  phone?: string | null;
  region?: string | null;
  avatarImage?: string | null;
}

export interface BackendUser {
  id: string;
  email: string;
  role: 'ADMIN' | 'HR' | 'EMPLOYEE';
  profile: BackendProfile;
}

/** Maps a backend user onto the portal's Employee shape. */
export function toEmployee(user: BackendUser): Employee {
  const p = user.profile;
  return {
    id: user.id,
    firstName: p.firstName,
    lastName: p.lastName,
    email: user.email,
    role: user.role.toLowerCase() as Employee['role'],
    designation: p.designation,
    department: p.department,
    employeeId: `EMP${user.id.replaceAll('-', '').slice(0, 6).toUpperCase()}`,
    location: p.region || 'Hyderabad - India',
    joinedOn: p.joiningDate ? p.joiningDate.slice(0, 10) : dstr(new Date()),
    phone: p.phone || '—',
    avatarColor: pickAvatarColor(user.email),
    avatarImage: p.avatarImage ?? null,
  };
}

interface AuthStore {
  users: Employee[];
  currentUser: Employee | null;
  token: string | null;
  /** True once the persisted session has been restored on the client. */
  hydrated: boolean;
  markHydrated: () => void;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginDemo: (role: 'hr' | 'employee') => Promise<{ ok: boolean; error?: string }>;
  loginAs: (email: string) => void;
  logout: () => void;
  addUser: (employee: Employee) => void;
  updateCurrentUser: (patch: Partial<Employee>) => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      users: USERS,
      currentUser: null,
      token: null,
      hydrated: false,

      markHydrated: () => {
        // Keep the bare `token` key in sync for fetchWithAuth after restore.
        const token = get().token;
        if (token && typeof window !== 'undefined') {
          localStorage.setItem('token', token);
        }
        set({ hydrated: true });
      },

      login: async (email, password) => {
        try {
          const { token, user } = await fetchWithAuth<{ token: string; user: BackendUser }>(
            '/auth/login',
            {
              method: 'POST',
              body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
            },
          );
          if (typeof window !== 'undefined') {
            localStorage.setItem('token', token);
          }
          set({ currentUser: toEmployee(user), token });
          return { ok: true };
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Unable to sign in.';
          return { ok: false, error: message };
        }
      },

      loginDemo: async (role) => {
        try {
          const { token, user } = await fetchWithAuth<{ token: string; user: BackendUser }>(
            '/auth/demo-login',
            {
              method: 'POST',
              body: JSON.stringify({ role }),
            },
          );
          if (typeof window !== 'undefined') {
            localStorage.setItem('token', token);
          }
          set({ currentUser: toEmployee(user), token });
          return { ok: true };
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Unable to enter the demo workspace.';
          return { ok: false, error: message };
        }
      },

      loginAs: (email) => {
        const user = get().users.find((u) => u.email.toLowerCase() === email);
        if (user) set({ currentUser: user });
      },

      logout: () => {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token');
        }
        set({ currentUser: null, token: null });
      },

      addUser: (employee) => {
        set((state) => {
          if (state.users.some((u) => u.email.toLowerCase() === employee.email.toLowerCase())) {
            return { users: state.users.map((u) => (u.email.toLowerCase() === employee.email.toLowerCase() ? employee : u)) };
          }
          return { users: [...state.users, employee] };
        });
      },

      updateCurrentUser: (patch) => {
        const current = get().currentUser;
        if (!current) return;
        const updated = { ...current, ...patch };
        set({
          currentUser: updated,
          users: get().users.map((u) => (u.id === updated.id ? updated : u)),
        });
      },
    }),
    {
      name: 'pulsehr-auth-v1',
      storage: createJSONStorage(() => localStorage),
      skipHydration: true, // hydrated manually after mount to avoid SSR mismatch
      partialize: (state) => ({
        users: state.users,
        currentUser: state.currentUser,
        token: state.token,
      }),
    },
  ),
);

/** Restores the persisted session exactly once after mount, then flags the store as hydrated. */
let rehydrateStarted = false;

export function useAuthReady(): boolean {
  const hydrated = useAuthStore((s) => s.hydrated);

  useEffect(() => {
    if (!rehydrateStarted) {
      rehydrateStarted = true;
      Promise.resolve(useAuthStore.persist.rehydrate())
        .then(() => useAuthStore.getState().markHydrated())
        .catch(() => useAuthStore.getState().markHydrated());
    }
  }, []);

  return hydrated;
}

export function useCurrentUser(): Employee | null {
  return useAuthStore((s) => s.currentUser);
}

/** Convenience: full name of a user id, falling back to a friendly label. */
export function userName(users: Employee[], userId: string): string {
  const user = users.find((u) => u.id === userId);
  if (!user) return 'Unknown';
  return `${user.firstName} ${user.lastName}`;
}
