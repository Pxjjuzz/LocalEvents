import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink, Info, MapPin, ShieldCheck, Ticket } from "lucide-react";
import type { EventCardData } from "@led/shared";
import { api } from "../lib/api";
import type { BookingResponse, EventResponse } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { EventCard, SaveButton } from "../components/EventCard";
import { FitPanel } from "../components/FitPanel";
import {
  ErrorPanel,
  LoadingPanel,
  PageSection,
  SectionHeading,
  fieldClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "../components/ui";
import {
  eventDate,
  formatDateTime,
  formatTimeRange,
  placeLabel,
  priceLabel,
  safeExternalUrl,
} from "../lib/format";

function BookingWidget({ event, seatsLeft }: { event: EventCardData; seatsLeft: number | null }) {
  const { user } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [quantity, setQuantity] = useState(1);
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const booking = useMutation({
    mutationFn: () =>
      api<BookingResponse>("/api/bookings", {
        method: "POST",
        body: { eventId: event.id, quantity, idempotencyKey },
      }),
    onSuccess: (result) => {
      notify(`Demo booking ${result.booking.reference} created. No payment was taken.`);
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
      void queryClient.invalidateQueries({ queryKey: ["event", event.slug] });
      navigate(`/bookings/${result.booking.id}`);
    },
    onError: (error) => {
      notify(error instanceof Error ? error.message : "Could not create the demo booking.", "error");
    },
  });

  if (!event.demoBookingEnabled) {
    return (
      <div className="rounded-md border border-line bg-surface p-5">
        <p className="eyebrow">Entry</p>
        <p className="mt-2 font-display text-lg font-semibold text-ink">{priceLabel(event)}</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          This record does not take demo bookings. Entry is handled by the official organiser, and
          the source page is listed below.
        </p>
        {event.officialUrl ? (
          <a
            href={safeExternalUrl(event.officialUrl) ?? "#"}
            target="_blank"
            rel="noreferrer noopener"
            className={`${secondaryButtonClass()} mt-4 w-full`}
          >
            Open the official page
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        ) : null}
      </div>
    );
  }

  if (event.bookingState === "past") {
    return (
      <div className="rounded-md border border-line bg-surface p-5">
        <p className="eyebrow">Demo booking</p>
        <p className="mt-2 text-sm text-muted">This event has finished, so the demo allocation is closed.</p>
      </div>
    );
  }

  if (event.bookingState === "full") {
    return (
      <div className="rounded-md border border-line bg-surface p-5">
        <p className="eyebrow">Demo booking</p>
        <p className="mt-2 text-sm text-muted">
          The simulated allocation for this listing is full. No real seat exists behind it.
        </p>
        <button
          type="button"
          disabled
          className={`${primaryButtonClass()} mt-4 w-full`}
        >
          Demo allocation full
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-md border border-line bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Simulated booking</p>
          <p className="mt-2 font-display text-xl font-semibold text-ink">{priceLabel(event)}</p>
        </div>
        <span className="rounded-sm bg-accent/20 px-2 py-1 text-[0.62rem] font-bold uppercase tracking-[0.1em] text-ink">
          Demo only
        </span>
      </div>

      <p className="mt-2 text-sm leading-relaxed text-muted">
        This flow writes a booking to the local database. It takes no payment, sends nothing to an
        organiser, and reserves no real seat.
      </p>

      {seatsLeft !== null ? (
        <p className="mt-3 text-xs text-muted">
          {seatsLeft} simulated {seatsLeft === 1 ? "place" : "places"} left in this app.
        </p>
      ) : null}

      {user ? (
        <form
          className="mt-4 grid gap-3"
          onSubmit={(submitEvent) => {
            submitEvent.preventDefault();
            booking.mutate();
          }}
        >
          <label className="grid gap-1 text-xs font-semibold text-muted">
            Places
            <select
              value={quantity}
              onChange={(changeEvent) => setQuantity(Number(changeEvent.target.value))}
              className={fieldClass()}
            >
              {Array.from({ length: seatsLeft === null ? 6 : Math.max(1, Math.min(6, seatsLeft)) }).map(
                (_, index) => (
                  <option key={index + 1} value={index + 1}>
                    {index + 1} {index === 0 ? "place" : "places"}
                  </option>
                ),
              )}
            </select>
          </label>
          <button type="submit" disabled={booking.isPending} className={primaryButtonClass()}>
            <Ticket size={15} aria-hidden="true" />
            {booking.isPending ? "Creating demo booking" : "Create demo booking"}
          </button>
        </form>
      ) : (
        <Link
          to="/login"
          state={{ from: `/events/${event.slug}` }}
          className={`${primaryButtonClass()} mt-4 w-full`}
        >
          Sign in to try the demo booking
        </Link>
      )}

      <p className="mt-3 flex items-start gap-1.5 text-[0.7rem] leading-relaxed text-muted">
        <Info size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
        Cancelling from your bookings page returns the simulated place to the pool.
      </p>
    </div>
  );
}

export function EventDetailPage() {
  const { slug = "" } = useParams();
  const eventQuery = useQuery({
    queryKey: ["event", slug],
    queryFn: () => api<EventResponse>(`/api/events/${encodeURIComponent(slug)}`),
    enabled: Boolean(slug),
  });

  if (eventQuery.isLoading) {
    return (
      <PageSection className="py-14">
        <LoadingPanel label="Loading event" rows={4} />
      </PageSection>
    );
  }

  if (eventQuery.isError) {
    return (
      <PageSection className="py-14">
        <Link to="/explore" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft size={14} aria-hidden="true" /> Back to search
        </Link>
        <div className="mt-6">
          <ErrorPanel
            message={
              eventQuery.error instanceof Error
                ? eventQuery.error.message
                : "That event could not be loaded."
            }
            onRetry={() => void eventQuery.refetch()}
          />
        </div>
      </PageSection>
    );
  }

  const data = eventQuery.data;
  if (!data) {
    return (
      <PageSection className="py-14">
        <LoadingPanel label="Loading event" rows={4} />
      </PageSection>
    );
  }

  const { event, related, booking } = data;
  const sources = event.sources;
  const isObservance = event.eventType === "festival_observance";

  return (
    <PageSection className="pb-16">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 py-5 text-xs text-muted">
        <Link to="/" className="hover:text-ink">Home</Link>
        <span aria-hidden="true">/</span>
        <Link to={isObservance ? "/festivals" : "/explore"} className="hover:text-ink">
          {isObservance ? "Festivals and observances" : "Explore"}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-ink">{event.title}</span>
      </nav>

      <div className="grid overflow-hidden rounded-md border border-line bg-surface lg:grid-cols-[1.15fr_0.85fr]">
        <div className="relative min-h-[280px] overflow-hidden bg-surface-2">
          {event.image ? (
            <img
              src={event.image}
              alt={`Representative ${event.category.toLowerCase()} artwork for ${event.title}`}
              width={800}
              height={600}
              fetchPriority="high"
              className="h-full w-full object-cover"
            />
          ) : null}
          <span className="absolute left-4 top-4 rounded-[3px] bg-[#f6efe3] px-2.5 py-1.5 text-[0.62rem] font-bold uppercase tracking-[0.14em] text-[#211b15]">
            {event.category}
          </span>
          <span className="absolute bottom-4 left-4 rounded-[3px] bg-black/60 px-2 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.1em] text-white/90">
            {event.imageKind === "representative_artwork" ? "Representative artwork" : "Official image"}
          </span>
        </div>

        <div className="flex flex-col gap-5 p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2 text-[0.68rem] font-semibold uppercase tracking-[0.1em]">
            <span className="text-accent">{isObservance ? "Date-only observance" : "Public event"}</span>
            <span className="text-muted">·</span>
            <span className="text-verified">Source checked</span>
            {event.bookingState === "open" ? (
              <>
                <span className="text-muted">·</span>
                <span className="text-verified">Demo booking open</span>
              </>
            ) : null}
          </div>

          <div>
            <h1 className="font-display text-3xl font-extrabold leading-tight tracking-[-0.025em] text-ink sm:text-4xl">
              {event.title}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">{event.summary}</p>
          </div>

          <dl className="grid gap-2.5 border-y border-line-soft py-4 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Dates</dt>
              <dd className="text-right font-medium text-ink">{eventDate(event)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Time</dt>
              <dd className="text-right font-medium text-ink">
                {formatTimeRange(event.startTime, event.endTime, event.timePrecision)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Place</dt>
              <dd className="text-right font-medium text-ink">{placeLabel(event)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">State</dt>
              <dd className="text-right font-medium text-ink">{event.stateName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Entry</dt>
              <dd className="text-right font-medium text-ink">{priceLabel(event)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Verified</dt>
              <dd className="text-right font-medium text-ink">{formatDateTime(event.verifiedAt)}</dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-2">
            <SaveButton eventId={event.id} saved={event.saved} title={event.title} />
            {event.officialUrl ? (
              <a
                href={safeExternalUrl(event.officialUrl) ?? "#"}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex min-h-9 items-center gap-1.5 rounded border border-line px-2.5 text-xs text-muted hover:border-accent/60 hover:text-ink"
              >
                Official page
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-9 items-center rounded border border-line px-2.5 text-xs text-muted hover:border-accent/60 hover:text-ink"
            >
              Print this listing
            </button>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_0.9fr]">
        <div className="min-w-0">
          <section aria-labelledby="about-heading">
            <SectionHeading label="The record" title="What this is" />
            <div className="space-y-4 text-sm leading-relaxed text-muted sm:text-base">
              <p>{event.description}</p>
              {isObservance ? (
                <div className="rounded border border-accent/40 bg-accent/5 p-4 text-sm text-ink">
                  <p className="font-semibold">This is a date, not a programme.</p>
                  <p className="mt-1 text-muted">
                    The gazette confirms the observance date. It does not confirm a venue, ticket or
                    public event at a specific place. Regional celebrations may exist, but this
                    record does not claim them.
                  </p>
                </div>
              ) : null}
            </div>
          </section>

          <section aria-labelledby="source-heading" className="mt-10">
            <SectionHeading
              label="Evidence"
              title={`${sources.length} ${sources.length === 1 ? "source" : "sources"} on file`}
            />
            <ul className="grid gap-3">
              {sources.map((source) => (
                <li key={source.id} className="rounded border border-line bg-surface p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink">{source.publisher}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        Opened {formatDateTime(source.verifiedAt)}
                      </p>
                    </div>
                    <a
                      href={safeExternalUrl(source.url) ?? "#"}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 text-xs text-accent underline underline-offset-4"
                    >
                      Open source
                      <ExternalLink size={11} aria-hidden="true" />
                    </a>
                  </div>
                  <p className="mt-2 break-all text-[0.7rem] text-muted">{source.url}</p>
                  {source.supports.length ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {source.supports.map((item) => (
                        <span key={item} className="rounded-sm border border-line bg-surface-2 px-2 py-0.5 text-[0.65rem] text-muted">
                          {item}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {source.notes ? <p className="mt-2 text-xs leading-relaxed text-muted">{source.notes}</p> : null}
                </li>
              ))}
            </ul>
            <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-muted">
              <ShieldCheck size={13} className="mt-0.5 shrink-0 text-verified" aria-hidden="true" />
              A source is only listed after it was opened and the claim it supports was recorded.
              Re-check the official page before travelling.
            </p>
          </section>

          <section aria-labelledby="practical-heading" className="mt-10">
            <SectionHeading label="Practical" title="Before you go" />
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="rounded border border-line bg-surface p-4">
                <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">Location</dt>
                <dd className="mt-1 flex items-start gap-1.5 text-sm text-ink">
                  <MapPin size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>
                    {event.venue ? `${event.venue}, ` : ""}
                    {event.cityName ? `${event.cityName}, ` : ""}
                    {event.stateName}
                    {event.latitude !== null && event.longitude !== null ? (
                      <span className="mt-1 block text-xs text-muted">
                        {event.latitude.toFixed(4)}, {event.longitude.toFixed(4)}
                      </span>
                    ) : null}
                  </span>
                </dd>
              </div>
              <div className="rounded border border-line bg-surface p-4">
                <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">Entry and time</dt>
                <dd className="mt-1 text-sm text-ink">
                  {priceLabel(event)}
                  <span className="mt-1 block text-xs text-muted">
                    {formatTimeRange(event.startTime, event.endTime, event.timePrecision)}
                  </span>
                </dd>
              </div>
              <div className="rounded border border-line bg-surface p-4">
                <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">Catalogue status</dt>
                <dd className="mt-1 text-sm capitalize text-ink">{event.status}</dd>
              </div>
              <div className="rounded border border-line bg-surface p-4">
                <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">Image</dt>
                <dd className="mt-1 text-sm text-ink">
                  {event.imageCredit ?? "No image credit recorded."}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        <aside className="min-w-0 space-y-5">
          {event.fit ? <FitPanel fit={event.fit} /> : null}
          <BookingWidget event={event} seatsLeft={booking.seatsLeft} />

          {event.tags.length ? (
            <div className="rounded-md border border-line bg-surface p-5">
              <p className="eyebrow">Tags</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {event.tags.map((tag) => (
                  <Link
                    key={tag}
                    to={`/explore?q=${encodeURIComponent(tag)}`}
                    className="rounded-sm border border-line px-2 py-1 text-xs text-muted hover:border-accent/60 hover:text-ink"
                  >
                    {tag}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </aside>
      </div>

      {related.length ? (
        <section className="mt-12">
          <SectionHeading label="Keep looking" title="Related records" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <EventCard key={item.id} event={item} />
            ))}
          </div>
        </section>
      ) : null}
    </PageSection>
  );
}
