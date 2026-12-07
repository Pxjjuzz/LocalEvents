import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, ChevronDown, MapPin } from "lucide-react";
import { motion } from "motion/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { EventCardData } from "@led/shared";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { eventDate, eventDayBadge, placeLabel, priceLabel } from "../lib/format";

export function DateStamp({
  event,
  tone = "overlay",
}: {
  event: Pick<EventCardData, "startDate" | "endDate">;
  tone?: "overlay" | "surface";
}) {
  const badge = eventDayBadge(event);
  return (
    <span
      className={`inline-flex items-baseline gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold leading-none ${
        tone === "overlay"
          ? "border-white/20 bg-[#0B0C10]/85 text-[#F5F4F1]"
          : "border-line bg-surface-2 text-ink"
      }`}
      aria-hidden="true"
    >
      <span className="font-display text-sm font-bold">{badge.day}</span>
      <span className="uppercase tracking-[0.06em] opacity-85">{badge.month}</span>
    </span>
  );
}

export function SaveButton({
  eventId,
  saved,
  title,
  compact = false,
  overlay = false,
}: {
  eventId: number;
  saved: boolean;
  title: string;
  compact?: boolean;
  overlay?: boolean;
}) {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [localSaved, setLocalSaved] = useState(saved);

  useEffect(() => setLocalSaved(saved), [saved]);

  const mutation = useMutation({
    mutationFn: async (next: boolean) => {
      if (!user) throw new Error("Sign in to save an event.");
      if (next) {
        await api(`/api/saved/${eventId}`, { method: "POST" });
      } else {
        await api(`/api/saved/${eventId}`, { method: "DELETE" });
      }
      return next;
    },
    onSuccess: (next) => {
      setLocalSaved(next);
      notify(next ? `Saved "${title}".` : `Removed "${title}" from saved events.`);
      void queryClient.invalidateQueries({ queryKey: ["saved"] });
    },
    onError: (error) => {
      notify(error instanceof Error ? error.message : "Could not update saved events.", "error");
    },
  });

  const baseClass = overlay
    ? localSaved
      ? "border-accent bg-accent text-accent-ink"
      : "border-white/25 bg-[#0B0C10]/80 text-[#F5F4F1] hover:border-accent"
    : localSaved
      ? "border-accent bg-accent/15 text-ink"
      : "border-line bg-surface text-muted hover:border-accent hover:text-ink";

  if (!user) {
    return (
      <Link
        to="/login"
        className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${baseClass}`}
        aria-label={`Sign in to save ${title}`}
      >
        <Bookmark size={15} aria-hidden="true" />
        {compact ? null : <span>Save</span>}
      </Link>
    );
  }

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      transition={{ duration: 0.14 }}
      onClick={() => mutation.mutate(!localSaved)}
      disabled={mutation.isPending}
      aria-pressed={localSaved}
      aria-label={localSaved ? `Remove ${title} from saved events` : `Save ${title}`}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${baseClass}`}
    >
      <Bookmark size={15} aria-hidden="true" fill={localSaved ? "currentColor" : "none"} />
      {compact ? null : <span>{localSaved ? "Saved" : "Save"}</span>}
    </motion.button>
  );
}

