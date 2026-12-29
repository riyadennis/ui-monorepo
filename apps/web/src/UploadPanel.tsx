import { useMemo, useRef, useState } from 'react';
import { IngestionApiError, IngestionClient } from '@ui-monorepo/ingestion';
import { Button } from '@ui-monorepo/ui';
import { useAuth } from './auth';
import { colors, font, fontSize, radii } from './theme';

// Mirrors the ingestion-service's allowed set and 100 MB cap so we fail fast
// with a friendly message instead of a round-trip that the resolver rejects.
const ACCEPTED = ['image/jpeg', 'image/png', 'application/pdf'];
const MAX_BYTES = 100 * 1024 * 1024;

function describeError(err: unknown): string {
  if (err instanceof IngestionApiError) return err.status ? `${err.status}: ${err.message}` : err.message;
  if (err instanceof Error) return err.message;
  return String(err);
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UploadPanel() {
  const { getToken, handleUnauthorized } = useAuth();
  // One client for this panel; every call carries the bearer token and a 401
  // logs out + redirects to /login?next=... (same pattern as PbacPanel).
  const client = useMemo(
    () => new IngestionClient({ getToken, onUnauthorized: handleUnauthorized }),
    [getToken, handleUnauthorized],
  );

  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<'idle' | 'uploading'>('idle');
  const [objectName, setObjectName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function selectFile(next: File | null) {
    setObjectName(null);
    setError(null);
    if (next && !ACCEPTED.includes(next.type)) {
      setFile(null);
      setError(`Unsupported type "${next.type || 'unknown'}". Allowed: JPEG, PNG, PDF.`);
      return;
    }
    if (next && next.size > MAX_BYTES) {
      setFile(null);
      setError(`File is ${formatSize(next.size)}; the limit is 100 MB.`);
      return;
    }
    setFile(next);
  }

  async function submit() {
    if (!file || status === 'uploading') return;
    setStatus('uploading');
    setObjectName(null);
    setError(null);
    try {
      const name = await client.singleUpload(file);
      setObjectName(name);
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
    } catch (err) {
      setError(describeError(err));
    } finally {
      setStatus('idle');
    }
  }

  return (
    <section style={{ maxWidth: 560 }}>
      <h1 style={{ fontSize: fontSize.h1, marginTop: 0 }}>Upload a file</h1>
      <p style={{ color: colors.muted, lineHeight: 1.6 }}>
        Sends a file to the{' '}
        <a href="https://github.com/riyadennis/ingestion-service" target="_blank" rel="noreferrer" style={{ color: colors.accent }}>
          ingestion-service
        </a>{' '}
        via its GraphQL <code>singleUpload</code> mutation, which stores it in object storage and
        returns the generated object name. JPEG, PNG or PDF, up to 100&nbsp;MB.
      </p>

      <label
        htmlFor="upload-file"
        style={{
          display: 'block',
          border: `1px dashed ${colors.border}`,
          borderRadius: radii.md,
          padding: '1.4rem',
          background: colors.surface,
          cursor: 'pointer',
          color: colors.body,
        }}
      >
        <input
          id="upload-file"
          ref={inputRef}
          type="file"
          accept={ACCEPTED.join(',')}
          onChange={(e) => selectFile(e.target.files?.[0] ?? null)}
          style={{ display: 'block', marginBottom: file ? '0.75rem' : 0 }}
        />
        {file && (
          <span style={{ fontFamily: font.mono, fontSize: fontSize.small }}>
            {file.name} · {formatSize(file.size)}
          </span>
        )}
      </label>

      <div style={{ marginTop: '1rem' }}>
        <Button onClick={submit} disabled={!file || status === 'uploading'}>
          {status === 'uploading' ? 'Uploading…' : 'Upload'}
        </Button>
      </div>

      {objectName && (
        <div
          style={{
            marginTop: '1.25rem',
            padding: '0.9rem 1rem',
            borderRadius: radii.md,
            background: colors.accentSoft,
            color: colors.accentSoftText,
          }}
        >
          <strong>Uploaded.</strong> Stored as{' '}
          <code style={{ fontFamily: font.mono }}>{objectName}</code>
        </div>
      )}

      {error && (
        <p style={{ marginTop: '1.25rem', color: '#c0392b', fontSize: fontSize.small }} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
