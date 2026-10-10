'use client';

import { useEffect, useState } from 'react';

/**
 * Simulates the initial async load of portal data so skeleton
 * placeholders render before live content mounts. Replace with the
 * real data-layer `loading` flag once API-backed fetching lands.
 */
export function usePortalLoading(delay = 400): boolean {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const id = window.setTimeout(() => setLoading(false), delay);
    return () => window.clearTimeout(id);
  }, [delay]);

  return loading;
}
