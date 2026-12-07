import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { EventRecord, EventStatus } from "@led/shared";
import { api } from "../../lib/api";
import type { AdminEventsResponse } from "../../lib/types";
import { useToast } from "../../context/ToastContext";
import { ErrorPanel, LoadingPanel, SectionHeading, fieldClass, primaryButtonClass, secondaryButtonClass } from "../../components/ui";
import { eventDate, formatRupees, placeLabel } from "../../lib/format";

const statuses: { value: EventStatus | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "cancelled", label: "Cancelled" },
  { value: "archived", label: "Archived" },
];

interface EditState {
  id: number;
  title: string;
  summary: string;
  description: string;
  venue: string;
  startDate: string;
  endDate: string;
  priceRupees: string;
  officialUrl: string;
  status: EventStatus;
}

function toEdit(event: EventRecord): EditState {
  return {
    id: event.id,
    title: event.title,
    summary: event.summary,
    description: event.description,
    venue: event.venue ?? "",
    startDate: event.startDate,
    endDate: event.endDate ?? "",
    priceRupees: event.priceMinPaise === null ? "" : String(event.priceMinPaise / 100),
    officialUrl: event.officialUrl ?? "",
    status: event.status,
  };
}

export function AdminEventsPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<EventStatus | "">("");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<EditState | null>(null);

  const events = useQuery({
    queryKey: ["admin", "events", status, q],
    queryFn: () =>
      api<AdminEventsResponse>(
        `/api/admin/events?status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}`,
      ),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
    void queryClient.invalidateQueries({ queryKey: ["search"] });
    void queryClient.invalidateQueries({ queryKey: ["recommendations"] });
  };

  const setStatusMutation = useMutation({
    mutationFn: ({ id, next }: { id: number; next: EventStatus }) =>
      api(`/api/admin/events/${id}/status`, { method: "POST", body: { status: next } }),
    onSuccess: (_result, variables) => {
      notify(`Event moved to ${variables.next}.`);
      refresh();
    },
    onError: (error) => notify(error instanceof Error ? error.message : "Status change failed.", "error"),
  });

  const save = useMutation({
    mutationFn: (state: EditState) =>
      api(`/api/admin/events/${state.id}`, {
        method: "PATCH",
        body: {
          title: state.title,
          summary: state.summary,
          description: state.description,
          venue: state.venue || null,
          startDate: state.startDate,
          endDate: state.endDate || null,
          priceMinPaise:
            state.priceRupees === "" ? null : Math.round(Number(state.priceRupees) * 100),
          priceMaxPaise:
            state.priceRupees === "" ? null : Math.round(Number(state.priceRupees) * 100),
          officialUrl: state.officialUrl || null,
          status: state.status,
        },
      }),
    onSuccess: () => {
      notify("Record updated. The audit log has the entry.");
      setEdit(null);
      refresh();
    },
    onError: (error) => notify(error instanceof Error ? error.message : "Save failed.", "error"),
  });

  return (
    <div className="grid gap-6">
      <SectionHeading
        label="Catalogue"
        title="Events and observances"
        action={
          <div className="flex flex-wrap gap-1.5">
            {statuses.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setStatus(option.value)}
                aria-pressed={status === option.value}
                className={`min-h-9 rounded border px-3 text-xs font-semibold ${
                  status === option.value
                    ? "border-accent/60 bg-accent/10 text-ink"
                    : "border-line text-muted hover:text-ink"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="flex flex-wrap gap-2">
        <label htmlFor="admin-event-search" className="sr-only">
          Search records
        </label>
        <input
          id="admin-event-search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Search title, slug, city or category"
          className={`${fieldClass()} max-w-md`}
        />
        <span className="self-center text-sm text-muted">
          {events.data ? `${events.data.total} records` : "Loading"}
        </span>
      </div>

      {events.isLoading ? <LoadingPanel label="Loading records" rows={5} /> : null}
      {events.isError ? <ErrorPanel message="Records could not be loaded." onRetry={() => void events.refetch()} /> : null}

      {edit ? (
        <form
          className="grid gap-3 rounded-md border border-accent/40 bg-surface p-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(edit);
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="font-display text-lg font-semibold text-ink">Editing #{edit.id}</p>
            <button type="button" onClick={() => setEdit(null)} className="text-xs text-muted underline hover:text-ink">
              Close editor
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-semibold text-muted sm:col-span-2">
              Title
              <input value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} className={fieldClass()} />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-muted sm:col-span-2">
              Summary
              <textarea
                value={edit.summary}
                onChange={(e) => setEdit({ ...edit, summary: e.target.value })}
                rows={2}
                className="rounded border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-accent"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-muted sm:col-span-2">
              Description
              <textarea
                value={edit.description}
                onChange={(e) => setEdit({ ...edit, description: e.target.value })}
                rows={4}
                className="rounded border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-accent"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-muted sm:col-span-2">
              Venue
              <input value={edit.venue} onChange={(e) => setEdit({ ...edit, venue: e.target.value })} className={fieldClass()} />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-muted">
              Start date
              <input type="date" value={edit.startDate} onChange={(e) => setEdit({ ...edit, startDate: e.target.value })} className={fieldClass()} />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-muted">
              End date
              <input type="date" value={edit.endDate} onChange={(e) => setEdit({ ...edit, endDate: e.target.value })} className={fieldClass()} />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-muted">
              Lowest price in rupees
              <input type="number" min={0} value={edit.priceRupees} onChange={(e) => setEdit({ ...edit, priceRupees: e.target.value })} className={fieldClass()} />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-muted">
              Status
              <select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value as EventStatus })} className={fieldClass()}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="cancelled">Cancelled</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-semibold text-muted sm:col-span-2">
              Official URL
              <input type="url" value={edit.officialUrl} onChange={(e) => setEdit({ ...edit, officialUrl: e.target.value })} className={fieldClass()} />
            </label>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={save.isPending} className={primaryButtonClass()}>
              {save.isPending ? "Saving" : "Save record"}
            </button>
            <button type="button" onClick={() => setEdit(null)} className={secondaryButtonClass()}>
              Cancel
            </button>
          </div>
          <p className="text-[0.7rem] text-muted">
            Editing here keeps the existing sources and tags. Add or replace sources through the import
            flow so the evidence stays explicit.
          </p>
        </form>
      ) : null}

      {events.data ? (
        <ul className="grid gap-2">
          {events.data.items.map((event) => (
            <li key={event.id} className="rounded border border-line bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[0.65rem] font-semibold uppercase tracking-[0.1em]">
                    <span
                      className={`rounded-sm px-2 py-0.5 ${
                        event.status === "published"
                          ? "bg-verified/15 text-verified"
                          : event.status === "draft"
                            ? "bg-accent/20 text-ink"
                            : "bg-surface-2 text-muted"
                      }`}
                    >
                      {event.status}
                    </span>
                    <span className="text-muted">{event.category}</span>
                    <span className="text-muted">{event.eventType === "public_event" ? "Public" : "Observance"}</span>
                  </div>
                  <p className="mt-1.5 font-display text-lg font-semibold text-ink">{event.title}</p>
                  <p className="text-sm text-muted">
                    {eventDate(event)} · {placeLabel(event)} · {event.sources.length} sources
                  </p>
                  <p className="text-xs text-muted">
                    #{event.id} · {event.slug} · {formatRupees(event.priceMinPaise) ?? "price unknown"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setEdit(toEdit(event))} className="min-h-9 rounded border border-line px-2.5 text-xs font-semibold text-ink hover:border-accent/60">
                    Edit
                  </button>
                  {event.status !== "published" ? (
                    <button
                      type="button"
                      onClick={() => setStatusMutation.mutate({ id: event.id, next: "published" })}
                      className="min-h-9 rounded border border-verified/40 px-2.5 text-xs font-semibold text-verified hover:bg-verified/10"
                    >
                      Publish
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setStatusMutation.mutate({ id: event.id, next: "draft" })}
                      className="min-h-9 rounded border border-line px-2.5 text-xs font-semibold text-muted hover:text-ink"
                    >
                      Unpublish
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setStatusMutation.mutate({ id: event.id, next: "cancelled" })}
                    className="min-h-9 rounded border border-line px-2.5 text-xs text-muted hover:border-accent/60 hover:text-ink"
                  >
                    Cancel event
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusMutation.mutate({ id: event.id, next: "archived" })}
                    className="min-h-9 rounded border border-line px-2.5 text-xs text-muted hover:text-ink"
                  >
                    Archive
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {events.data && events.data.items.length === 0 ? (
        <p className="rounded border border-dashed border-line px-4 py-8 text-sm text-muted">
          No records match this status and search.
        </p>
      ) : null}
    </div>
  );
}
