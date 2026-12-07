import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function AuthShell({
  eyebrow,
  title,
  lead,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  lead: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="mx-auto grid w-full max-w-[1200px] gap-0 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_0.9fr] lg:gap-14 lg:py-16">
      <div className="hidden border-line lg:flex lg:flex-col lg:justify-center lg:border-r lg:pr-12">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="display mt-3 text-[2.5rem] font-extrabold leading-[1.06] text-ink">{title}</h1>
        <p className="mt-4 max-w-md text-base leading-relaxed text-muted">{lead}</p>

        <dl className="mt-8 grid gap-4 border-t border-line pt-6 text-sm">
          <div>
            <dt className="font-semibold text-ink">Local demo authentication</dt>
            <dd className="mt-1 text-muted">
              Accounts live in the local SQLite database with bcrypt-hashed passwords and HttpOnly
              session cookies.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-ink">Optional personalisation</dt>
            <dd className="mt-1 text-muted">
              Without saved interests or activity, the feed stays in general discovery mode.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-ink">Simulated bookings only</dt>
            <dd className="mt-1 text-muted">
              Demo reservations write local records for testing and take no payment.
            </dd>
          </div>
        </dl>

        <p className="mt-8 text-xs text-muted">
          <Link to="/about" className="underline underline-offset-4 hover:text-ink">
            Read how the catalogue and recommender work
          </Link>
        </p>
      </div>

      <div className="mx-auto w-full max-w-md">
        <div className="lg:hidden">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="display mt-2 text-3xl font-extrabold text-ink">{title}</h1>
          <p className="mt-2.5 text-sm leading-relaxed text-muted">{lead}</p>
        </div>
        <div className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-7 lg:mt-0 card-shadow">
          {children}
        </div>
        <div className="mt-5 text-center text-sm text-muted">{footer}</div>
      </div>
    </div>
  );
}
