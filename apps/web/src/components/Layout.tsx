import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Bookmark,
  Compass,
  MapPin,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  Ticket,
  UserRound,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { formatDate } from "@led/shared";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import type { MetaResponse } from "../lib/types";

const desktopLinks = [
  { to: "/", label: "Discover", end: true },
  { to: "/explore", label: "Explore" },
  { to: "/festivals", label: "Festivals" },
  { to: "/calendar", label: "Calendar" },
];

const mobileBottomLinks = [
  { to: "/", label: "Discover", icon: Compass, end: true },
  { to: "/explore", label: "Explore", icon: Search },
  { to: "/saved", label: "Saved", icon: Bookmark },
  { to: "/bookings", label: "Bookings", icon: Ticket },
  { to: "/profile", label: "Profile", icon: UserRound },
];

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="group flex min-h-11 items-center gap-2.5" aria-label="AI-Based Personalised Local Events and Festival Discovery, home">
      <span
        className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-surface transition-colors group-hover:border-accent"
        aria-hidden="true"
      >
        <svg viewBox="0 0 28 28" width="20" height="20" fill="none">
          <path
            d="M14 4C9.58 4 6 7.58 6 12c0 5.5 8 12 8 12s8-6.5 8-12c0-4.42-3.58-8-8-8Z"
            stroke="var(--accent)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="14" cy="12" r="2.75" fill="var(--accent)" />
        </svg>
      </span>
      <span className="leading-tight">
        <span className="block font-display text-[1.05rem] font-bold tracking-[-0.02em] text-ink">
          {compact ? "Discover" : "Local Events"}
        </span>
        {!compact ? (
          <span className="block text-[0.65rem] font-medium tracking-[0.06em] text-muted">
            India
          </span>
        ) : null}
      </span>
    </Link>
  );
}

