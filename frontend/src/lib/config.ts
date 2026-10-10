/**
 * Runtime configuration for the ZenSphere frontend.
 *
 * The API (REST) and signaling (WebSocket) share one backend server. By
 * default both endpoints are derived from the origin the browser used to
 * load the app (so a phone on the same LAN as <laptop-ip>:3200 automatically
 * talks to <laptop-ip>:4000), with explicit overrides available via env vars.
 */

export interface BackendConfig {
  apiBaseUrl: string;
  wsUrl: string;
}

const envApiBase = process.env.NEXT_PUBLIC_API_BASE_URL;
const envWsUrl = process.env.NEXT_PUBLIC_WS_URL;

function toWsBaseUrl(apiBase: string): string {
  return apiBase.replace(/^https?:\/\//, (m) => (m === 'https://' ? 'wss://' : 'ws://')).replace(/\/api\/?$/, '');
}

function resolveServerEnv(): BackendConfig | null {
  if (envApiBase || envWsUrl) {
    const apiBase = envApiBase || '';
    const wsUrl = envWsUrl || (envApiBase ? toWsBaseUrl(envApiBase) : 'ws://localhost:4000');
    return { apiBaseUrl: apiBase, wsUrl };
  }
  return null;
}

function resolveSameHost(): BackendConfig {
  if (typeof window === 'undefined') {
    return { apiBaseUrl: 'http://localhost:4000/api', wsUrl: 'ws://localhost:4000' };
  }
  const secure = window.location.protocol === 'https:';
  const host = window.location.hostname;
  const apiPort = process.env.NEXT_PUBLIC_API_PORT || '4000';
  const apiProto = secure ? 'https' : 'http';
  const wsProto = secure ? 'wss' : 'ws';
  return {
    apiBaseUrl: `${apiProto}://${host}:${apiPort}/api`,
    wsUrl: `${wsProto}://${host}:${apiPort}`,
  };
}

let cached: BackendConfig | null = null;
function getConfig(): BackendConfig {
  if (!cached) {
    cached = resolveServerEnv() ?? resolveSameHost();
  }
  return cached;
}

export const API_BASE_URL = getConfig().apiBaseUrl;
export const WS_URL = getConfig().wsUrl;