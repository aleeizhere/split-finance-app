// Thin fetch wrapper around the Nest API (proxied by next.config.ts rewrites).
//
// - The access token lives only in memory.
// - The refresh token is an httpOnly cookie the browser sends to /auth/refresh.
// - A 401 triggers one refresh and one retry. Refreshes are single-flight: the
//   server rotates refresh tokens and treats reuse of an old one as theft, so
//   two parallel refreshes would log the user out everywhere.

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly messages: string[],
  ) {
    super(messages[0] ?? `Request failed (${status})`);
    this.name = "ApiError";
  }
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

type RequestOptions = {
  method?: Method;
  body?: unknown;
  /** send the bearer token and refresh it on 401 (default true) */
  auth?: boolean;
};

let accessToken: string | null = null;
let refreshInFlight: Promise<string> | null = null;
const unauthorizedListeners = new Set<() => void>();

export function setAccessToken(token: string | null) {
  accessToken = token;
}

/** For the voice socket, which can't go through api(). */
export function getAccessToken() {
  return accessToken;
}

/** Called when the session can't be recovered (refresh failed). */
export function onUnauthorized(listener: () => void) {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

async function toApiError(res: Response): Promise<ApiError> {
  let messages: string[] = [];
  try {
    // Nest errors: { statusCode, error, message: string | string[] }
    const data = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(data.message)) messages = data.message;
    else if (data.message) messages = [data.message];
  } catch {
    // empty or non-JSON body
  }
  if (messages.length === 0) {
    messages = [
      res.status >= 500
        ? "Something went wrong on our side. Please try again."
        : `Request failed (${res.status})`,
    ];
  }
  return new ApiError(res.status, messages);
}

async function send(path: string, { method = "GET", body, auth = true }: RequestOptions) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;

  try {
    return await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError(0, ["Can't reach the server. Check your connection."]);
  }
}

/** Gets a new access token from the refresh cookie (single-flight). */
export function refreshAccessToken(): Promise<string> {
  refreshInFlight ??= (async () => {
    try {
      const res = await send("/auth/refresh", { method: "POST", auth: false });
      if (!res.ok) throw await toApiError(res);
      const { accessToken: token } = (await res.json()) as { accessToken: string };
      setAccessToken(token);
      return token;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const auth = options.auth ?? true;
  let res = await send(path, options);

  if (res.status === 401 && auth) {
    try {
      await refreshAccessToken();
    } catch {
      setAccessToken(null);
      unauthorizedListeners.forEach((listener) => listener());
      throw await toApiError(res);
    }
    res = await send(path, options);
  }

  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