export function EventCard({ event, priority = false }: { event: EventCardData; priority?: boolean }) {
  const [whyOpen, setWhyOpen] = useState(false);
  const place = placeLabel(event);
  const price = priceLabel(event);
  const fallbackImg = `/images/categories/${event.category.toLowerCase()}.svg`;
  const [imgSrc, setImgSrc] = useState(event.image ?? fallbackImg);

  useEffect(() => {
    setImgSrc(event.image ?? fallbackImg);
  }, [event.image, fallbackImg]);

  const showFit = event.fit?.mode === "personalised" && event.fit.score !== null;
  const reasons = event.fit?.reasons.slice(0, 2) ?? [];

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-accent/60">
      <div className="relative overflow-hidden bg-surface-2">
        <Link
          to={`/events/${event.slug}`}
          className="block focus-visible:outline-offset-[-3px]"
          aria-label={`${event.title}, ${eventDate(event)}`}
        >
          <img
            src={imgSrc}
            onError={() => {
              if (imgSrc !== fallbackImg) setImgSrc(fallbackImg);
            }}
            alt={`Representative ${event.category.toLowerCase()} illustration for ${event.title}`}
            width={800}
            height={600}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0B0C10]/75 to-transparent"
            aria-hidden="true"
          />
        </Link>

        <div className="pointer-events-none absolute left-3 top-3">
          <DateStamp event={event} />
        </div>

        <div className="absolute right-3 top-3 z-10">
          <SaveButton eventId={event.id} saved={event.saved} title={event.title} compact overlay />
        </div>

        <span className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-[#0B0C10]/80 px-2 py-0.5 text-[0.7rem] font-medium text-[#F5F4F1]">
          {event.category}
          {event.eventType === "festival_observance" ? " · Observance" : ""}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-display text-[1.08rem] font-bold leading-snug tracking-[-0.015em] text-ink">
          <Link to={`/events/${event.slug}`} className="hover:text-accent">
            {event.title}
          </Link>
        </h3>

        <p className="mt-1.5 flex items-start gap-1.5 text-xs text-muted">
          <MapPin size={13} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
          <span className="line-clamp-1">{place}</span>
        </p>

        <div className="mt-auto pt-3">
          <div className="flex items-center justify-between gap-2 border-t border-line-soft pt-3 text-xs">
            <span className="text-muted">{eventDate(event)}</span>
            <span className="font-semibold text-ink">{price}</span>
          </div>

          {showFit ? (
            <div className="mt-2.5 border-t border-line-soft pt-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-verified">
                  {Math.round(event.fit!.score!)}/100 fit
                </span>
                {reasons.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setWhyOpen((open) => !open)}
                    aria-expanded={whyOpen}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                  >
                    <span>Why this fits</span>
                    <ChevronDown
                      size={13}
                      className={`transition-transform ${whyOpen ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                ) : null}
              </div>
              {whyOpen && reasons.length > 0 ? (
                <ul className="mt-2 grid gap-1 text-xs text-muted">
                  {reasons.map((reason, idx) => (
                    <li key={idx}>• {reason}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export function EventRow({ event }: { event: EventCardData }) {
  const badge = eventDayBadge(event);
  return (
    <article className="group grid grid-cols-[52px_1fr] gap-4 border-b border-line py-4 sm:grid-cols-[64px_1fr_auto] sm:items-center">
      <div className="text-center">
        <p className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-muted">{badge.month}</p>
        <p className="font-display text-2xl font-extrabold leading-none text-ink">{badge.day}</p>
        <p className="mt-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.08em] text-muted">{badge.weekday}</p>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium">
          <span className="text-accent">{event.category}</span>
          <span className="text-muted">
            {event.eventType === "festival_observance" ? "Observance" : "Public event"}
          </span>
          {event.fit?.mode === "personalised" && event.fit.score !== null ? (
            <span className="text-verified">{Math.round(event.fit.score)}/100 fit</span>
          ) : null}
        </div>
        <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-ink sm:text-xl">
          <Link to={`/events/${event.slug}`} className="hover:text-accent">
            {event.title}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-muted">
          {event.cityName ?? event.stateName}
          {event.venue ? ` · ${event.venue}` : ""}
        </p>
      </div>
      <div className="col-span-2 flex items-center justify-between gap-3 border-t border-line-soft pt-2 sm:col-span-1 sm:border-0 sm:pt-0">
        <span className="text-sm font-semibold text-ink">{priceLabel(event)}</span>
        <SaveButton eventId={event.id} saved={event.saved} title={event.title} compact />
      </div>
    </article>
  );
}
