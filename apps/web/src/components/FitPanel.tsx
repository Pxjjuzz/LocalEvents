import type { FitResult } from "@led/shared";

function label(key: FitResult["components"][number]["key"]): string {
  const map: Record<string, string> = {
    interest: "Interests",
    behaviour: "Activity",
    distance: "Distance",
    budget: "Budget",
    schedule: "Schedule",
    upcoming: "Coming up",
  };
  return map[key] ?? key;
}

export function FitPanel({ fit }: { fit: FitResult }) {
  if (fit.mode === "general" || fit.score === null) {
    return (
      <section aria-labelledby="fit-heading" className="rounded-md border border-line bg-surface/60 p-5">
        <p className="eyebrow">How this is ordered</p>
        <h2 id="fit-heading" className="mt-1.5 font-display text-lg font-semibold text-ink">
          General discovery, no personal score
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          You are browsing without an interest profile, or personalisation is switched off. This
          list is factual: upcoming events, with free entry and location noted where the catalogue
          knows them. It is not presented as a match.
        </p>
        {fit.reasons.length ? (
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink">
            {fit.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        ) : null}
      </section>
    );
  }

  const available = fit.components.filter((component) => component.available && component.value !== null);
  const totalWeight = available.reduce((sum, component) => sum + component.weight, 0);

  return (
    <section aria-labelledby="fit-heading" className="rounded-md border border-line bg-surface/60 p-5">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <p className="eyebrow">Why this ranked here</p>
          <h2 id="fit-heading" className="mt-1.5 font-display text-lg font-semibold text-ink">
            Transparent fit
          </h2>
        </div>
        <p className="font-display text-3xl font-extrabold text-ink">
          {Math.round(fit.score)}
          <span className="ml-1 text-xs font-medium uppercase tracking-[0.1em] text-muted">/ 100</span>
        </p>
      </div>

      <ul className="mt-4 grid gap-2.5">
        {fit.components.map((component) => {
          const share = totalWeight > 0 ? Math.round((component.weight / totalWeight) * 100) : 0;
          return (
            <li key={component.key} className={component.available ? "" : "opacity-45"}>
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-medium text-ink">{label(component.key)}</span>
                <span className="tabular-nums text-muted">
                  {component.available ? `${component.points.toFixed(1)} pts · ${share}% weight` : "Not enough information"}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${Math.round((component.value ?? 0) * 100)}%` }}
                />
              </div>
              {component.reason ? <p className="mt-1 text-[0.7rem] text-muted">{component.reason}</p> : null}
            </li>
          );
        })}
      </ul>

      <p className="mt-4 border-t border-line-soft pt-3 text-[0.7rem] leading-relaxed text-muted">
        Weight is redistributed across the factors this record can actually answer, so a missing
        budget or distance never becomes a silent zero. Scores are a ranking aid, not a prediction.
      </p>
    </section>
  );
}
