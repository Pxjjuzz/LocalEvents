import { Link } from "react-router-dom";
import { PageSection } from "../components/ui";

export function NotFoundPage() {
  return (
    <PageSection className="py-20">
      <p className="eyebrow">404</p>
      <h1 className="display mt-3 max-w-2xl text-5xl font-extrabold text-ink sm:text-6xl">
        That page is not in the index.
      </h1>
      <p className="mt-5 max-w-xl text-base leading-relaxed text-muted">
        The link may be old, or the event may have been archived. The catalogue only publishes
        records that still have a source and a date.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          to="/explore"
          className="inline-flex min-h-11 items-center rounded bg-accent px-4 text-sm font-semibold text-accent-ink"
        >
          Search the catalogue
        </Link>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center rounded border border-line px-4 text-sm font-semibold text-ink"
        >
          Back to the front page
        </Link>
      </div>
    </PageSection>
  );
}
