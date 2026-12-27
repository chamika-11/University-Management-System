import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { NotificationBell } from '../components/NotificationBell';
import { initials } from '../utils/formatters';

/**
 * Sidebar + header shell used by every portal.
 *
 * brand:    { name, tagline }
 * navItems: [{ to, label, roles?, group? }]. Items with `roles` show only for those roles;
 *           a change of `group` starts a new labelled section.
 */
export function DashboardLayout({ brand, navItems = [], headerTitle, notificationsPath = '/notifications', profilePath, children }) {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  const items = navItems.filter((i) => !i.roles || i.roles.includes(role));

  const onLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const sidebar = (
    <div className="flex h-full flex-col p-5">
      <div className="rounded-3xl bg-[var(--brand)] px-5 py-6 text-white shadow-lg shadow-sky-950/10">
        <div className="text-xs font-semibold uppercase tracking-[0.28em] text-white/80">ULMS</div>
        <div className="mt-2 text-2xl font-semibold leading-tight">{brand?.name}</div>
        {brand?.tagline && <p className="mt-3 text-sm text-white/80">{brand.tagline}</p>}
      </div>

      <nav className="mt-6 space-y-1 overflow-y-auto" aria-label="Main">
        {items.map((item, i) => (
          <React.Fragment key={item.to}>
            {item.group && item.group !== items[i - 1]?.group && (
              <div className="px-4 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--text-muted)]">{item.group}</div>
            )}
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `block rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-[var(--surface-soft)] text-[var(--brand-strong)]' : 'text-[var(--text-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--brand-strong)]'}`
              }
            >
              {item.label}
            </NavLink>
          </React.Fragment>
        ))}
      </nav>

      <div className="mt-auto pt-4">
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface-soft)] p-4 text-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-xs font-bold text-white">{initials(user?.email)}</div>
            <div className="min-w-0">
              <div className="truncate font-semibold text-[var(--brand-strong)]">{user?.email}</div>
              <div className="text-xs text-[var(--text-muted)]">{role}</div>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            {profilePath && (
              <NavLink to={profilePath} className="flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-1.5 text-center text-xs font-semibold text-[var(--brand)]">
                Profile
              </NavLink>
            )}
            <button type="button" onClick={onLogout} className="flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--danger)]">
              Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="app-shell grid min-h-screen lg:grid-cols-[272px_1fr]">
      <aside className="sticky top-0 hidden h-screen border-r border-[var(--border)] bg-white/75 backdrop-blur lg:block">{sidebar}</aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[85vw] max-w-[300px] overflow-y-auto bg-white shadow-xl">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--border)] bg-white/80 px-4 py-3 backdrop-blur lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" className="rounded-xl border border-[var(--border)] bg-white p-2 lg:hidden" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M3 6h18M3 12h18M3 18h18" />
              </svg>
            </button>
            <div className="min-w-0">
              <p className="hidden text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)] sm:block">University management system</p>
              <h1 className="truncate text-lg font-semibold text-[var(--brand-strong)] sm:text-xl">{headerTitle}</h1>
            </div>
          </div>
          <NotificationBell viewAllTo={notificationsPath} />
        </header>

        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8">{children || <Outlet />}</main>
      </div>
    </div>
  );
}

export function AuthLayout({ children, eyebrow, title, description }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="portal-card w-full max-w-md rounded-[2rem] p-6 sm:p-8">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[var(--accent)]">{eyebrow}</p>}
        {title && <h1 className="mt-3 text-3xl font-semibold text-[var(--brand-strong)]">{title}</h1>}
        {description && <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">{description}</p>}
        <div className={title ? 'mt-8' : ''}>{children}</div>
      </div>
    </div>
  );
}

/** Simple full-page message (403, 404, coming soon). */
export function MessagePage({ code, title, message, action }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-6 text-center">
      <div className="max-w-lg">
        {code && <div className="text-6xl font-bold text-[var(--surface-strong)]">{code}</div>}
        <h2 className="mt-2 text-2xl font-semibold text-[var(--brand-strong)]">{title}</h2>
        {message && <p className="mt-3 text-sm text-[var(--text-muted)]">{message}</p>}
        {action && <div className="mt-6">{action}</div>}
      </div>
    </div>
  );
}
