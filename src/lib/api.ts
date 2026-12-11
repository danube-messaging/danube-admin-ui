declare global {
  interface Window {
    __DANUBE_CONFIG__?: {
      VITE_GATEWAY_BASE_URL?: string;
    };
  }
}

const runtimeGatewayUrl =
  typeof window !== 'undefined' ? window.__DANUBE_CONFIG__?.VITE_GATEWAY_BASE_URL?.trim() : '';

export const GATEWAY_BASE_URL =
  runtimeGatewayUrl || import.meta.env.VITE_GATEWAY_BASE_URL || 'http://localhost:8080';

const TOKEN_STORAGE_KEY = 'danube_admin_token';

export const getAuthToken = (): string => {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
};

export const setAuthToken = (token: string): void => {
  try {
    const trimmed = token.trim();
    if (trimmed) {
      localStorage.setItem(TOKEN_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
};

export const clearAuthToken = (): void => {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
};

function buildHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const token = getAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function parseErrorMessage(response: Response): Promise<string> {
  let message = `HTTP error! Status: ${response.status}`;
  try {
    const errorData = (await response.json()) as { error?: string; message?: string };
    if (errorData?.error) {
      message = errorData.error;
    } else if (errorData?.message) {
      message = errorData.message;
    }
  } catch {
    // Fallback if response is not JSON
  }
  return message;
}

export const fetcher = async <T>(url: string, signal?: AbortSignal): Promise<T> => {
  const response = await fetch(`${GATEWAY_BASE_URL}${url}`, {
    headers: buildHeaders(),
    signal,
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as T;
};

export const postJson = async <TResp, TBody = unknown>(url: string, body: TBody): Promise<TResp> => {
  const response = await fetch(`${GATEWAY_BASE_URL}${url}`, {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as TResp;
};
