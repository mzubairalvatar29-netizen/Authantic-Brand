export class ApiError extends Error {
  status: number;
  code?: string;
  retryAfterSec?: number;

  constructor(message: string, status: number, extra?: { code?: string; retryAfterSec?: number }) {
    super(message);
    this.status = status;
    this.code = extra?.code;
    this.retryAfterSec = extra?.retryAfterSec;
  }
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit & { adminToken?: string } = {},
): Promise<T> {
  const { adminToken, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders);

  if (!headers.has('Content-Type') && rest.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');

  if (adminToken) {
    headers.set('Authorization', `Bearer ${adminToken}`);
  }

  const response = await fetch(url, {
    ...rest,
    headers,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      `Permintaan gagal dengan status ${response.status}.`;
    throw new ApiError(message, response.status, {
      code: data?.code,
      retryAfterSec: data?.retryAfterSec,
    });
  }

  return data as T;
}
