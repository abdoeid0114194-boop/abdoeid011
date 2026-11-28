// Session token is held strictly in JS memory (never localStorage or sessionStorage)
let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      'تعذر الاتصال بالخادم حاليًا. تحقق من اتصالك وأعد المحاولة.',
      0,
      'NETWORK_ERROR'
    );
  }

  const rawText = await res.text();
  let data: Record<string, unknown> | null = null;
  if (rawText.trim()) {
    try {
      data = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const errMsg =
      (data && typeof data.error === 'string' && data.error) ||
      `تعذر إتمام الطلب من الخادم (${res.status}).`;
    const errCode = data && typeof data.code === 'string' ? data.code : undefined;
    throw new ApiError(errMsg, res.status, errCode);
  }

  if (!data) {
    throw new ApiError(
      'استجابة الخادم غير متوقعة (ليست بيانات JSON صالحة). يرجى إعادة المحاولة أو تحديث الجلسة.',
      res.status || 502,
      'INVALID_JSON_RESPONSE'
    );
  }

  return data as T;
}
