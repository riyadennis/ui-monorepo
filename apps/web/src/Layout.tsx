import { useEffect, useState } from 'react';
import type { ComponentType, SVGProps } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { profile, socials } from './content';
import { loginPath, useAuth } from './auth';
import { colors, fontSize } from './theme';
import {
  BlogIcon,
  HomeIcon,
  MoonIcon,
  PlaygroundIcon,
  ProjectsIcon,
  SignInIcon,
  SignOutIcon,
  SunIcon,
  UploadIcon,
  UserIcon,
} from './icons';

type NavItem = { to: string; label: string; end?: boolean; Icon: ComponentType<SVGProps<SVGSVGElement>> };

const navItems: NavItem[] = [
  { to: '/', label: 'Home', end: true, Icon: HomeIcon },
  { to: '/about', label: 'About', Icon: UserIcon },
  { to: '/projects', label: 'Projects', Icon: ProjectsIcon },
  { to: '/blog', label: 'Blog', Icon: BlogIcon },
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

type Theme = 'light' | 'dark';
const THEME_KEY = 'ui-monorepo.theme';

function initialTheme(): Theme {
  const set = document.documentElement.getAttribute('data-theme'); // set by the head script
  return set === 'dark' ? 'dark' : 'light';
}

export function Layout() {
  const { status, user, logout } = useAuth();
  const location = useLocation();
  const onAuthPage = location.pathname === '/login' || location.pathname === '/register';
  const [theme, setTheme] = useState<Theme>(initialTheme);

  useEffect(() => {
    const path = location.pathname;
    if (path.startsWith('/blog/')) return; // BlogPost owns its own title.
    document.title =
      pageTitles[path] ??
      (path.startsWith('/playground') ? `Playground · ${profile.name}` : profile.name);
  }, [location.pathname]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // localStorage unavailable (privacy mode): theme lasts for this page load only.
    }
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <nav className="rail" aria-label="Primary">
        {navItems.map(({ to, label, end, Icon }) => (
          <NavLink key={to} to={to} end={end} className="rail-link" aria-label={label} title={label}>
            <Icon />
          </NavLink>
        ))}
        {status === 'authenticated' && user && (
          <>
            <NavLink to="/playground" className="rail-link" aria-label="Playground" title="Playground">
              <PlaygroundIcon />
            </NavLink>
            <NavLink
              to="/playground/upload"
              className="rail-link"
              aria-label="Upload a file"
              title="Upload a file"
            >
              <UploadIcon />
            </NavLink>
          </>
        )}

        <span className="rail-spacer" />

        <button
          type="button"
          className="rail-btn"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
        >
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </button>

        {status === 'authenticated' && user ? (
          <button
            type="button"
            className="rail-btn"
            onClick={logout}
            aria-label={`Sign out (${user.email})`}
            title={`Sign out — ${user.email}`}
          >
            <SignOutIcon />
          </button>
        ) : status === 'anonymous' && !onAuthPage ? (
          <NavLink
            to={loginPath(location.pathname + location.search)}
            className="rail-link"
            aria-label="Sign in"
            title="Sign in"
          >
            <SignInIcon />
          </NavLink>
        ) : null}
      </nav>

      <div className="content">
        <main id="main">
          <Outlet />
        </main>

        <footer style={footer}>
          <span>© {new Date().getFullYear()} {profile.name}</span>
          <span style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            {socials.map((s) => (
              <a key={s.href} href={s.href} target="_blank" rel="noreferrer" style={footerLink}>
                {s.label}
              </a>
            ))}
          </span>
        </footer>
      </div>
    </div>
  );
}

const footer: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  flexWrap: 'wrap',
  gap: '0.75rem',
  marginTop: '4rem',
  paddingTop: '1.5rem',
  borderTop: `1px solid ${colors.border}`,
  color: colors.subtle,
  fontSize: fontSize.small,
};

const footerLink: React.CSSProperties = { color: colors.accent, textDecoration: 'none' };
