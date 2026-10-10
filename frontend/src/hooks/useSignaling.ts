'use client';

import { useEffect, useMemo, useState } from 'react';
import { signaling } from '@/lib/signaling';
import { useAuthStore } from '@/store/portal/useAuthStore';

/**
 * Connects the signaling socket while a user is authenticated and exposes
 * the current set of online users.
 */
export function useSignaling() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const authenticated = Boolean(currentUser);

  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);

  useEffect(() => {
    if (!authenticated) {
      signaling.disconnect();
      setOnlineUserIds([]);
      return;
    }

    const unsubscribe = signaling.on((msg) => {
      if (msg.type === 'users:online') {
        setOnlineUserIds(msg.userIds);
      }
    });

    signaling.connect();

    return () => {
      unsubscribe();
    };
  }, [authenticated]);

  const onlineSet = useMemo(() => new Set(onlineUserIds), [onlineUserIds]);

  return {
    isOnline: (userId: string) => onlineSet.has(userId),
    onlineUserIds: onlineSet,
  };
}
