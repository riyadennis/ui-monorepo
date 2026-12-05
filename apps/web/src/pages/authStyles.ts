/** Shared inline styles for the Login and Register pages. */

export const form: React.CSSProperties = { display: 'grid', gap: '0.9rem', maxWidth: 380 };

export const field: React.CSSProperties = { display: 'grid', gap: '0.3rem' };

export const label: React.CSSProperties = { fontSize: 14, fontWeight: 600, color: '#333' };

export const input: React.CSSProperties = {
  padding: '0.5rem 0.7rem',
  borderRadius: 6,
  border: '1px solid #ccc',
  fontSize: 15,
};

export const errorText: React.CSSProperties = { color: '#c0392b', margin: 0 };
