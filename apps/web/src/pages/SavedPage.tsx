import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { SavedResponse } from "../lib/types";
import { EventCard } from "../components/EventCard";
import { EmptyPanel, ErrorPanel, LoadingPanel, PageIntro, PageSection } from "../components/ui";
import { formatDateTime } from "../lib/format";

export function SavedPage() {
  const saved = useQuery({
    queryKey: ["saved"],
    queryFn: () => api<SavedResponse>("/api/saved"),
  });

  return (
    <PageSection className="pb-16">
      <PageIntro
        eyebrow="Your list"
        title="Saved events"
        lead="Saving writes a row in the local database. Removing it is immediate, and the action feeds your activity signal unless history is switched off."
        aside={
          <div className="rounded border border-line bg-surface px-4 py-3">
            <p className="text-xs text-muted">Saved records</p>
            <p className="font-display text-4xl font-extrabold text-ink">{saved.data?.total ?? "…"}</p>
          </div>
        }
      />

      <div className="pt-8">
        {saved.isLoading ? <LoadingPanel label="Loading saved events" rows={4} /> : null}
        {saved.isError ? (
          <ErrorPanel message="Your saved list could not be loaded." onRetry={() => void saved.refetch()} />
        ) : null}

        {saved.data && saved.data.items.length === 0 ? (
          <EmptyPanel
            title="Nothing saved yet."
            body="Use the bookmark on any event card. Saved events stay here even after they finish, so you can look back at what you missed or what you attended."
            action={{ to: "/explore", label: "Find something to save" }}
          />
        ) : null}

        {saved.data && saved.data.items.length > 0 ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {saved.data.items.map((item) => (
                <div key={item.card.id}>
                  <EventCard event={item.card} />
                  <p className="mt-1.5 px-1 text-[0.68rem] text-muted">
                    Saved {formatDateTime(item.savedAt)}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-6 text-xs text-muted">
              Finished events stay visible here but are marked past on their listing.{" "}
              <Link to="/bookings" className="underline underline-offset-4 hover:text-ink">
                See your demo bookings
              </Link>
              .
            </p>
          </>
        ) : null}
      </div>
    </PageSection>
  );
}
