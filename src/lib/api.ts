const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000/api';

/** Error thrown for any failed API request (network error, 4xx/5xx, invalid envelope). */
export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  error?: { code?: string; message?: string; details?: unknown };
}

/**
 * Universal fetch wrapper for the PulseHR backend.
 * Injects the JWT from localStorage, parses the `{ success, data, error }`
 * envelope, and returns `data` — throwing an ApiError with a readable
 * message when the request fails.
 */
export async function fetchWithAuth<T = unknown>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
  } catch {
    throw new ApiError('Could not reach the server. Make sure the API is running.', 0);
  }

  let envelope: ApiEnvelope<T>;
  try {
    envelope = (await response.json()) as ApiEnvelope<T>;
  } catch {
    throw new ApiError('The server returned an unexpected response.', response.status);
  }

  if (!response.ok || !envelope.success) {
    throw new ApiError(
      envelope.error?.message || 'An error occurred while contacting the server.',
      response.status,
      envelope.error?.code,
    );
  }

  return envelope.data;
}
