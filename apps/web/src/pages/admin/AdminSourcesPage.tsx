import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { AdminSourcesResponse } from "../../lib/types";
import { ErrorPanel, LoadingPanel, SectionHeading, fieldClass } from "../../components/ui";
import { formatDateTime } from "../../lib/format";

export function AdminSourcesPage() {
  const [q, setQ] = useState("");
  const sources = useQuery({
    queryKey: ["admin", "sources", q],
    queryFn: () => api<AdminSourcesResponse>(`/api/admin/sources?q=${encodeURIComponent(q)}`),
  });

  return (
    <div className="grid gap-6">
      <SectionHeading
        label="Evidence"
        title="Source register"
        action={<span className="text-sm text-muted">{sources.data ? `${sources.data.total} links` : "Loading"}</span>}
      />
      <div>
        <label htmlFor="source-search" className="sr-only">
          Search sources
        </label>
        <input
          id="source-search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Search publisher, event or URL"
          className={`${fieldClass()} max-w-md`}
        />
      </div>

      {sources.isLoading ? <LoadingPanel label="Loading sources" rows={5} /> : null}
      {sources.isError ? <ErrorPanel message="Sources could not be loaded." onRetry={() => void sources.refetch()} /> : null}

      {sources.data ? (
        <ul className="grid gap-2">
          {sources.data.items.map((source) => (
            <li key={source.id} className="rounded border border-line bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {source.slug} · {source.status}
                  </p>
                  <p className="mt-1 font-display text-base font-semibold text-ink">{source.title}</p>
                  <p className="mt-0.5 text-sm text-muted">{source.publisher}</p>
                </div>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-xs text-accent underline underline-offset-4"
                >
                  Open source
                </a>
              </div>
              <p className="mt-2 break-all text-[0.7rem] text-muted">{source.url}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[0.65rem]">
                {source.supports.map((item) => (
                  <span key={item} className="rounded-sm border border-line bg-surface-2 px-2 py-0.5 text-muted">
                    {item}
                  </span>
                ))}
                <span className="ml-auto text-muted">Verified {formatDateTime(source.verifiedAt)}</span>
              </div>
              {source.notes ? <p className="mt-2 text-xs text-muted">{source.notes}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}

      {sources.data && sources.data.items.length === 0 ? (
        <p className="rounded border border-dashed border-line px-4 py-8 text-sm text-muted">
          No sources match that search. Every published record should have at least one.
        </p>
      ) : null}
    </div>
  );
}
