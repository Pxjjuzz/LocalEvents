import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Printer, Ticket, XCircle } from "lucide-react";
import { api } from "../lib/api";
import type { Booking } from "../lib/types";
import { useToast } from "../context/ToastContext";
import { ErrorPanel, LoadingPanel, PageSection, primaryButtonClass, secondaryButtonClass } from "../components/ui";
import { eventDate, formatDateTime, formatRupees, placeLabel } from "../lib/format";

interface BookingDetailResponse {
  today: string;
  booking: Booking;
}

export function BookingDetailPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [confirming, setConfirming] = useState(false);

  const bookingQuery = useQuery({
    queryKey: ["booking", id],
    queryFn: () => api<BookingDetailResponse>(`/api/bookings/${encodeURIComponent(id)}`),
    enabled: Boolean(id),
  });

  const cancel = useMutation({
    mutationFn: () => api<{ booking: Booking; cancelled: boolean; changed: boolean }>(`/api/bookings/${id}/cancel`, { method: "POST" }),
    onSuccess: (result) => {
      setConfirming(false);
      notify(
        result.changed
          ? `Demo booking ${result.booking.reference} cancelled. The simulated place was returned.`
          : "That demo booking was already cancelled.",
      );
      void queryClient.invalidateQueries({ queryKey: ["booking", id] });
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
    },
    onError: (error) => {
      notify(error instanceof Error ? error.message : "Could not cancel the demo booking.", "error");
    },
  });

  if (bookingQuery.isLoading) {
    return (
      <PageSection className="py-14">
        <LoadingPanel label="Loading demo booking" rows={2} />
      </PageSection>
    );
  }

  if (bookingQuery.isError || !bookingQuery.data) {
    return (
      <PageSection className="py-14">
        <Link to="/bookings" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft size={14} aria-hidden="true" /> Back to demo bookings
        </Link>
        <div className="mt-6">
          <ErrorPanel
            message={bookingQuery.error instanceof Error ? bookingQuery.error.message : "That demo booking could not be loaded."}
            onRetry={() => void bookingQuery.refetch()}
          />
        </div>
      </PageSection>
    );
  }

  const booking = bookingQuery.data.booking;

  return (
    <PageSection className="max-w-3xl pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3 py-6">
        <Link to="/bookings" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft size={14} aria-hidden="true" /> All demo bookings
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-10 items-center gap-2 rounded border border-line px-3 text-sm text-muted hover:text-ink"
        >
          <Printer size={14} aria-hidden="true" />
          Print
        </button>
      </div>

      <div className="overflow-hidden rounded-md border border-line bg-surface">
        <div className="flex items-start justify-between gap-4 border-b border-dashed border-line bg-surface-2/60 px-5 py-4">
          <div>
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-accent">
              Simulated booking record
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold tracking-[-0.02em] text-ink">
              {booking.reference}
            </p>
          </div>
          <span
            className={`rounded-sm px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-[0.1em] ${
              booking.status === "confirmed"
                ? "bg-verified/15 text-verified"
                : "bg-surface-2 text-muted"
            }`}
          >
            {booking.status}
          </span>
        </div>

        <div className="grid gap-6 px-5 py-6 sm:px-7">
          <div>
            <p className="eyebrow">Event</p>
            <h1 className="mt-1.5 font-display text-2xl font-semibold text-ink sm:text-3xl">
              <Link to={`/events/${booking.eventSlug}`} className="hover:text-accent">
                {booking.title}
              </Link>
            </h1>
            <p className="mt-2 text-sm text-muted">
              {eventDate({ startDate: booking.startDate, endDate: null })} ·{" "}
              {placeLabel({ cityName: booking.city, venue: booking.venue, stateName: "" })}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-4 border-y border-dashed border-line py-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-muted">Places</dt>
              <dd className="mt-1 font-semibold text-ink">{booking.quantity}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Unit price</dt>
              <dd className="mt-1 font-semibold text-ink">{formatRupees(booking.unitPricePaise) ?? "₹0"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Total</dt>
              <dd className="mt-1 font-semibold text-ink">{formatRupees(booking.totalPaise) ?? "₹0"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Created</dt>
              <dd className="mt-1 font-semibold text-ink">{formatDateTime(booking.createdAt)}</dd>
            </div>
          </dl>

          {booking.cancelledAt ? (
            <p className="rounded border border-line bg-surface-2 px-4 py-3 text-sm text-muted">
              Cancelled on {formatDateTime(booking.cancelledAt)}. The simulated place was returned to
              the pool.
            </p>
          ) : null}

          <div className="rounded border border-accent/40 bg-accent/5 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Ticket size={16} aria-hidden="true" />
              This is not a real ticket.
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              No payment was taken, no seat is reserved, and no organiser knows this record exists.
              It is stored only in the SQLite database inside this project. Use the official source
              on the event page for real entry.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link to={`/events/${booking.eventSlug}`} className={secondaryButtonClass()}>
              Open the event listing
            </Link>
            {booking.canCancel ? (
              confirming ? (
                <div className="flex flex-wrap items-center gap-2 rounded border border-accent/40 bg-accent/5 px-3 py-2">
                  <span className="text-sm text-ink">Cancel this demo booking?</span>
                  <button
                    type="button"
                    onClick={() => cancel.mutate()}
                    disabled={cancel.isPending}
                    className="min-h-9 rounded bg-accent px-3 text-xs font-semibold text-accent-ink disabled:opacity-55"
                  >
                    {cancel.isPending ? "Cancelling" : "Yes, cancel"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    className="min-h-9 rounded border border-line px-3 text-xs text-ink"
                  >
                    Keep it
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className="inline-flex min-h-11 items-center gap-2 rounded border border-line px-4 text-sm font-semibold text-ink hover:border-accent/60"
                >
                  <XCircle size={15} aria-hidden="true" />
                  Cancel demo booking
                </button>
              )
            ) : (
              <p className="text-xs text-muted">
                {booking.status === "cancelled"
                  ? "This record is already cancelled."
                  : "This event has passed, so the demo booking can no longer be cancelled."}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 flex justify-end">
        <Link to="/bookings" className={primaryButtonClass()}>
          Back to all demo bookings
        </Link>
      </div>
    </PageSection>
  );
}
