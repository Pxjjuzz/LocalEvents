import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import gsap from "gsap";
import { CalendarDays, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { CATEGORIES } from "@led/shared";
import type { EventCardData } from "@led/shared";
import { api } from "../lib/api";
import type { MetaResponse, RecommendationsResponse, Rail } from "../lib/types";
import { SearchBar } from "../components/SearchBar";
import { EventCard } from "../components/EventCard";
import { ErrorPanel, LoadingPanel, PageSection } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { eventDate, placeLabel, priceLabel } from "../lib/format";

function EditorialHero({ featured }: { featured: EventCardData[] }) {
  const [index, setIndex] = useState(0);
  const heroRef = useRef<HTMLElement | null>(null);
  const active = featured[index] ?? null;

  useEffect(() => {
    if (index >= featured.length && featured.length > 0) {
      setIndex(0);
    }
  }, [featured.length, index]);

  useEffect(() => {
    const node = heroRef.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.from("[data-hero-reveal]", {
        y: 14,
        opacity: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }, node);
    return () => ctx.revert();
  }, [active?.id]);

  if (!active) {
    return (
      <section className="mx-auto w-full max-w-[1440px] px-4 pt-5 sm:px-6 lg:px-10">
        <div className="relative flex min-h-[340px] flex-col justify-end overflow-hidden rounded-[20px] border border-line bg-surface p-6 sm:min-h-[420px] sm:p-10">
          <p className="eyebrow">AI-Based Personalised Local Events and Festival Discovery</p>
          <h1 className="display mt-3 max-w-2xl text-[2.125rem] font-extrabold text-ink sm:text-5xl">
            No upcoming verified events in the local catalogue yet.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
            This catalogue only publishes verified records with real dates and sources. Browse all
            states or open the admin import tool to add verified listings.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/explore"
              className="inline-flex min-h-11 items-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink"
            >
              Browse catalogue
            </Link>
            <Link
              to="/festivals"
              className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface-2 px-5 text-sm font-semibold text-ink"
            >
              Explore festivals by state
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const fallbackImg = `/images/categories/${active.category.toLowerCase()}.svg`;

  return (
    <section ref={heroRef} className="mx-auto w-full max-w-[1440px] px-4 pt-4 sm:px-6 lg:px-10 lg:pt-6">
      <div className="relative overflow-hidden rounded-[20px] border border-line bg-[#0B0C10]">
        <div className="relative min-h-[380px] sm:min-h-[440px] lg:h-[480px]">
          <img
            src={active.image ?? fallbackImg}
            onError={(e) => {
              const target = e.currentTarget;
              if (!target.src.endsWith(fallbackImg)) target.src = fallbackImg;
            }}
            alt={`Representative ${active.category.toLowerCase()} artwork for ${active.title}`}
            width={1440}
            height={520}
            fetchPriority="high"
            loading="eager"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0B0C10] via-[#0B0C10]/65 to-[#0B0C10]/20"
            aria-hidden="true"
          />

          <div className="relative z-10 flex h-full min-h-[380px] flex-col justify-between p-5 sm:min-h-[440px] sm:p-8 lg:min-h-[480px] lg:p-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="rounded-lg border border-white/15 bg-[#0B0C10]/75 px-3 py-1.5 text-xs font-medium text-[#F5F4F1]">
                AI-Based Personalised Local Events and Festival Discovery
              </p>

              {featured.length > 1 ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIndex((prev) => (prev - 1 + featured.length) % featured.length)}
                    className="grid h-11 w-11 place-items-center rounded-xl border border-white/20 bg-[#0B0C10]/75 text-[#F5F4F1] transition-colors hover:border-[#FFBE6B]"
                    aria-label="Previous featured event"
                  >
                    <ChevronLeft size={18} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIndex((prev) => (prev + 1) % featured.length)}
                    className="grid h-11 w-11 place-items-center rounded-xl border border-white/20 bg-[#0B0C10]/75 text-[#F5F4F1] transition-colors hover:border-[#FFBE6B]"
                    aria-label="Next featured event"
                  >
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>
                </div>
              ) : null}
            </div>

            <div className="max-w-3xl pt-12">
              <p data-hero-reveal className="text-xs font-semibold uppercase tracking-[0.08em] text-[#FFBE6B]">
                {active.category}
                {active.eventType === "festival_observance" ? " · Date-only observance" : " · Featured listing"}
              </p>
              <h1
                data-hero-reveal
                className="display mt-2 text-[2.125rem] font-extrabold text-[#F5F4F1] sm:text-5xl lg:text-[3.5rem]"
              >
                {active.title}
              </h1>
              <div
                data-hero-reveal
                className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#E2E0DA]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={15} className="text-[#FFBE6B]" aria-hidden="true" />
                  {eventDate(active)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={15} className="text-[#FFBE6B]" aria-hidden="true" />
                  {placeLabel(active)}
                </span>
                <span className="font-semibold text-[#F5F4F1]">{priceLabel(active)}</span>
              </div>
              <div data-hero-reveal className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to={`/events/${active.slug}`}
                  className="inline-flex min-h-11 items-center rounded-xl bg-[#FFBE6B] px-5 text-sm font-semibold text-[#17120D] transition-colors hover:brightness-95"
                >
                  View event
                </Link>
                <Link
                  to="/explore"
                  className="inline-flex min-h-11 items-center rounded-xl border border-white/25 bg-[#0B0C10]/70 px-5 text-sm font-semibold text-[#F5F4F1] transition-colors hover:border-[#FFBE6B]"
                >
                  Browse all events
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function RailRow({ rail }: { rail: Rail }) {
  const trackRef = useRef<HTMLDivElement | null>(null);

  function scroll(direction: -1 | 1) {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * Math.min(track.clientWidth * 0.85, 720), behavior: "smooth" });
  }

  if (rail.items.length === 0) return null;

  return (
    <section aria-labelledby={`rail-${rail.key}`} className="py-7">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{rail.mode === "personalised" ? "Personalised ranking" : "Verified catalogue"}</p>
          <h2
            id={`rail-${rail.key}`}
            className="mt-1 font-display text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[1.75rem]"
          >
            {rail.title}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">{rail.subtitle}</p>
        </div>
        <div className="hidden shrink-0 gap-2 sm:flex">
          <button
            type="button"
            onClick={() => scroll(-1)}
            className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:border-accent hover:text-ink"
            aria-label={`Scroll ${rail.title} left`}
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scroll(1)}
            className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:border-accent hover:text-ink"
            aria-label={`Scroll ${rail.title} right`}
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="rail-scroll -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0"
        tabIndex={0}
        aria-label={`${rail.title} results`}
      >
        {rail.items.map((event) => (
          <div key={event.id} className="w-[276px] shrink-0 snap-start sm:w-[308px]">
            <EventCard event={event} />
          </div>
        ))}
      </div>
    </section>
  );
}

export function HomePage() {
  const { user } = useAuth();
  const recommendations = useQuery({
    queryKey: ["recommendations", "home"],
    queryFn: () => api<RecommendationsResponse>("/api/recommendations?surface=home"),
  });
  const meta = useQuery({
    queryKey: ["meta"],
    queryFn: () => api<MetaResponse>("/api/meta"),
    staleTime: 10 * 60_000,
  });

  const rails = recommendations.data?.rails ?? [];
  const personal = recommendations.data?.personalisation;

  const featuredMap = new Map<number, EventCardData>();
  for (const rail of rails) {
    for (const item of rail.items) {
      if (!featuredMap.has(item.id)) featuredMap.set(item.id, item);
      if (featuredMap.size >= 4) break;
    }
    if (featuredMap.size >= 4) break;
  }
  const featured = Array.from(featuredMap.values());

  return (
    <>
      <EditorialHero featured={featured} />

      <PageSection className="pt-6 pb-2">
        <div className="max-w-3xl">
          <SearchBar />
        </div>

        <nav aria-label="Categories" className="rail-scroll -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
          {CATEGORIES.map((category) => (
            <Link
              key={category}
              to={`/explore?category=${encodeURIComponent(category)}`}
              className="inline-flex min-h-11 shrink-0 items-center rounded-xl border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-accent hover:bg-surface-2"
            >
              {category}
            </Link>
          ))}
        </nav>

        {personal ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3">
            <p className="text-sm text-muted">{personal.reason}</p>
            {!personal.ready ? (
              <Link
                to={user ? "/onboarding" : "/signup"}
                className="text-sm font-semibold text-accent underline underline-offset-4"
              >
                {user ? "Set your interests" : "Sign in to personalise"}
              </Link>
            ) : (
              <Link to="/profile" className="text-sm font-medium text-ink underline underline-offset-4 hover:text-accent">
                Edit preferences
              </Link>
            )}
          </div>
        ) : null}
      </PageSection>

      <PageSection className="pb-12 pt-2">
        {recommendations.isLoading ? <LoadingPanel label="Loading events" rows={3} /> : null}
        {recommendations.isError ? (
          <ErrorPanel
            message="The local catalogue API could not be reached."
            onRetry={() => void recommendations.refetch()}
          />
        ) : null}

        {rails.map((rail) => (
          <RailRow key={rail.key} rail={rail} />
        ))}

        {!recommendations.isLoading && !recommendations.isError && meta.data ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-xs text-muted">
            <p>
              Showing {meta.data.catalogue.upcoming} verified upcoming records across {meta.data.states.length} listed Indian states and union territories.
            </p>
            <Link to="/about" className="font-medium text-ink underline underline-offset-4 hover:text-accent">
              How verification and ranking work
            </Link>
          </div>
        ) : null}
      </PageSection>
    </>
  );
}
