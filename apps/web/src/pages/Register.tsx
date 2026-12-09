import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { IdentityApiError } from '@ui-monorepo/identity';
import { Button } from '@ui-monorepo/ui';
import { safeNext, useAuth } from '../auth';
import { errorText, field, form, input, label } from './authStyles';
import { colors } from '../theme';

export function Register() {
  const { status, register } = useAuth();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [company, setCompany] = useState('');
  const [postCode, setPostCode] = useState('');
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === 'authenticated') {
    return <Navigate to={next} replace />;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await register({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim().toLowerCase(),
        password,
        company: company.trim() || undefined,
        post_code: postCode.trim() || undefined,
        terms,
      });
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 style={{ fontSize: '2rem', marginTop: 0 }}>Create an account</h1>
      <p style={{ color: '#555' }}>
        New accounts get the <code>user</code> role: they can list, view and evaluate pbac policies.
      </p>

      <form onSubmit={onSubmit} style={form}>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <label style={{ ...field, flex: 1 }}>
            <span style={label}>First name</span>
            <input autoComplete="given-name" required value={firstName} onChange={(e) => setFirstName(e.target.value)} style={input} />
          </label>
          <label style={{ ...field, flex: 1 }}>
            <span style={label}>Last name</span>
            <input autoComplete="family-name" required value={lastName} onChange={(e) => setLastName(e.target.value)} style={input} />
          </label>
        </div>
        <label style={field}>
          <span style={label}>Email</span>
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} style={input} />
        </label>
        <label style={field}>
          <span style={label}>Password</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={input}
          />
        </label>
        <label style={field}>
          <span style={label}>Company <span style={{ color: '#888', fontWeight: 400 }}>(optional)</span></span>
          <input autoComplete="organization" value={company} onChange={(e) => setCompany(e.target.value)} style={input} />
        </label>
        <label style={field}>
          <span style={label}>Post code <span style={{ color: '#888', fontWeight: 400 }}>(optional)</span></span>
          <input autoComplete="postal-code" value={postCode} onChange={(e) => setPostCode(e.target.value)} style={input} />
        </label>
        <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: 14, color: '#333' }}>
          <input type="checkbox" required checked={terms} onChange={(e) => setTerms(e.target.checked)} />
          I accept the terms
        </label>

        {error && <p style={errorText}>{error}</p>}

        <div>
          <Button type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</Button>
        </div>
      </form>

      <p style={{ color: '#555', marginTop: '1.25rem' }}>
        Already have an account?{' '}
        <Link to={`/login?next=${encodeURIComponent(next)}`} style={{ color: colors.accent }}>
          Sign in
        </Link>
      </p>
    </div>
  );
}

function describeError(err: unknown): string {
  if (err instanceof IdentityApiError) return `Registration failed (${err.status}): ${err.message}`;
  if (err instanceof Error) return err.message;
  return String(err);
}
