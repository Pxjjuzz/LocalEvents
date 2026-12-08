import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import gsap from "gsap";
import {
  ArrowRight,
  Bookmark,
  CalendarDays,
  Check,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Ticket,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { WEIGHTS } from "@led/shared";
import type { EventCardData } from "@led/shared";
import { api } from "../lib/api";
import type { MetaResponse, RecommendationsResponse } from "../lib/types";
import { SearchBar } from "../components/SearchBar";
import { EventCard } from "../components/EventCard";
import { PageSection } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { eventDate, placeLabel } from "../lib/format";

const FESTIVAL_ART = "/images/categories/festival.svg";

const FACTOR_LABELS: Record<string, string> = {
  interest: "Your interests",
  behaviour: "Recent saves and views",
  distance: "Distance from you",
  budget: "Budget fit",
  schedule: "Schedule fit",
  upcoming: "Sooner rather than later",
};

const FEATURES: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Search,
    title: "Plain-language search",
    body: "Ask for “free culture in Delhi this weekend”. The parser shows what it understood as removable chips instead of guessing silently.",
  },
  {
    icon: ShieldCheck,
    title: "Verified before published",
    body: "Every published record carries an opened official or organiser source and the date it was checked. No source, no listing.",
  },
  {
    icon: SlidersHorizontal,
    title: "Ranking you can inspect",
    body: "Six weighted factors, shown per event. If a factor cannot be computed honestly, it is dropped and the rest are renormalised.",
  },
  {
    icon: CalendarDays,
    title: "Festivals kept honest",
    body: "Ticketed public events and date-only gazette observances are separated, never dressed up as the other.",
  },
  {
    icon: Bookmark,
    title: "Save, plan, and map",
    body: "Saved lists, a month calendar, and a map that falls back to a grouped list when tiles are offline.",
  },
  {
    icon: Ticket,
    title: "Demo bookings, labelled",
    body: "Try the booking flow on one record. It creates a local reference, takes no payment, and reserves no real seat.",
  },
];

const STEPS: { title: string; body: string }[] = [
  {
    title: "Describe the outing",
    body: "Search in plain language, or set state, city, category, budget, distance and dates explicitly.",
  },
  {
    title: "Say what you like",
    body: "Interests, home city, budget and schedule feed a deterministic score. Guests see general discovery with no invented match.",
  },
  {
    title: "Check the source and go",
    body: "Open the official page linked on the listing. A verified record is a snapshot, not a guarantee.",
  },
];

const WILL_SEE = [
  "The source URL and verification date on every listing.",
  "“Price not published” when the organiser has not said.",
  "A note when two official sources disagree.",
  "Category artwork labelled as representative, not event photography.",
];

const WONT_SEE = [
  "Invented events, venues, prices or times.",
  "Paid placement disguised as a recommendation.",
  "A number score when there is no evidence to compute one.",
  "A real ticket, payment, or reserved seat.",
];

