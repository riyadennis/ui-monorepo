import type { RegisterInput, RegisteredUser, Token, UserProfile } from './types.ts';

export interface IdentityClientOptions {
  /** Base URL for the API. Defaults to `/api/identity` (Vite dev proxy / nginx). */
  baseUrl?: string;
  /** Override the fetch implementation (useful for tests). */
  fetch?: typeof fetch;
  /**
   * Called when an authenticated request (e.g. `me`) gets a 401, before the
   * error is thrown. Not called for `login` / `register`.
   */
  onUnauthorized?: () => void;
}

/** Thrown when the API responds with a non-2xx status. */
export class IdentityApiError extends Error {
  readonly status: number;
  /** identity-server's `error-code`, when the body carried one. */
  readonly code: string | undefined;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'IdentityApiError';
    this.status = status;
    this.code = code;
  }
}

/** Base64 of a UTF-8 string (`btoa` alone only handles Latin-1). */
function base64Utf8(value: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(value)) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/** Pull `message` (identity) or `error` (pbac-style) out of a JSON error body. */
function parseError(text: string): { message?: string; code?: string } {
  try {
    const body: unknown = JSON.parse(text);
    if (body && typeof body === 'object') {
      const b = body as Record<string, unknown>;
      const message =
        typeof b.message === 'string' && b.message
          ? b.message
          : typeof b.error === 'string' && b.error
            ? b.error
            : undefined;
      const code = typeof b['error-code'] === 'string' && b['error-code'] ? b['error-code'] : undefined;
      return { message, code };
    }
  } catch {
    // Not JSON: fall through to the raw text.
  }
  return {};
}

/** Thin, typed client for the identity-server REST API. */
export class IdentityClient {
  private readonly baseUrl: string;
  private readonly doFetch: typeof fetch;
  private readonly onUnauthorized: (() => void) | undefined;

  constructor(options: IdentityClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? '/api/identity').replace(/\/$/, '');
    this.doFetch = options.fetch ?? fetch.bind(globalThis);
    this.onUnauthorized = options.onUnauthorized;
  }

  /** `POST /login` with HTTP Basic credentials; returns the access token. */
  login(email: string, password: string): Promise<Token> {
    return this.request('POST', '/login', {
      headers: { Authorization: `Basic ${base64Utf8(`${email}:${password}`)}` },
    });
  }

  /** `POST /register`. Always creates a `user`-role account. */
  register(input: RegisterInput): Promise<RegisteredUser> {
    return this.request('POST', '/register', { body: input });
  }

  /** `GET /user/me`: the profile of the token's owner. */
  me(token: string): Promise<UserProfile> {
    return this.request('GET', '/user/me', {
      headers: { Authorization: `Bearer ${token}` },
      authenticated: true,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    opts: { headers?: Record<string, string>; body?: unknown; authenticated?: boolean } = {},
  ): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json', ...opts.headers };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

    const res = await this.doFetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });

    if (!res.ok) {
      if (res.status === 401 && opts.authenticated) this.onUnauthorized?.();
      const text = (await res.text().catch(() => '')).trim();
      const { message, code } = parseError(text);
      throw new IdentityApiError(
        res.status,
        message || text || `${method} ${path} failed (${res.status})`,
        code,
      );
    }

    if (res.status === 204) {
      return undefined as T;
    }
    return (await res.json()) as T;
  }
}
