export interface IngestionClientOptions {
  /** Base URL for the GraphQL endpoint. Defaults to `/api/ingestion/graphql` (Vite dev proxy / nginx). */
  baseUrl?: string;
  /** Override the fetch implementation (useful for tests). */
  fetch?: typeof fetch;
  /**
   * Returns the current access token. When it returns a non-empty string, the
   * request carries `Authorization: Bearer <token>` — the service authenticates
   * every call against the identity-server before the resolver runs.
   */
  getToken?: () => string | null | undefined;
  /** Called on a 401 response, before the `IngestionApiError` is thrown. */
  onUnauthorized?: () => void;
}

/** Thrown when the upload fails — either an HTTP error or a GraphQL error. */
export class IngestionApiError extends Error {
  constructor(
    /** HTTP status, or 0 when the request failed at the GraphQL layer (HTTP 200 with `errors`). */
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'IngestionApiError';
  }
}

// The `singleUpload` mutation. The `Upload` scalar can't be expressed as JSON,
// so the request is sent per the graphql-multipart-request-spec (see below).
const UPLOAD_MUTATION = 'mutation SingleUpload($file: Upload!) { singleUpload(file: $file) }';

interface GraphQLResponse {
  data?: { singleUpload?: string } | null;
  errors?: { message: string }[];
}

/**
 * Thin client for the ingestion-service GraphQL API. The only operation is a
 * single-file upload; it returns the object name the file was stored under.
 */
export class IngestionClient {
  private readonly baseUrl: string;
  private readonly doFetch: typeof fetch;
  private readonly getToken: (() => string | null | undefined) | undefined;
  private readonly onUnauthorized: (() => void) | undefined;

  constructor(options: IngestionClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? '/api/ingestion/graphql').replace(/\/$/, '');
    this.doFetch = options.fetch ?? fetch.bind(globalThis);
    this.getToken = options.getToken;
    this.onUnauthorized = options.onUnauthorized;
  }

  /**
   * Uploads a single file and resolves to the generated object name. Builds the
   * three-part multipart body the `Upload` scalar requires:
   *   - `operations`: the query + variables, with the file slot left `null`
   *   - `map`: binds the file part "0" to `variables.file`
   *   - `0`: the file bytes themselves
   * The browser sets the multipart `Content-Type` (with boundary) itself, so we
   * must not set it — only the Authorization header is added by hand.
   */
  async singleUpload(file: File): Promise<string> {
    const form = new FormData();
    form.append('operations', JSON.stringify({ query: UPLOAD_MUTATION, variables: { file: null } }));
    form.append('map', JSON.stringify({ '0': ['variables.file'] }));
    form.append('0', file, file.name);

    const headers: Record<string, string> = {};
    const token = this.getToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await this.doFetch(this.baseUrl, { method: 'POST', headers, body: form });

    // Auth runs in middleware before the resolver, so a missing/invalid token is
    // a real HTTP 401 (plain-text body) rather than a GraphQL error.
    if (res.status === 401) {
      this.onUnauthorized?.();
      const detail = (await res.text().catch(() => '')).trim();
      throw new IngestionApiError(401, detail || 'Unauthorized');
    }
    if (!res.ok) {
      const detail = (await res.text().catch(() => '')).trim();
      throw new IngestionApiError(res.status, detail || `upload failed (${res.status})`);
    }

    // Resolver-level failures (bad content type, too large) come back as HTTP 200
    // with a GraphQL `errors` array.
    const body = (await res.json()) as GraphQLResponse;
    if (body.errors?.length) {
      throw new IngestionApiError(0, body.errors.map((e) => e.message).join('; '));
    }
    const objectName = body.data?.singleUpload;
    if (!objectName) {
      throw new IngestionApiError(0, 'upload succeeded but no object name was returned');
    }
    return objectName;
  }
}
