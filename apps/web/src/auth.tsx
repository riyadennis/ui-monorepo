import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { IdentityApiError, IdentityClient } from '@ui-monorepo/identity';
import type { RegisterInput, Role, UserProfile } from '@ui-monorepo/identity';

const TOKEN_KEY = 'ui-monorepo.auth.token';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export interface AuthContextValue {
  status: AuthStatus;
  token: string | null;
  user: UserProfile | null;
  isAdmin: boolean;
  login(email: string, password: string): Promise<void>;
  /** Registers a new account, then signs in with the same credentials. */
  register(input: RegisterInput): Promise<void>;
  logout(): void;
  /** Stable getter for API clients (always returns the latest token). */
  getToken(): string | null;
  /** Stable 401 handler: logs out and sends the user to /login?next=<current path>. */
  handleUnauthorized(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function storeToken(token: string | null) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // sessionStorage unavailable (e.g. privacy mode): auth lasts for this page load only.
  }
}

/** Decode the JWT payload without verifying it (display/fallback only; servers verify). */
function decodeClaims(token: string): Record<string, unknown> | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function isExpired(token: string): boolean {
  const exp = decodeClaims(token)?.exp;
  return typeof exp === 'number' && exp * 1000 <= Date.now();
}

/** Profile from the token's claims, used only if /user/me is unreachable. */
function profileFromClaims(token: string): UserProfile | null {
  const c = decodeClaims(token);
  if (!c || typeof c.sub !== 'string' || typeof c.email !== 'string') return null;
  return {
    id: c.sub,
    email: c.email,
    first_name: '',
    last_name: '',
    role: (c.role === 'admin' ? 'admin' : 'user') as Role,
  };
}

/** Only allow same-site relative paths as post-login destinations. */
export function safeNext(next: string | null | undefined, fallback = '/'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next;
}

export function loginPath(next: string): string {
  return `/login?next=${encodeURIComponent(next)}`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [token, setToken] = useState<string | null>(() => {
    const t = readStoredToken();
    if (t && isExpired(t)) {
      storeToken(null);
      return null;
    }
    return t;
  });
  const [user, setUser] = useState<UserProfile | null>(null);

  const tokenRef = useRef(token);
  tokenRef.current = token;
  const locationRef = useRef(location);
  locationRef.current = location;

  const logout = useCallback(() => {
    storeToken(null);
    tokenRef.current = null;
    setToken(null);
    setUser(null);
  }, []);

  const handleUnauthorized = useCallback(() => {
    logout();
    const { pathname, search } = locationRef.current;
    if (pathname === '/login' || pathname === '/register') return;
    navigate(loginPath(pathname + search), { replace: true });
  }, [logout, navigate]);

  const getToken = useCallback(() => tokenRef.current, []);

  // A 401 from identity (only /user/me is authenticated) just clears the session:
  // on a protected page <RequireAuth> then redirects to /login?next=..., while a
  // public page (blog, Rego playground) stays put instead of bouncing to login.
  const identity = useMemo(() => new IdentityClient({ onUnauthorized: logout }), [logout]);

  // Restore the profile for a token found in sessionStorage.
  useEffect(() => {
    if (!token || user) return;
    let cancelled = false;
    identity.me(token).then(
      (profile) => {
        if (!cancelled) setUser(profile);
      },
      (err: unknown) => {
        if (cancelled) return;
        if (err instanceof IdentityApiError && err.status === 401) return; // onUnauthorized already logged out
        // identity-server unreachable: fall back to the token's own claims.
        const fallback = profileFromClaims(token);
        if (fallback) setUser(fallback);
        else logout();
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token, user, identity, logout]);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await identity.login(email, password);
      const accessToken = result.access_token;
      if (!accessToken) throw new Error('Login response did not include an access token.');
      const profile = await identity.me(accessToken);
      storeToken(accessToken);
      tokenRef.current = accessToken;
      setToken(accessToken);
      setUser(profile);
    },
    [identity],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      await identity.register(input);
      try {
        await login(input.email, input.password);
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err);
        throw new Error(`Account created, but signing in failed: ${detail}. Try signing in.`);
      }
    },
    [identity, login],
  );

  const status: AuthStatus = !token ? 'anonymous' : user ? 'authenticated' : 'loading';

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      token,
      user,
      isAdmin: user?.role === 'admin',
      login,
      register,
      logout,
      getToken,
      handleUnauthorized,
    }),
    [status, token, user, login, register, logout, getToken, handleUnauthorized],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>.');
  return ctx;
}
