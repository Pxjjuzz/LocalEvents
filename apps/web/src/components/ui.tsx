import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { RotateCw, TriangleAlert } from "lucide-react";

export function PageSection({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 ${className}`}>{children}</div>;
}

export function PageIntro({
  eyebrow,
  title,
  lead,
  aside,
}: {
  eyebrow: string;
  title: string;
  lead?: string;
  aside?: ReactNode;
}) {
  return (
    <header className="grid gap-6 border-b border-line pb-8 pt-8 md:grid-cols-[1.5fr_1fr] md:items-end md:pt-12">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="display mt-2.5 text-[2.125rem] font-extrabold text-ink sm:text-5xl">{title}</h1>
        {lead ? <p className="mt-4 max-w-2xl text-[0.95rem] leading-relaxed text-muted sm:text-base">{lead}</p> : null}
      </div>
      {aside ? <div className="md:justify-self-end">{aside}</div> : null}
    </header>
  );
}

export function LoadingPanel({ label = "Loading", rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div role="status" className="grid gap-3" aria-label={label}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="h-24 rounded-2xl border border-line-soft shimmer" />
      ))}
    </div>
  );
}

export function EmptyPanel({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: { to: string; label: string };
}) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center">
      <h2 className="font-display text-xl font-semibold text-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">{body}</p>
      {action ? (
        <Link
          to={action.to}
          className="mt-5 inline-flex min-h-11 items-center rounded-xl border border-line bg-surface-2 px-4 text-sm font-semibold text-ink transition-colors hover:border-accent"
        >
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-danger/40 bg-surface px-5 py-6">
      <div className="flex items-start gap-3">
        <TriangleAlert size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
        <div>
          <h2 className="font-display text-base font-semibold text-ink">Unable to load</h2>
          <p className="mt-1 text-sm text-muted">{message}</p>
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface-2 px-3.5 text-sm font-medium text-ink hover:border-accent"
            >
              <RotateCw size={14} aria-hidden="true" />
              Try again
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function SectionHeading({
  label,
  title,
  action,
}: {
  label: string;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4 border-b border-line pb-3">
      <div>
        <p className="eyebrow">{label}</p>
        <h2 className="mt-1.5 font-display text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-[1.85rem]">
          {title}
        </h2>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3.5">
      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold text-ink">{value}</p>
      {note ? <p className="mt-0.5 text-xs text-muted">{note}</p> : null}
    </div>
  );
}

export function fieldClass(): string {
  return "h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-muted focus:border-accent";
}

export function primaryButtonClass(): string {
  return "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition-colors hover:brightness-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55";
}

export function secondaryButtonClass(): string {
  return "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-accent hover:bg-surface-2 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55";
}
