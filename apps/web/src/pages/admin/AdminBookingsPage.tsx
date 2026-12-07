import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { AdminBookingsResponse } from "../../lib/types";
import { useToast } from "../../context/ToastContext";
import { ErrorPanel, LoadingPanel, SectionHeading, fieldClass } from "../../components/ui";
import { formatDateTime, formatRupees } from "../../lib/format";

export function AdminBookingsPage() {
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const bookings = useQuery({
    queryKey: ["admin", "bookings", status, q],
    queryFn: () =>
      api<AdminBookingsResponse>(
        `/api/admin/bookings?status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}`,
      ),
  });

  const cancel = useMutation({
    mutationFn: (id: number) => api(`/api/admin/bookings/${id}/cancel`, { method: "POST", body: {} }),
    onSuccess: () => {
      setConfirmId(null);
      notify("Demo booking cancelled by admin.");
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) => notify(error instanceof Error ? error.message : "Cancel failed.", "error"),
  });

  return (
    <div className="grid gap-6">
      <SectionHeading
        label="Simulated"
        title="Demo bookings"
        action={<span className="text-sm text-muted">{bookings.data ? `${bookings.data.total} records` : "Loading"}</span>}
      />

      <div className="flex flex-wrap gap-2">
        <label htmlFor="admin-booking-search" className="sr-only">
          Search bookings
        </label>
        <input
          id="admin-booking-search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Search reference, event, user or email"
          className={`${fieldClass()} max-w-md`}
        />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className={`${fieldClass()} w-auto`} aria-label="Filter by booking status">
          <option value="">All statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <p className="rounded border border-line bg-surface/50 px-4 py-3 text-xs leading-relaxed text-muted">
        These records are local simulations. Cancelling here returns the simulated place and writes an
        audit entry. It does not contact any organiser.
      </p>

      {bookings.isLoading ? <LoadingPanel label="Loading demo bookings" rows={4} /> : null}
      {bookings.isError ? <ErrorPanel message="Demo bookings could not be loaded." onRetry={() => void bookings.refetch()} /> : null}

      {bookings.data ? (
        <ul className="grid gap-2">
          {bookings.data.items.map((booking) => (
            <li key={booking.id} className="rounded border border-line bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[0.65rem] font-semibold uppercase tracking-[0.1em]">
                    <span className={booking.status === "confirmed" ? "text-verified" : "text-muted"}>{booking.status}</span>
                    <span className="text-muted">{booking.reference}</span>
                    <span className="text-muted">demo</span>
                  </div>
                  <p className="mt-1 font-display text-base font-semibold text-ink">{booking.snapshotTitle}</p>
                  <p className="text-sm text-muted">
                    {booking.username} ({booking.email}) · {booking.quantity} places ·{" "}
                    {formatRupees(booking.totalPaise) ?? "₹0"}
                  </p>
                  <p className="text-xs text-muted">
                    Created {formatDateTime(booking.createdAt)} · starts {booking.snapshotStartDate}
                  </p>
                </div>
                {booking.status === "confirmed" ? (
                  confirmId === booking.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => cancel.mutate(booking.id)}
                        disabled={cancel.isPending}
                        className="min-h-9 rounded bg-accent px-3 text-xs font-semibold text-accent-ink disabled:opacity-55"
                      >
                        Confirm cancel
                      </button>
                      <button type="button" onClick={() => setConfirmId(null)} className="min-h-9 rounded border border-line px-3 text-xs text-ink">
                        Keep
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmId(booking.id)}
                      className="min-h-9 rounded border border-line px-3 text-xs font-semibold text-muted hover:border-accent/60 hover:text-ink"
                    >
                      Cancel booking
                    </button>
                  )
                ) : (
                  <span className="text-xs text-muted">
                    Cancelled {booking.cancelledAt ? formatDateTime(booking.cancelledAt) : ""}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {bookings.data && bookings.data.items.length === 0 ? (
        <p className="rounded border border-dashed border-line px-4 py-8 text-sm text-muted">
          No demo bookings match this filter.
        </p>
      ) : null}
    </div>
  );
}
