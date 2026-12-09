import { Link } from 'react-router-dom';
import { colors, fontSize, radii } from '../theme';

const tools: { to: string; title: string; description: string; hint?: string }[] = [
  {
    to: '/playground/rego',
    title: 'Rego generator',
    description: 'Build idiomatic Rego v1 policy source from allow/deny conditions.',
  },
  {
    to: '/playground/pbac',
    title: 'pbac policy API',
    description: 'Create, list, evaluate, and delete policies against the pbac REST API.',
    hint: 'Sign-in required. Admins can create, update and delete; users can list, view and evaluate.',
  },
];

export function Playground() {
  return (
    <div>
      <h1 style={{ fontSize: fontSize.h1, marginTop: 0 }}>Playground</h1>
      <p style={{ color: colors.muted }}>Interactive demos built on this monorepo's packages.</p>
      <div style={{ display: 'grid', gap: '1rem' }}>
        {tools.map((t) => (
          <Link key={t.to} to={t.to} style={card}>
            <h2 style={{ margin: '0 0 0.4rem', fontSize: fontSize.cardTitle, color: colors.ink }}>{t.title} →</h2>
            <p style={{ margin: 0, color: colors.muted, lineHeight: 1.6 }}>{t.description}</p>
            {t.hint && <p style={hint}>{t.hint}</p>}
          </Link>
        ))}
      </div>
    </div>
  );
}

const hint: React.CSSProperties = { margin: '0.5rem 0 0', color: colors.faint, fontSize: fontSize.xs };

const card: React.CSSProperties = {
  background: colors.surface,
  border: `1px solid ${colors.border}`,
  borderRadius: radii.lg,
  padding: '1.4rem',
  textDecoration: 'none',
};
