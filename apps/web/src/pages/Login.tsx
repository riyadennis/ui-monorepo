import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { IdentityApiError } from '@ui-monorepo/identity';
import { Button } from '@ui-monorepo/ui';
import { safeNext, useAuth } from '../auth';
import { errorText, field, form, input, label } from './authStyles';
import { colors } from '../theme';

export function Login() {
  const { status, login } = useAuth();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Signed in (already, or just now): continue to where the user was going.
  if (status === 'authenticated') {
    return <Navigate to={next} replace />;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email.trim().toLowerCase(), password);
    } catch (err) {
      setError(describeLoginError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 style={{ fontSize: '2rem', marginTop: 0 }}>Sign in</h1>
      <p style={{ color: '#555' }}>Sign in to use the pbac policy playground.</p>

      <form onSubmit={onSubmit} style={form}>
        <label style={field}>
          <span style={label}>Email</span>
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={input}
          />
        </label>
        <label style={field}>
          <span style={label}>Password</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={input}
          />
        </label>

        {error && <p style={errorText}>{error}</p>}

        <div>
          <Button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
        </div>
      </form>

      <p style={{ color: '#555', marginTop: '1.25rem' }}>
        No account?{' '}
        <Link to={`/register?next=${encodeURIComponent(next)}`} style={{ color: colors.accent }}>
          Create one
        </Link>
      </p>
    </div>
  );
}

function describeLoginError(err: unknown): string {
  if (err instanceof IdentityApiError) {
    if (err.status === 400 || err.status === 401) return `Sign-in failed: ${err.message}`;
    return `Sign-in failed (${err.status}): ${err.message}`;
  }
  if (err instanceof Error) return err.message;
  return String(err);
}
