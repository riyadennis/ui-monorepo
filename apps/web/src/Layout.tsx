import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { profile, socials } from './content';
import { loginPath, useAuth } from './auth';
import { colors, fontSize, measure, radii } from './theme';

const navItems = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About' },
  { to: '/projects', label: 'Projects' },
  { to: '/blog', label: 'Blog' },
];

// Per-route document titles. Dynamic routes (/blog/:slug) set their own.
const pageTitles: Record<string, string> = {
  '/': `${profile.name} — ${profile.tagline}`,
  '/about': `About · ${profile.name}`,
  '/projects': `Projects · ${profile.name}`,
  '/blog': `Blog · ${profile.name}`,
  '/login': `Sign in · ${profile.name}`,
  '/register': `Register · ${profile.name}`,
};

export function Layout() {
  const { status, user, logout } = useAuth();
  const location = useLocation();
  const onAuthPage = location.pathname === '/login' || location.pathname === '/register';

  useEffect(() => {
    const path = location.pathname;
    if (path.startsWith('/blog/')) return; // BlogPost owns its own title.
    document.title =
      pageTitles[path] ??
      (path.startsWith('/playground') ? `Playground · ${profile.name}` : profile.name);
  }, [location.pathname]);

  return (
    <div style={page}>
      <header style={header}>
        <NavLink to="/" style={{ ...brand, textDecoration: 'none' }}>
          {profile.name}
        </NavLink>
        <nav style={nav}>
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} style={navLinkStyle}>
              {item.label}
            </NavLink>
          ))}
          {status === 'authenticated' && user ? (
            <span style={account}>
              <NavLink to="/playground" style={navLinkStyle}>
                Playground
              </NavLink>
              <span style={{ color: colors.muted, fontSize: fontSize.small }}>{user.email}</span>
              <span style={roleBadge(user.role === 'admin')}>{user.role}</span>
              <button onClick={logout} style={signOut}>
                Sign out
              </button>
            </span>
          ) : status === 'anonymous' && !onAuthPage ? (
            <NavLink to={loginPath(location.pathname + location.search)} style={navLinkStyle}>
              Sign in
            </NavLink>
          ) : null}
        </nav>
      </header>

      <main style={main}>
        <Outlet />
      </main>

      <footer style={footer}>
        <span>© {new Date().getFullYear()} {profile.name}</span>
        <span style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          {socials.map((s) => (
            <a key={s.href} href={s.href} target="_blank" rel="noreferrer" style={footerLink}>
              {s.label}
            </a>
          ))}
        </span>
      </footer>
    </div>
  );
}

function navLinkStyle({ isActive }: { isActive: boolean }): React.CSSProperties {
  return {
    textDecoration: 'none',
    fontWeight: isActive ? 700 : 600,
    fontSize: 15,
    color: isActive ? colors.accent : colors.muted,
    paddingBottom: 2,
    borderBottom: `2px solid ${isActive ? colors.accent : 'transparent'}`,
  };
}

const page: React.CSSProperties = {
  fontFamily: 'system-ui, -apple-system, sans-serif',
  color: colors.ink,
  maxWidth: measure,
  margin: '0 auto',
  padding: '0 1.5rem',
  minHeight: '100vh',
  display: 'flex',
  flexDirection: 'column',
};

const header: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  flexWrap: 'wrap',
  gap: '0.75rem',
  padding: '1.5rem 0',
  borderBottom: `1px solid ${colors.border}`,
};

const brand: React.CSSProperties = { fontWeight: 800, fontSize: 18, color: colors.ink };

const nav: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' };

const account: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: '0.5rem' };

function roleBadge(admin: boolean): React.CSSProperties {
  return {
    background: admin ? colors.adminSoft : colors.accentSoft,
    color: admin ? colors.adminText : colors.accentSoftText,
    padding: '0.15rem 0.55rem',
    borderRadius: radii.pill,
    fontSize: fontSize.xxs,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  };
}

const signOut: React.CSSProperties = {
  border: 'none',
  background: 'none',
  padding: 0,
  color: colors.muted,
  fontWeight: 600,
  fontSize: 15,
  cursor: 'pointer',
};

const main: React.CSSProperties = { flex: 1, padding: '2rem 0' };

const footer: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  flexWrap: 'wrap',
  gap: '0.75rem',
  padding: '1.5rem 0',
  borderTop: `1px solid ${colors.border}`,
  color: colors.subtle,
  fontSize: fontSize.small,
};

const footerLink: React.CSSProperties = { color: colors.accent, textDecoration: 'none' };
