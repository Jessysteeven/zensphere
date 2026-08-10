import { useEffect } from 'react';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Employee, Role } from '@/lib/portal';
import { pickAvatarColor, dstr } from '@/lib/portal';
import { fetchWithAuth } from '@/lib/api';
import { USERS } from '@/mockData/users';

/** User payload returned by the backend (POST /auth/login). */
interface BackendProfile {
  firstName: string;
  lastName: string;
  department: string;
  designation: string;
  joiningDate?: string | null;
  phone?: string | null;
  region?: string | null;
}

interface BackendUser {
  id: string;
  email: string;
  role: 'ADMIN' | 'HR' | 'EMPLOYEE';
  profile: BackendProfile;
}

/** Maps a backend user onto the portal's Employee shape. */
function toEmployee(user: BackendUser): Employee {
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
  };
}

export interface AddEmployeeInput {
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  department: string;
  designation: string;
  phone?: string;
}

interface AuthStore {
  users: Employee[];
  currentUser: Employee | null;
  token: string | null;
  /** True once the persisted session has been restored on the client. */
  hydrated: boolean;
  markHydrated: () => void;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginAs: (email: string) => void;
  logout: () => void;
  addEmployee: (input: AddEmployeeInput) => Employee;
}

function nextEmployeeId(users: Employee[]): string {
  const max = users.reduce((acc, u) => {
    const n = parseInt(u.employeeId.replace('EMP', ''), 10);
    return Number.isNaN(n) ? acc : Math.max(acc, n);
  }, 100);
  return `EMP${String(max + 1).padStart(4, '0')}`;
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

      addEmployee: (input) => {
        const id = nextEmployeeId(get().users);
        const employee: Employee = {
          id,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          email: input.email.trim(),
          role: input.role,
          designation: input.designation,
          department: input.department,
          employeeId: id,
          location: 'Hyderabad - India',
          joinedOn: dstr(new Date()),
          phone: input.phone?.trim() || '—',
          avatarColor: pickAvatarColor(input.email.trim()),
        };
        set((state) => ({ users: [...state.users, employee] }));
        return employee;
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
