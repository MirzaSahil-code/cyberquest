// Keep the session token across page refreshes in this browser tab.
// sessionStorage is cleared when the tab/browser session ends.
function readStoredAuthToken(): string | null {
  try {
    return window.sessionStorage.getItem('cyberquest_auth_token');
  } catch {
    return null;
  }
}

let memoryAuthToken: string | null = readStoredAuthToken();

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token;
  try {
    if (token) {
      window.sessionStorage.setItem('cyberquest_auth_token', token);
    } else {
      window.sessionStorage.removeItem('cyberquest_auth_token');
    }
  } catch {
    // The in-memory session still works if browser storage is unavailable.
  }
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryAuthToken) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      // Prevent an HTML fallback page from being mistaken for a successful API response.
      throw new Error(
        `The server returned a non-JSON response for ${path}. The CyberQuest API backend may not be deployed or connected.`,
      );
    }
  }

  if (!res.ok) {
    const errMsg = typeof data.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }

  return data as T;
}
