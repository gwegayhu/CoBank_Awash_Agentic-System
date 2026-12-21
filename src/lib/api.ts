let sessionToken: string | null = null;
let unauthorizedHandler: ((message: string) => void) | null = null;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function setApiToken(token: string | null) {
  sessionToken = token;
}

export function getApiToken(): string | null {
  return sessionToken;
}

export function setUnauthorizedHandler(handler: ((message: string) => void) | null) {
  unauthorizedHandler = handler;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const hadToken = Boolean(sessionToken);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data.error || `Request failed (${res.status})`;
    if (res.status === 401 && hadToken && !url.startsWith('/api/auth/')) {
      sessionToken = null;
      unauthorizedHandler?.(message);
    }
    throw new ApiError(message, res.status);
  }
  return data as T;
}
