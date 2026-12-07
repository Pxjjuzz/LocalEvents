import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import type { RecommendationsResponse, SearchResponse } from "../lib/types";
import { EventCard, EventRow } from "../components/EventCard";
import { EmptyPanel, ErrorPanel, LoadingPanel, PageIntro, PageSection, SectionHeading } from "../components/ui";
import { monthLabel } from "../lib/format";

export function FestivalsPage() {
  const recommendations = useQuery({
    queryKey: ["recommendations", "festivals"],
    queryFn: () => api<RecommendationsResponse>("/api/recommendations?surface=festivals"),
  });

  const observances = useQuery({
    queryKey: ["festival-observances"],
    queryFn: () =>
      api<SearchResponse>("/api/search?eventType=festival_observance&sort=date&pageSize=48"),
  });

  const grouped = new Map<string, SearchResponse["items"]>();
  for (const event of observances.data?.items ?? []) {
    const key = event.startDate.slice(0, 7);
    grouped.set(key, [...(grouped.get(key) ?? []), event]);
  }

  const publicRails = (recommendations.data?.rails ?? []).filter((rail) => rail.key !== "this-weekend");

  return (
    <PageSection className="pb-16">
      <PageIntro
        eyebrow="Festivals and observances"
        title="The calendar, separated honestly."
        lead="A public festival has a venue, organisers and often a programme. A gazette observance is a date. They sit beside each other here, but they are never dressed up as the same kind of record."
        aside={
          <div className="rounded border border-line bg-surface px-4 py-3 text-sm">
            <p className="font-semibold text-ink">Two kinds of record</p>
            <p className="mt-1 text-muted">Public event: listing and sources.</p>
            <p className="text-muted">Observance: date and gazette only.</p>
          </div>
        }
      />

      <div className="space-y-2 pt-4">
        {recommendations.isLoading ? <LoadingPanel label="Loading festival picks" rows={3} /> : null}
        {recommendations.isError ? (
          <ErrorPanel
            message="Festival picks could not be loaded."
            onRetry={() => void recommendations.refetch()}
          />
        ) : null}

        {publicRails.map((rail) =>
          rail.items.length ? (
            <section key={rail.key} aria-labelledby={`festival-${rail.key}`} className="py-8">
              <SectionHeading
                label={rail.mode === "personalised" ? "Ranked for you" : "From the catalogue"}
                title={rail.title}
                action={
                  <Link
                    to="/explore?eventType=public_event"
                    className="text-sm text-muted underline underline-offset-4 hover:text-ink"
                  >
                    See every public event
                  </Link>
                }
              />
              <p className="mb-4 -mt-3 text-sm text-muted">{rail.subtitle}</p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {rail.items.slice(0, 6).map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            </section>
          ) : null,
        )}
      </div>

      <section className="py-8">
        <SectionHeading
          label="Date-only"
          title="Gazette observances"
          action={
            <Link to="/calendar" className="text-sm text-muted underline underline-offset-4 hover:text-ink">
              See them in the month view
            </Link>
          }
        />
        <p className="-mt-3 mb-5 max-w-3xl text-sm leading-relaxed text-muted">
          These dates come from the central government holiday list for 2027. They mark a day, not
          a ticketed programme. Regional observances appear where the gazette names them, including
          the restricted-holiday list.
        </p>

        {observances.isLoading ? <LoadingPanel label="Loading observances" rows={5} /> : null}
        {observances.isError ? (
          <ErrorPanel
            message="Observances could not be loaded."
            onRetry={() => void observances.refetch()}
          />
        ) : null}
        {observances.data && observances.data.items.length === 0 ? (
          <EmptyPanel
            title="No observances in the catalogue yet."
            body="The gazette records are seeded from the official holiday list. If this is empty, the database has not been seeded."
          />
        ) : null}

        <div className="grid gap-10 lg:grid-cols-2">
          {[...grouped.entries()].map(([month, items]) => (
            <div key={month}>
              <h3 className="mb-1 border-b-2 border-accent/50 pb-2 font-display text-lg font-semibold text-ink">
                {monthLabel(month)}
              </h3>
              <div>
                {items.map((event) => (
                  <EventRow key={event.id} event={event} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-md border border-line bg-surface/50 p-5 sm:p-7">
        <h2 className="font-display text-xl font-semibold text-ink">Why the list is short</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
          A festival is only published when its dates can be opened on an organiser or government
          page. Regional fairs without a current public date are left out rather than estimated.
          Where two official pages disagree, the record notes the conflict instead of choosing
          silently.
        </p>
      </section>
    </PageSection>
  );
}
