// Design tokens for the site. The app styles with inline `React.CSSProperties`
// (see CLAUDE.md), so the "theme" is a set of typed constants rather than CSS
// variables for the type scale — but colours resolve to CSS custom properties
// (defined in index.html for light + dark), so a single `data-theme` attribute
// re-themes every inline style at once.

export const colors = {
  accent: 'var(--accent)', // links, active state, borders
  accentSolid: 'var(--accent-solid)', // button background
  onAccent: 'var(--on-accent)', // text on a solid accent background
  ink: 'var(--ink)', // primary headings / brand
  body: 'var(--body)', // lead body copy
  bodyMuted: 'var(--body-muted)', // secondary body copy
  muted: 'var(--muted)', // nav, captions
  subtle: 'var(--subtle)', // footer
  faint: 'var(--faint)', // hints, dates
  border: 'var(--border)',
  surface: 'var(--surface)', // cards

  accentSoft: 'var(--accent-soft)',
  accentSoftText: 'var(--accent-soft-text)',
  chip: 'var(--chip)',
  chipText: 'var(--chip-text)',
  adminSoft: 'var(--admin-soft)',
  adminText: 'var(--admin-text)',
} as const;

export const font = {
  serif: "'Newsreader', Georgia, 'Times New Roman', serif",
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
} as const;

// Headings use rem (rooted on the 16px <html>) so clamp() scales predictably;
// body/lead copy matches the 18px base set on <body>.
export const fontSize = {
  display: 'clamp(2.1rem, 5vw, 2.7rem)', // home hero name
  h1: 'clamp(1.7rem, 4vw, 2.1rem)', // page titles
  h2: '1.4rem', // section headings
  cardTitle: '1.25rem', // card titles
  lead: '1.25rem', // intro paragraphs
  small: 14,
  xs: 13,
  xxs: 12,
} as const;

export const radii = {
  sm: 8,
  md: 10,
  lg: 14,
  pill: 999,
} as const;

// Max reading measure for the centered content column (~65–75ch at 18px).
export const measure = 680;
