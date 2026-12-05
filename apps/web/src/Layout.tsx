import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { profile, socials } from './content';
import { loginPath, useAuth } from './auth';

const navItems = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About' },
  { to: '/projects', label: 'Projects' },
  { to: '/playground', label: 'Playground' },
  { to: '/blog', label: 'Blog' },
];

export function Layout() {
  const { status, user, logout } = useAuth();
  const location = useLocation();
  const onAuthPage = location.pathname === '/login' || location.pathname === '/register';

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
              <span style={{ color: '#555', fontSize: 14 }}>{user.email}</span>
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
    fontWeight: 600,
    fontSize: 15,
    color: isActive ? '#646cff' : '#555',
  };
}

const page: React.CSSProperties = {
  fontFamily: 'system-ui, -apple-system, sans-serif',
  color: '#1a1a1a',
  maxWidth: 760,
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
  borderBottom: '1px solid #eee',
};

const brand: React.CSSProperties = { fontWeight: 800, fontSize: 18, color: '#1a1a1a' };

const nav: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' };

const account: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: '0.5rem' };

function roleBadge(admin: boolean): React.CSSProperties {
  return {
    background: admin ? '#fff4e0' : '#f0f0ff',
    color: admin ? '#a35d00' : '#4a4ac0',
    padding: '0.15rem 0.55rem',
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  };
}

const signOut: React.CSSProperties = {
  border: 'none',
  background: 'none',
  padding: 0,
  color: '#555',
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
  borderTop: '1px solid #eee',
  color: '#777',
  fontSize: 14,
};

const footerLink: React.CSSProperties = { color: '#646cff', textDecoration: 'none' };
