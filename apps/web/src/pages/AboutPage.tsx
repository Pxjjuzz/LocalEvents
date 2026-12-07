import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { WEIGHTS } from "@led/shared";
import { api } from "../lib/api";
import type { MetaResponse } from "../lib/types";
import { PageIntro, PageSection, SectionHeading } from "../components/ui";
import { formatDate } from "../lib/format";

export function AboutPage() {
  const meta = useQuery({
    queryKey: ["meta"],
    queryFn: () => api<MetaResponse>("/api/meta"),
    staleTime: 10 * 60_000,
  });

  const catalogue = meta.data?.catalogue;

  return (
    <PageSection className="max-w-5xl pb-16">
      <PageIntro
        eyebrow="About this project"
        title="A small catalogue with its working shown."
        lead="AI-Based Personalised Local Events and Festival Discovery is a local-first demonstration. It runs on your machine, uses a real SQLite database, and refuses to invent a listing when the source is missing."
      />

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="min-w-0 space-y-10">
          <section aria-labelledby="scope-heading">
            <SectionHeading label="Scope" title="What is in the catalogue" />
            <div className="space-y-4 text-sm leading-relaxed text-muted sm:text-base">
              <p>
                The seed contains {catalogue?.upcoming ?? "the"} upcoming records: {catalogue?.publicEvents ?? "some"}{" "}
                public events and {catalogue?.observances ?? "some"} date-only observances. All 36
                states and union territories are available as filters, even where the catalogue has
                no current record, so the gap is visible rather than hidden.
              </p>
              <p>
                A public event is published only after an official organiser page, government press
                release or gazette notification confirms its dates. A gazette observance is kept as a
                date, with no invented venue or ticket. When two official sources disagree, the
                record says so in its notes.
              </p>
              <p>
                The dataset is deliberately small. A larger list would require either a licensed feed
                or continuous manual verification, and this project has neither.
              </p>
            </div>
          </section>

          <section aria-labelledby="method-heading">
            <SectionHeading label="Method" title="How a record is verified" />
            <ol className="grid gap-4">
              {[
                {
                  title: "Find the primary page",
                  body: "Prefer the organiser, the state tourism department or the gazette. Aggregator posts are not treated as a source.",
                },
                {
                  title: "Open it and record the claim",
                  body: "Each source stores the URL, publisher, the date it was opened, and which fields it supports: dates, venue, price, or the observance name.",
                },
                {
                  title: "Leave unknown fields empty",
                  body: "If a start time or price is not published, it stays null. Search filters can include or exclude unknown values explicitly.",
                },
                {
                  title: "Re-check before you travel",
                  body: "A verified record is a snapshot. Organisers move dates. The official page linked on each listing is the final authority.",
                },
              ].map((step, index) => (
                <li key={step.title} className="grid grid-cols-[2rem_1fr] gap-3 border-t border-line pt-3">
                  <span className="font-display text-lg font-bold text-accent">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink">{step.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="ranking-heading">
            <SectionHeading label="Recommender" title="The weights, without a black box" />
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              Ranking is deterministic and runs in the API process. It uses the weights below. If a
              factor cannot be computed honestly, its weight is redistributed across the factors that
              can be, and the empty factor is shown in the fit panel rather than filled with a guess.
            </p>
            <dl className="mt-4 grid gap-2 sm:grid-cols-2">
              {Object.entries(WEIGHTS).map(([key, value]) => (
                <div key={key} className="flex items-center justify-between gap-3 rounded border border-line bg-surface px-3 py-2 text-sm">
                  <dt className="capitalize text-ink">{key}</dt>
                  <dd className="font-display font-bold text-accent">{Math.round(value * 100)}%</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              A guest, or a user with no interests and no activity, sees general discovery. No
              numeric match is claimed in that state. Behaviour decays with a 45 day half-life, and
              activity history can be switched off or cleared.
            </p>
          </section>

          <section aria-labelledby="search-heading">
            <SectionHeading label="Search" title="Plain language with visible parsing" />
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              The parser recognises city names and aliases, state names, categories, price phrases,
              distances, dates, time of day and “near me”. It shows what it understood as chips, and
              asks instead of guessing when a word could mean two places or two categories. Explicit
              filters override the parsed reading.
            </p>
          </section>

          <section aria-labelledby="limits-heading">
            <SectionHeading label="Limits" title="What this app does not do" />
            <ul className="grid gap-2 text-sm leading-relaxed text-muted sm:text-base">
              <li>It does not call an LLM, a maps geocoder, a payment gateway or a ticketing API.</li>
              <li>It does not sell, reserve or confirm a real seat. Every booking is simulated and labelled.</li>
              <li>It does not send email, so there is no password reset flow. An admin can rotate a password from the CLI.</li>
              <li>It does not generate event photography. Category artwork is drawn for this project and labelled as representative.</li>
              <li>It does not scrape on a schedule. Records are curated and verified by hand.</li>
            </ul>
          </section>

          <section aria-labelledby="privacy-heading">
            <SectionHeading label="Privacy" title="What stays on this machine" />
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              Accounts, sessions, preferences, saved events, activity and demo bookings live in one
              SQLite file. Passwords are hashed with bcrypt. Sessions are HttpOnly cookies with a
              double-submit CSRF token and an origin check on writes. There is no analytics script and
              no third-party font request; the fonts are bundled. The optional map requests tiles from
              OpenStreetMap, which necessarily reveals the tile area to that host.
            </p>
          </section>

          <section aria-labelledby="access-heading">
            <SectionHeading label="Access" title="Themes, motion and keyboard use" />
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              Dark is the default because the catalogue is designed as an evening reading surface.
              A complete light theme is available from the header toggle and is stored on your
              account. Motion stops under a reduced-motion preference. Every control is reachable by
              keyboard, and focus is always visible.
            </p>
          </section>
        </div>

        <aside className="space-y-5">
          <div className="rounded-md border border-line bg-surface p-5">
            <p className="eyebrow">Catalogue status</p>
            <dl className="mt-3 grid gap-3 text-sm">
              <div className="flex justify-between gap-3 border-b border-line-soft pb-2">
                <dt className="text-muted">Upcoming</dt>
                <dd className="font-semibold text-ink">{catalogue?.upcoming ?? "…"}</dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-line-soft pb-2">
                <dt className="text-muted">Public events</dt>
                <dd className="font-semibold text-ink">{catalogue?.publicEvents ?? "…"}</dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-line-soft pb-2">
                <dt className="text-muted">Observances</dt>
                <dd className="font-semibold text-ink">{catalogue?.observances ?? "…"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Version</dt>
                <dd className="font-semibold text-ink">{catalogue?.version ?? "…"}</dd>
              </div>
            </dl>
            {catalogue?.refreshedAt ? (
              <p className="mt-3 text-xs text-muted">
                Sources last re-checked {formatDate(catalogue.refreshedAt.slice(0, 10))}.
              </p>
            ) : null}
          </div>

          <div className="rounded-md border border-line bg-surface p-5">
            <p className="eyebrow">A note on imagery</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Event images are abstract category drawings made for this project. They are not
              photographs of the event and are labelled “Representative artwork” on every listing.
            </p>
          </div>

          <div className="rounded-md border border-line bg-surface p-5">
            <p className="eyebrow">Contribute a record</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              An admin can paste a JSON record into the import page. It is validated, previewed and
              then committed with an audit entry. A record needs at least one source and a matching
              verified timestamp.
            </p>
            <Link to="/admin/import" className="mt-3 inline-flex text-sm font-semibold text-ink underline decoration-accent decoration-2 underline-offset-4">
              Open the import tool
            </Link>
          </div>
        </aside>
      </div>
    </PageSection>
  );
}
