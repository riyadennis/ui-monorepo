// Design tokens for the site. The app styles with inline `React.CSSProperties`
// (see CLAUDE.md), so the "theme" is a set of typed constants rather than CSS
// variables — one source of truth for colour, type scale, and radii.

export const colors = {
  accent: '#4f46e5', // brand indigo — AA on white (~6.3:1)
  ink: '#1a1a1a', // primary headings / brand
  body: '#333', // lead body copy
  bodyMuted: '#444', // secondary body copy
  muted: '#555', // nav, captions
  subtle: '#777', // footer
  faint: '#888', // hints, dates
  border: '#eee',
  surface: '#fff',

  // Soft accent (skill pills, user badge)
  accentSoft: '#f0f0ff',
  accentSoftText: '#4a4ac0',
  // Neutral chip (project tech tags)
  chip: '#f4f4f5',
  chipText: '#555',
  // Admin role badge
  adminSoft: '#fff4e0',
  adminText: '#a35d00',
} as const;

// Font sizes. Headings use rem (rooted on the 16px <html>) so clamp() scales
// predictably; body/lead copy matches the 18px base set on <body>.
export const fontSize = {
  display: 'clamp(2rem, 5vw, 2.4rem)', // home hero name
  h1: 'clamp(1.6rem, 4vw, 2rem)', // page titles
  h2: '1.3rem', // section headings
  cardTitle: '1.2rem', // card titles
  lead: '1.125rem', // intro paragraphs (18px)
  small: 14,
  xs: 13,
  xxs: 12,
} as const;

export const radii = {
  sm: 6,
  md: 8,
  lg: 10,
  pill: 999,
} as const;

// Max reading measure for the centered content column (~65–75ch at 18px).
export const measure = 680;
