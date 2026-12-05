import type {
  CreatePolicyRequest,
  EvaluateRequest,
  EvaluateResponse,
  Policy,
  UpdatePolicyRequest,
} from './types.ts';

export interface PbacClientOptions {
  /** Base URL for the API. Defaults to `/api/pbac` (Vite dev proxy / nginx). */
  baseUrl?: string;
  /** Override the fetch implementation (useful for tests). */
  fetch?: typeof fetch;
  /**
   * Returns the current access token. When it returns a non-empty string, every
   * request carries `Authorization: Bearer <token>`.
   */
  getToken?: () => string | null | undefined;
  /** Called on a 401 response, before the `PbacApiError` is thrown. */
  onUnauthorized?: () => void;
}

/** Thrown when the API responds with a non-2xx status. */
export class PbacApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'PbacApiError';
  }
}

/** Use the `error` (or `message`) field of a JSON error body, else the raw text. */
function errorDetail(text: string): string {
  try {
    const body: unknown = JSON.parse(text);
    if (body && typeof body === 'object') {
      const b = body as Record<string, unknown>;
      if (typeof b.error === 'string' && b.error) return b.error;
      if (typeof b.message === 'string' && b.message) return b.message;
    }
  } catch {
    // Not JSON: keep the raw text.
  }
  return text;
}

/** Thin, typed client for the pbac policy REST API. */
export class PbacClient {
  private readonly baseUrl: string;
  private readonly doFetch: typeof fetch;
  private readonly getToken: (() => string | null | undefined) | undefined;
  private readonly onUnauthorized: (() => void) | undefined;

  constructor(options: PbacClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? '/api/pbac').replace(/\/$/, '');
    this.doFetch = options.fetch ?? fetch.bind(globalThis);
    this.getToken = options.getToken;
    this.onUnauthorized = options.onUnauthorized;
  }

  listPolicies(): Promise<Policy[]> {
    return this.request('GET', '/policies');
  }

  getPolicy(id: string): Promise<Policy> {
    return this.request('GET', `/policies/${encodeURIComponent(id)}`);
  }

  createPolicy(body: CreatePolicyRequest): Promise<Policy> {
    return this.request('POST', '/policies', body);
  }

  updatePolicy(id: string, body: UpdatePolicyRequest): Promise<Policy> {
    return this.request('PUT', `/policies/${encodeURIComponent(id)}`, body);
  }

  async deletePolicy(id: string): Promise<void> {
    await this.request('DELETE', `/policies/${encodeURIComponent(id)}`);
  }

  evaluate(id: string, body: EvaluateRequest): Promise<EvaluateResponse> {
    return this.request('POST', `/policies/${encodeURIComponent(id)}/evaluate`, body);
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = this.getToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await this.doFetch(`${this.baseUrl}${path}`, {
      method,
      headers: Object.keys(headers).length > 0 ? headers : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      if (res.status === 401) this.onUnauthorized?.();
      const detail = errorDetail((await res.text().catch(() => '')).trim());
      throw new PbacApiError(res.status, detail || `${method} ${path} failed (${res.status})`);
    }

    // 204 No Content (e.g. DELETE) has no body to parse.
    if (res.status === 204) {
      return undefined as T;
    }
    return (await res.json()) as T;
  }
}