function FitBreakdown() {
  return (
    <div className="p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow">How a fit is built</p>
        <span className="rounded-md border border-line bg-surface-2 px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.06em] text-muted">
          Deterministic
        </span>
      </div>
      <ul className="mt-3 grid gap-2.5">
        {Object.entries(WEIGHTS).map(([key, value]) => {
          const percent = Math.round(value * 100);
          return (
            <li key={key}>
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-muted">{FACTOR_LABELS[key] ?? key}</span>
                <span className="font-semibold text-ink">{percent}%</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 border-t border-line-soft pt-3 text-xs leading-relaxed text-muted">
        Unavailable factors are dropped and the remaining weights renormalised. Nothing is guessed.
      </p>
    </div>
  );
}

function LandingHero({ featured }: { featured: EventCardData[] }) {
  const heroRef = useRef<HTMLElement | null>(null);
  const hero = featured[0] ?? null;
  const categoryArt = hero ? `/images/categories/${hero.category.toLowerCase()}.svg` : FESTIVAL_ART;
  const [imgSrc, setImgSrc] = useState(hero?.image ?? categoryArt);

  useEffect(() => {
    setImgSrc(hero?.image ?? categoryArt);
  }, [hero?.image, categoryArt]);

  useEffect(() => {
    const node = heroRef.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.from("[data-landing-reveal]", {
        y: 16,
        opacity: 0,
        duration: 0.6,
        stagger: 0.07,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }, node);
    return () => ctx.revert();
  }, []);

  const previewHref = hero ? `/events/${hero.slug}` : "/explore";

  return (
    <section ref={heroRef} className="relative overflow-hidden border-b border-line">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute -right-32 -top-40 h-[26rem] w-[26rem] rounded-full bg-accent/10 blur-3xl" />
        <div className="absolute -left-40 top-48 h-80 w-80 rounded-full bg-verified/10 blur-3xl" />
      </div>

      <PageSection className="relative grid gap-12 py-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-20">
        <div className="min-w-0">
          <p
            data-landing-reveal
            className="inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted"
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-verified" aria-hidden="true" />
            <span className="min-w-0">AI-Based Personalised Local Events and Festival Discovery</span>
          </p>

          <h1
            data-landing-reveal
            className="display mt-5 text-[2.4rem] font-extrabold text-ink sm:text-6xl"
          >
            Verified Indian events, ranked with the working shown.
          </h1>

          <p data-landing-reveal className="mt-5 max-w-xl text-base leading-relaxed text-muted">
            A small, hand-checked catalogue of festivals, observances and public events across India —
            with plain-language search and a deterministic recommender you can inspect.
          </p>

          <div data-landing-reveal className="mt-7 max-w-xl">
            <SearchBar placeholder="Search cities, categories, budgets or dates" />
          </div>

          <div data-landing-reveal className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              to="/explore"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors hover:brightness-95"
            >
              Browse the catalogue
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link
              to="/about"
              className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-5 text-sm font-semibold text-ink transition-colors hover:border-accent hover:bg-surface-2"
            >
              How ranking works
            </Link>
          </div>

          <p data-landing-reveal className="mt-5 text-xs text-muted">
            No cloud services · No LLM calls · No paid placement
          </p>
        </div>

        <figure data-landing-reveal className="relative min-w-0">
          <div
            className="absolute -inset-3 rounded-[28px] bg-accent/10 blur-2xl"
            aria-hidden="true"
          />
          <div className="relative overflow-hidden rounded-2xl border border-line bg-surface card-shadow">
            <Link
              to={previewHref}
              className="group relative block aspect-[16/10] overflow-hidden bg-surface-2"
              aria-label={hero ? `${hero.title}, ${eventDate(hero)}` : "Browse the verified catalogue"}
            >
              <img
                src={imgSrc}
                onError={() => {
                  if (imgSrc !== categoryArt) setImgSrc(categoryArt);
                }}
                alt={
                  hero
                    ? `Representative ${hero.category.toLowerCase()} artwork for ${hero.title}`
                    : "Representative festival artwork"
                }
                width={800}
                height={500}
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0C10] via-[#0B0C10]/55 to-transparent"
                aria-hidden="true"
              />
              <div className="absolute inset-x-0 bottom-0 p-4">
                <span className="inline-flex items-center gap-1 rounded-md bg-[#0B0C10]/80 px-2 py-0.5 text-[0.7rem] font-medium text-[#F5F4F1]">
                  {hero ? hero.category : "Catalogue"}
                  {hero?.eventType === "festival_observance" ? " · Observance" : ""}
                </span>
                <h2 className="mt-1.5 line-clamp-2 font-display text-xl font-bold leading-snug text-[#F5F4F1]">
                  {hero ? hero.title : "Verified records only"}
                </h2>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#E2E0DA]">
                  {hero ? (
                    <>
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays size={13} className="text-[#FFBE6B]" aria-hidden="true" />
                        {eventDate(hero)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={13} className="text-[#FFBE6B]" aria-hidden="true" />
                        {placeLabel(hero)}
                      </span>
                    </>
                  ) : (
                    "Open the catalogue to browse every state"
                  )}
                </p>
              </div>
            </Link>
            <FitBreakdown />
          </div>
          <figcaption className="sr-only">
            A featured catalogue record beside the weighted factors behind its fit score.
          </figcaption>
        </figure>
      </PageSection>
    </section>
  );
}

export function LandingPage() {
  const { user } = useAuth();
  const meta = useQuery({
    queryKey: ["meta"],
    queryFn: () => api<MetaResponse>("/api/meta"),
    staleTime: 10 * 60_000,
  });
  const recommendations = useQuery({
    queryKey: ["recommendations", "home"],
    queryFn: () => api<RecommendationsResponse>("/api/recommendations?surface=home"),
  });

  const catalogue = meta.data?.catalogue;
  const citiesMapped =
    meta.data?.cities.filter((city) => city.latitude !== null && city.longitude !== null).length ?? 0;

  const stats = [
    {
      label: "Verified upcoming",
      value: catalogue ? String(catalogue.upcoming) : "—",
      note: "records with an opened source",
    },
    {
      label: "Public events",
      value: catalogue ? String(catalogue.publicEvents) : "—",
      note: "venue and programme confirmed",
    },
    {
      label: "States and UTs",
      value: meta.data ? String(meta.data.states.length) : "—",
      note: "available as filters",
    },
    {
      label: "Cities mapped",
      value: meta.data ? String(citiesMapped) : "—",
      note: "with coordinates and aliases",
    },
  ];

  const featured: EventCardData[] = [];
  for (const rail of recommendations.data?.rails ?? []) {
    for (const item of rail.items) {
      if (featured.length >= 3) break;
      if (!featured.some((event) => event.id === item.id)) featured.push(item);
    }
    if (featured.length >= 3) break;
  }

  return (
    <div className="pb-16">
      <LandingHero featured={featured} />

      <PageSection className="pt-10">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-surface px-5 py-5">
              <dt className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-muted">
                {stat.label}
              </dt>
              <dd className="mt-1.5">
                <span className="block font-display text-3xl font-extrabold text-ink">{stat.value}</span>
                <span className="mt-1 block text-xs text-muted">{stat.note}</span>
              </dd>
            </div>
          ))}
        </dl>
      </PageSection>

      <PageSection className="py-12 sm:py-16">
        <header className="max-w-2xl">
          <p className="eyebrow">What you get</p>
          <h2 className="display mt-2 text-3xl font-extrabold text-ink sm:text-4xl">
            Built for a night out, not a data harvest.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
            The catalogue is small on purpose. Every feature below exists to make the limits visible,
            so a listing is either checked or clearly marked as unknown.
          </p>
        </header>

        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <li
                key={feature.title}
                className="rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-accent/60"
              >
                <span className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface-2 text-accent">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-lg font-bold text-ink">{feature.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{feature.body}</p>
              </li>
            );
          })}
        </ul>
      </PageSection>

      <PageSection className="pb-12 sm:pb-16">
        <header className="max-w-2xl">
          <p className="eyebrow">How it works</p>
          <h2 className="display mt-2 text-3xl font-extrabold text-ink sm:text-4xl">
            Three steps, no black box.
          </h2>
        </header>

        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="border-t border-line pt-4">
              <p className="font-display text-3xl font-extrabold text-accent">
                {String(index + 1).padStart(2, "0")}
              </p>
              <h3 className="mt-2 font-display text-lg font-bold text-ink">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </PageSection>

      <PageSection className="pb-12 sm:pb-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">In the catalogue now</p>
            <h2 className="display mt-2 text-3xl font-extrabold text-ink sm:text-4xl">
              Verified records, ready to open.
            </h2>
          </div>
          <Link
            to="/explore"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-accent hover:bg-surface-2"
          >
            Browse all events
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-8">
          {recommendations.isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="h-72 rounded-2xl border border-line-soft shimmer" />
              ))}
            </div>
          ) : null}

          {recommendations.isError ? (
            <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center">
              <h3 className="font-display text-lg font-semibold text-ink">
                Featured records need the local API.
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                The catalogue is served by the API process on this machine. Start it, then open the
                catalogue to browse every verified record.
              </p>
              <Link
                to="/explore"
                className="mt-5 inline-flex min-h-11 items-center rounded-xl border border-line bg-surface-2 px-4 text-sm font-semibold text-ink transition-colors hover:border-accent"
              >
                Open the catalogue
              </Link>
            </div>
          ) : null}

          {!recommendations.isLoading && !recommendations.isError && featured.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center">
              <h3 className="font-display text-lg font-semibold text-ink">
                No upcoming verified records right now.
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                The catalogue only publishes records with real dates and sources. Browse by state to
                see where coverage stands.
              </p>
              <Link
                to="/explore"
                className="mt-5 inline-flex min-h-11 items-center rounded-xl border border-line bg-surface-2 px-4 text-sm font-semibold text-ink transition-colors hover:border-accent"
              >
                Browse the catalogue
              </Link>
            </div>
          ) : null}

          {featured.length > 0 ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((event, index) => (
                <li key={event.id} className="min-w-0">
                  <EventCard event={event} priority={index === 0} />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </PageSection>

      <PageSection className="pb-12 sm:pb-16">
        <header className="max-w-2xl">
          <p className="eyebrow">The honest part</p>
          <h2 className="display mt-2 text-3xl font-extrabold text-ink sm:text-4xl">
            What the catalogue will and will not claim.
          </h2>
        </header>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-line bg-surface p-6">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg border border-verified/40 bg-verified/10 text-verified">
                <Check size={16} aria-hidden="true" />
              </span>
              <h3 className="font-display text-lg font-bold text-ink">What you will see</h3>
            </div>
            <ul className="mt-4 grid gap-2.5">
              {WILL_SEE.map((item) => (
                <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-muted">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-verified" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-6">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg border border-danger/40 bg-danger/10 text-danger">
                <X size={16} aria-hidden="true" />
              </span>
              <h3 className="font-display text-lg font-bold text-ink">What you will not see</h3>
            </div>
            <ul className="mt-4 grid gap-2.5">
              {WONT_SEE.map((item) => (
                <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-muted">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-danger" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </PageSection>

      <PageSection>
        <section
          aria-labelledby="landing-cta"
          className="rounded-3xl border border-line bg-surface-2 px-6 py-10 sm:px-10"
        >
          <div className="grid gap-6 md:grid-cols-[1.4fr_1fr] md:items-center">
            <div>
              <p className="eyebrow">Get started</p>
              <h2 id="landing-cta" className="display mt-2 text-3xl font-extrabold text-ink sm:text-4xl">
                Start with what is actually on.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                Browse the verified catalogue, or create a local account to rank it against your
                interests. Accounts, saves and bookings stay in one SQLite file on this machine.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 md:justify-end">
              <Link
                to="/explore"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors hover:brightness-95"
              >
                Browse the catalogue
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                to={user ? "/profile" : "/signup"}
                className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-5 text-sm font-semibold text-ink transition-colors hover:border-accent"
              >
                {user ? "Open your profile" : "Create an account"}
              </Link>
            </div>
          </div>
        </section>
      </PageSection>
    </div>
  );
}
