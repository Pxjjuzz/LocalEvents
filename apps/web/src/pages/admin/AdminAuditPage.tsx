import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { AdminAuditResponse } from "../../lib/types";
import { ErrorPanel, LoadingPanel, SectionHeading } from "../../components/ui";
import { formatDateTime } from "../../lib/format";

export function AdminAuditPage() {
  const [limit, setLimit] = useState(100);
  const audit = useQuery({
    queryKey: ["admin", "audit", limit],
    queryFn: () => api<AdminAuditResponse>(`/api/admin/audit?limit=${limit}`),
  });

  return (
    <div className="grid gap-6">
      <SectionHeading
        label="Trail"
        title="Audit log"
        action={
          <label className="flex items-center gap-2 text-sm text-muted">
            Show
            <select
              value={limit}
              onChange={(event) => setLimit(Number(event.target.value))}
              className="h-9 rounded border border-line bg-surface px-2 text-sm text-ink"
            >
              <option value={60}>60</option>
              <option value={100}>100</option>
              <option value={200}>200</option>
            </select>
          </label>
        }
      />
      <p className="max-w-3xl text-sm leading-relaxed text-muted">
        Every admin write records the actor, action, entity and a short summary. Entries are
        append-only from the application. There is no edit or delete control for the log.
      </p>

      {audit.isLoading ? <LoadingPanel label="Loading audit log" rows={5} /> : null}
      {audit.isError ? <ErrorPanel message="The audit log could not be loaded." onRetry={() => void audit.refetch()} /> : null}

      {audit.data ? (
        audit.data.items.length === 0 ? (
          <p className="rounded border border-dashed border-line px-4 py-8 text-sm text-muted">
            No admin actions recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded border border-line">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-surface-2/60 text-xs uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">When</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Actor</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Action</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Entity</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Summary</th>
                </tr>
              </thead>
              <tbody>
                {audit.data.items.map((entry) => (
                  <tr key={entry.id} className="border-t border-line-soft align-top">
                    <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDateTime(entry.createdAt)}</td>
                    <td className="px-4 py-3 text-ink">{entry.actor ?? "unknown"}</td>
                    <td className="px-4 py-3 font-medium text-ink">{entry.action}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted">
                      {entry.entityType}
                      {entry.entityId ? ` #${entry.entityId}` : ""}
                    </td>
                    <td className="px-4 py-3 text-muted">{entry.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}
    </div>
  );
}
