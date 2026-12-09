import { Link } from 'react-router-dom';
import { profile } from '../content';
import { colors, fontSize, radii } from '../theme';

export function Home() {
  return (
    <section style={hero}>
      <p style={{ color: colors.accent, fontWeight: 600, margin: 0 }}>{profile.tagline}</p>
      <h1 style={{ fontSize: fontSize.display, margin: '0.5rem 0 1rem', lineHeight: 1.1 }}>{profile.name}</h1>
      <p style={{ fontSize: fontSize.lead, lineHeight: 1.7, color: colors.body }}>{profile.bio}</p>
      <div style={{ display: 'flex', gap: '1rem', marginTop: '1.25rem', flexWrap: 'wrap' }}>
        <Link to="/about" style={cta}>About me →</Link>
        <Link to="/projects" style={ctaSecondary}>View projects</Link>
      </div>
    </section>
  );
}

// Centre the hero in the available space so it isn't top-heavy on tall viewports.
const hero: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  minHeight: '60vh',
};

const cta: React.CSSProperties = {
  background: colors.accentSolid,
  color: colors.onAccent,
  padding: '0.6rem 1.15rem',
  borderRadius: radii.sm,
  textDecoration: 'none',
  fontWeight: 600,
};

const ctaSecondary: React.CSSProperties = {
  color: colors.accent,
  padding: '0.55rem 1.1rem',
  borderRadius: radii.sm,
  textDecoration: 'none',
  fontWeight: 600,
  border: `1px solid ${colors.accent}`,
};
