import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Ticket } from "lucide-react";
import { api } from "../lib/api";
import type { BookingsResponse } from "../lib/types";
import { EmptyPanel, ErrorPanel, LoadingPanel, PageIntro, PageSection } from "../components/ui";
import { eventDate, formatDateTime, formatRupees, placeLabel } from "../lib/format";

export function BookingsPage() {
  const bookings = useQuery({
    queryKey: ["bookings"],
    queryFn: () => api<BookingsResponse>("/api/bookings"),
  });

  return (
    <PageSection className="pb-16">
      <PageIntro
        eyebrow="Simulated only"
        title="Demo bookings"
        lead="These records exist only in this local app. No payment was taken and no organiser has been contacted. Use them to exercise the flow, then delete the database if you want a clean start."
        aside={
          <div className="rounded border border-line bg-surface px-4 py-3">
            <p className="text-xs text-muted">Demo bookings</p>
            <p className="font-display text-4xl font-extrabold text-ink">{bookings.data?.total ?? "…"}</p>
          </div>
        }
      />

      <div className="pt-8">
        {bookings.isLoading ? <LoadingPanel label="Loading demo bookings" rows={3} /> : null}
        {bookings.isError ? (
          <ErrorPanel message="Your demo bookings could not be loaded." onRetry={() => void bookings.refetch()} />
        ) : null}

        {bookings.data && bookings.data.items.length === 0 ? (
          <EmptyPanel
            title="No demo bookings yet."
            body="Events marked Demo open on their listing can create a simulated booking. It never represents a real seat."
            action={{ to: "/explore?availableOnly=true", label: "Find a demo-open event" }}
          />
        ) : null}

        {bookings.data && bookings.data.items.length > 0 ? (
          <>
            <div className="grid gap-4">
              {bookings.data.items.map((booking) => (
                <article
                  key={booking.id}
                  className="grid gap-4 rounded-md border border-line bg-surface p-4 sm:grid-cols-[1fr_auto] sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[0.65rem] font-semibold uppercase tracking-[0.1em]">
                      <span className="rounded-sm bg-accent/20 px-2 py-0.5 text-ink">Demo booking</span>
                      <span className={booking.status === "confirmed" ? "text-verified" : "text-muted"}>
                        {booking.status}
                      </span>
                      <span className="text-muted">{booking.reference}</span>
                    </div>
                    <h2 className="mt-1.5 font-display text-xl font-semibold text-ink">
                      <Link to={`/events/${booking.eventSlug}`} className="hover:text-accent">
                        {booking.title}
                      </Link>
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      {eventDate({ startDate: booking.startDate, endDate: null })} ·{" "}
                      {placeLabel({
                        cityName: booking.city,
                        venue: booking.venue,
                        stateName: "",
                      })}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {booking.quantity} {booking.quantity === 1 ? "place" : "places"} ·{" "}
                      {formatRupees(booking.totalPaise) ?? "₹0"} · booked {formatDateTime(booking.createdAt)}
                    </p>
                  </div>
                  <Link
                    to={`/bookings/${booking.id}`}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded border border-line px-4 text-sm font-semibold text-ink hover:border-accent/60"
                  >
                    <Ticket size={15} aria-hidden="true" />
                    Open record
                  </Link>
                </article>
              ))}
            </div>
            <p className="mt-6 rounded border border-line bg-surface/50 px-4 py-3 text-xs leading-relaxed text-muted">
              {bookings.data.note}
            </p>
          </>
        ) : null}
      </div>
    </PageSection>
  );
}
