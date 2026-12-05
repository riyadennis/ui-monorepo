/**
 * TypeScript mirror of the identity-server REST API models
 * (see business/store/connection.go, business/store/store.go and foundation/response.go).
 */

/** Roles issued by identity-server. `register` always creates `user`. */
export type Role = 'admin' | 'user';

/** `POST /login` response (Go `store.Token`). */
export interface Token {
  status: number;
  /** The RS256 JWT to send as `Authorization: Bearer <access_token>`. */
  access_token: string;
  token_type: string;
  expiry: string;
  /** Unix expiry time, as a string. */
  token_ttl: string;
  last_refresh: string;
}

/** `GET /user/me` response: the signed-in user's profile. */
export interface UserProfile {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: Role;
}

/** `POST /register` request body. */
export interface RegisterInput {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  company?: string;
  post_code?: string;
  /** Must be `true`; the server rejects registrations without accepted terms. */
  terms: boolean;
}

/** `POST /register` response: the stored user (password masked). */
export interface RegisteredUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  company?: string;
  post_code?: string;
  role?: Role;
  active?: boolean;
  created_at?: string;
  updated_at?: string;
}

/** Error body written by identity-server's `foundation.ErrorResponse`. */
export interface ErrorResponse {
  status: number;
  message: string;
  'error-code': string;
}
