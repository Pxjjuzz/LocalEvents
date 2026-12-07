import { Link, NavLink, Outlet } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

const tabs = [
  { to: "/admin", label: "Overview", end: true },
  { to: "/admin/events", label: "Events" },
  { to: "/admin/sources", label: "Sources" },
  { to: "/admin/bookings", label: "Demo bookings" },
  { to: "/admin/import", label: "Import" },
  { to: "/admin/audit", label: "Audit log" },
  { to: "/admin/users", label: "Users" },
];

export function AdminLayout() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-10">
      <header className="border-b border-line pb-5 pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="eyebrow">Catalogue admin</p>
          <Link
            to="/"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-medium text-ink transition-colors hover:border-accent"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Return to discovery
          </Link>
        </div>
        <h1 className="display mt-2 text-3xl font-extrabold text-ink sm:text-4xl">
          Catalogue & verification management
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Manage verified events, sources, simulated bookings, and imports. Publishing requires a
          source URL and verification timestamp.
        </p>
      </header>

      <nav aria-label="Admin sections" className="rail-scroll -mx-4 mt-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `shrink-0 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-surface-2 text-ink border border-line"
                  : "text-muted hover:bg-surface hover:text-ink"
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <div className="pt-8">
        <Outlet />
      </div>
    </div>
  );
}
