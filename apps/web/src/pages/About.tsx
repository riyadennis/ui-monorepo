import { experience, profile, skills } from '../content';
import { colors, font, fontSize, radii } from '../theme';

export function About() {
  return (
    <div>
      <h1 style={{ fontSize: fontSize.h1, marginTop: 0 }}>About</h1>
      <p style={{ fontSize: fontSize.lead, lineHeight: 1.7, color: colors.body }}>{profile.bio}</p>

      <h2 style={{ fontSize: fontSize.h2, marginTop: '2rem' }}>Skills</h2>
      <ul style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', padding: 0, listStyle: 'none' }}>
        {skills.map((s) => (
          <li key={s} style={tag}>{s}</li>
        ))}
      </ul>

      <h2 style={{ fontSize: fontSize.h2, marginTop: '2rem' }}>Experience</h2>
      <div style={{ display: 'grid', gap: '1.25rem' }}>
        {experience.map((e) => (
          <div key={`${e.company}-${e.period}`} style={{ borderLeft: `2px solid ${colors.accent}`, paddingLeft: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3 style={{ margin: 0, fontSize: fontSize.lead }}>{e.role} · {e.company}</h3>
              <span style={{ color: colors.faint, fontSize: fontSize.small, fontFamily: font.mono }}>{e.period}</span>
            </div>
            <p style={{ margin: '0.4rem 0 0', color: colors.bodyMuted, lineHeight: 1.6 }}>{e.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

const tag: React.CSSProperties = {
  background: colors.accentSoft,
  color: colors.accentSoftText,
  padding: '0.3rem 0.7rem',
  borderRadius: radii.pill,
  fontSize: fontSize.xs,
  fontWeight: 600,
};
