import { Link } from 'react-router-dom';
import { projects } from '../content';
import { colors, fontSize, radii } from '../theme';

export function Projects() {
  return (
    <div>
      <h1 style={{ fontSize: fontSize.h1, marginTop: 0 }}>Projects</h1>
      <div style={{ display: 'grid', gap: '1rem' }}>
        {projects.map((p) => (
          <div key={p.title} style={card}>
            <h2 style={{ margin: '0 0 0.4rem', fontSize: fontSize.cardTitle }}>{p.title}</h2>
            <p style={{ margin: '0 0 0.75rem', color: colors.bodyMuted, lineHeight: 1.6 }}>{p.description}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.75rem' }}>
              {p.tech.map((t) => (
                <span key={t} style={tag}>{t}</span>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              {p.demo && <Link to={p.demo} style={link}>Try it →</Link>}
              {p.href && <a href={p.href} target="_blank" rel="noreferrer" style={link}>Source</a>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const card: React.CSSProperties = {
  background: colors.surface,
  border: `1px solid ${colors.border}`,
  borderRadius: radii.lg,
  padding: '1.4rem',
};

const tag: React.CSSProperties = {
  background: colors.chip,
  color: colors.chipText,
  padding: '0.2rem 0.6rem',
  borderRadius: radii.pill,
  fontSize: fontSize.xxs,
  fontWeight: 600,
};

const link: React.CSSProperties = { color: colors.accent, textDecoration: 'none', fontWeight: 600 };