export function Layout() {
  const { user, theme, setTheme } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [quickQuery, setQuickQuery] = useState("");

  const metaQuery = useQuery({
    queryKey: ["meta"],
    queryFn: () => api<MetaResponse>("/api/meta"),
    staleTime: 10 * 60_000,
  });

  const hideMobileBottomNav =
    location.pathname.startsWith("/login") ||
    location.pathname.startsWith("/signup") ||
    location.pathname.startsWith("/onboarding") ||
    location.pathname.startsWith("/admin");

  const preferredCity =
    user?.preferences.cityId && metaQuery.data
      ? metaQuery.data.cities.find((city) => city.id === user.preferences.cityId)?.name
      : null;

  function handleQuickSearch(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = quickQuery.trim();
    if (!trimmed) {
      navigate("/explore");
      return;
    }
    navigate(`/explore?q=${encodeURIComponent(trimmed)}`);
    setQuickQuery("");
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[90] focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-ink"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-line bg-bg/95">
        <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-2.5 sm:px-6 lg:gap-5 lg:px-10">
          <div className="lg:hidden">
            <BrandMark compact />
          </div>
          <div className="hidden lg:block">
            <BrandMark />
          </div>

          <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
            {desktopLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `relative inline-flex min-h-11 items-center rounded-xl px-3.5 text-sm font-medium transition-colors ${
                    isActive ? "bg-surface-2 text-ink" : "text-muted hover:bg-surface hover:text-ink"
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
            {!user ? (
              <NavLink
                to="/welcome"
                className={({ isActive }) =>
                  `relative inline-flex min-h-11 items-center rounded-xl px-3.5 text-sm font-medium transition-colors ${
                    isActive ? "bg-surface-2 text-ink" : "text-muted hover:bg-surface hover:text-ink"
                  }`
                }
              >
                Start here
              </NavLink>
            ) : null}
          </nav>

          <form onSubmit={handleQuickSearch} className="hidden max-w-xs flex-1 xl:flex" role="search">
            <label htmlFor="header-search" className="sr-only">
              Search events or cities
            </label>
            <div className="relative flex w-full items-center">
              <Search size={15} className="pointer-events-none absolute left-3 text-muted" aria-hidden="true" />
              <input
                id="header-search"
                type="search"
                value={quickQuery}
                onChange={(event) => setQuickQuery(event.target.value)}
                placeholder="Search events, cities..."
                className="h-10 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted focus:border-accent"
              />
            </div>
          </form>

          <div className="ml-auto flex items-center gap-2">
            <Link
              to={user ? "/profile" : "/explore"}
              className="hidden min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-accent hover:text-ink md:inline-flex"
              title={preferredCity ? `Preferred city: ${preferredCity}` : "Browse all Indian states and cities"}
            >
              <MapPin size={14} className="text-accent" aria-hidden="true" />
              <span>{preferredCity ?? "All India"}</span>
            </Link>

            <button
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:border-accent hover:text-ink"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
            </button>

            {user ? (
              <div className="hidden items-center gap-2 lg:flex">
                <Link
                  to="/saved"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink transition-colors hover:border-accent"
                >
                  <Bookmark size={15} aria-hidden="true" />
                  <span>Saved</span>
                </Link>
                <Link
                  to="/bookings"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink transition-colors hover:border-accent"
                >
                  <Ticket size={15} aria-hidden="true" />
                  <span>Bookings</span>
                </Link>
                {user.role === "admin" ? (
                  <Link
                    to="/admin"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface-2 px-3 text-sm font-medium text-ink transition-colors hover:border-accent"
                  >
                    <ShieldCheck size={15} className="text-accent" aria-hidden="true" />
                    <span>Admin</span>
                  </Link>
                ) : null}
                <Link
                  to="/profile"
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-accent px-3.5 text-sm font-semibold text-accent-ink transition-colors hover:brightness-95"
                >
                  <UserRound size={15} aria-hidden="true" />
                  <span>{user.displayName.split(" ")[0]}</span>
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-3.5 text-sm font-medium text-ink transition-colors hover:border-accent"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className="hidden min-h-11 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition-colors hover:brightness-95 sm:inline-flex"
                >
                  Create account
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <main id="main" className={`flex-1 ${hideMobileBottomNav ? "" : "pb-20 lg:pb-0"}`}>
        <Outlet />
      </main>

      <footer className={`border-t border-line bg-surface ${hideMobileBottomNav ? "" : "pb-20 lg:pb-0"}`}>
        <div className="mx-auto grid max-w-[1440px] gap-10 px-4 py-10 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr] lg:px-10">
          <div>
            <p className="font-display text-lg font-bold text-ink">
              AI-Based Personalised Local Events and Festival Discovery
            </p>
            <p className="mt-2.5 max-w-md text-sm leading-relaxed text-muted">
              A local-first catalogue of verified Indian festivals, observances, and public events
              with deterministic offline ranking.
            </p>
            <p className="mt-3 text-xs text-muted">
              Catalogue refreshed{" "}
              {metaQuery.data?.catalogue.refreshedAt
                ? formatDate(metaQuery.data.catalogue.refreshedAt.slice(0, 10))
                : "on first seed"}
              {" · "}Dates in India Standard Time (IST)
            </p>
          </div>
          <nav aria-label="Catalogue" className="text-sm">
            <p className="eyebrow mb-3">Catalogue</p>
            <ul className="grid gap-2">
              <li><Link className="text-muted hover:text-ink" to="/welcome">Start here</Link></li>
              <li><Link className="text-muted hover:text-ink" to="/explore">Explore events</Link></li>
              <li><Link className="text-muted hover:text-ink" to="/festivals">Festivals by state</Link></li>
              <li><Link className="text-muted hover:text-ink" to="/calendar">Month calendar</Link></li>
              <li><Link className="text-muted hover:text-ink" to="/about">About & verification</Link></li>
            </ul>
          </nav>
          <nav aria-label="Account" className="text-sm">
            <p className="eyebrow mb-3">Account</p>
            <ul className="grid gap-2">
              {user ? (
                <>
                  <li><Link className="text-muted hover:text-ink" to="/saved">Saved events</Link></li>
                  <li><Link className="text-muted hover:text-ink" to="/bookings">Demo bookings</Link></li>
                  <li><Link className="text-muted hover:text-ink" to="/profile">Preferences</Link></li>
                </>
              ) : (
                <>
                  <li><Link className="text-muted hover:text-ink" to="/signup">Create account</Link></li>
                  <li><Link className="text-muted hover:text-ink" to="/login">Sign in</Link></li>
                  <li><Link className="text-muted hover:text-ink" to="/onboarding">Set interests</Link></li>
                </>
              )}
            </ul>
          </nav>
        </div>
        <div className="border-t border-line-soft">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-4 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
            <p>Sources are linked on every listing. Unknown prices and times stay unmarked.</p>
            <p>Simulated bookings only. No payment or real admission.</p>
          </div>
        </div>
      </footer>

      {!hideMobileBottomNav ? (
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          <ul className="mx-auto grid max-w-lg grid-cols-5">
            {mobileBottomLinks.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[0.68rem] font-medium transition-colors ${
                        isActive ? "text-accent" : "text-muted hover:text-ink"
                      }`
                    }
                  >
                    <Icon size={18} aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}

export function ScrollToTop() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname]);
  return null;
}
