import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { AdminOverviewResponse } from "../../lib/types";
import { ErrorPanel, LoadingPanel, SectionHeading, Stat } from "../../components/ui";
import { formatDateTime } from "../../lib/format";

export function AdminOverviewPage() {
  const overview = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () => api<AdminOverviewResponse>("/api/admin/overview"),
  });

  if (overview.isLoading) return <LoadingPanel label="Loading admin overview" rows={3} />;
  if (overview.isError || !overview.data) {
    return <ErrorPanel message="The admin overview could not be loaded." onRetry={() => void overview.refetch()} />;
  }

  const { counts, recentAudit, catalogue } = overview.data;

  return (
    <div className="grid gap-10">
      <section aria-labelledby="counts-heading">
        <SectionHeading label="State of the database" title={`Today is ${overview.data.today}`} />
        <div className="grid gap-5 sm:grid-cols-3 lg:grid-cols-4">
          <Stat label="Published records" value={String(counts.published)} note={`${counts.upcoming} upcoming`} />
          <Stat label="Drafts" value={String(counts.draft)} note="Not visible to the public" />
          <Stat label="Sources" value={String(counts.sources)} note="Every one has a verified timestamp" />
          <Stat label="Accounts" value={String(counts.users)} note={`${counts.admins} admin`} />
          <Stat label="Saved events" value={String(counts.saved)} />
          <Stat label="Activity rows" value={String(counts.interactions)} />
          <Stat label="Demo bookings" value={String(counts.bookings)} note={`${counts.confirmedBookings} confirmed`} />
          <Stat label="Simulated seats" value={String(counts.seatsReserved)} />
        </div>
      </section>

      <section aria-labelledby="catalogue-heading">
        <SectionHeading label="Catalogue" title="What the seed says" />
        <dl className="grid gap-2 rounded border border-line bg-surface p-4 text-sm sm:grid-cols-2">
          {Object.entries(catalogue).map(([key, value]) => (
            <div key={key} className="flex justify-between gap-3 border-b border-line-soft py-1.5 last:border-0">
              <dt className="text-muted">{key.replace(/_/g, " ")}</dt>
              <dd className="max-w-[60%] break-words text-right font-medium text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="recent-heading">
        <SectionHeading
          label="Trail"
          title="Recent admin actions"
          action={
            <Link to="/admin/audit" className="text-sm text-muted underline underline-offset-4 hover:text-ink">
              Full audit log
            </Link>
          }
        />
        {recentAudit.length === 0 ? (
          <p className="rounded border border-dashed border-line px-4 py-6 text-sm text-muted">
            No admin action has been recorded in this database yet.
          </p>
        ) : (
          <ul className="grid gap-2">
            {recentAudit.map((entry) => (
              <li key={entry.id} className="rounded border border-line bg-surface px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-ink">{entry.action}</span>
                  <span className="text-xs text-muted">{formatDateTime(entry.createdAt)}</span>
                </div>
                <p className="mt-1 text-muted">{entry.summary}</p>
                <p className="mt-1 text-[0.68rem] text-muted">
                  {entry.actor ?? "unknown actor"} · {entry.entityType} {entry.entityId ?? ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <Link to="/admin/import" className="rounded border border-line bg-surface p-4 hover:border-accent/60">
          <p className="font-display text-lg font-semibold text-ink">Import a record</p>
          <p className="mt-1 text-sm text-muted">Validate and preview a JSON record before committing it.</p>
        </Link>
        <Link to="/admin/events" className="rounded border border-line bg-surface p-4 hover:border-accent/60">
          <p className="font-display text-lg font-semibold text-ink">Review drafts</p>
          <p className="mt-1 text-sm text-muted">Publish, unpublish, cancel or archive a listing.</p>
        </Link>
        <Link to="/admin/sources" className="rounded border border-line bg-surface p-4 hover:border-accent/60">
          <p className="font-display text-lg font-semibold text-ink">Check sources</p>
          <p className="mt-1 text-sm text-muted">Read the URL, publisher and fields each source supports.</p>
        </Link>
      </section>
    </div>
  );
}
