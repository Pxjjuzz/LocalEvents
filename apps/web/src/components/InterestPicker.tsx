import { CATEGORIES, type Category } from "@led/shared";

export interface InterestValue {
  category: Category;
  weight: number;
}

const levels = [
  { weight: 0, label: "None" },
  { weight: 0.4, label: "Curious" },
  { weight: 0.7, label: "Interested" },
  { weight: 1, label: "Favourite" },
];

export function InterestPicker({
  value,
  onChange,
  compact = false,
  counts,
}: {
  value: InterestValue[];
  onChange: (next: InterestValue[]) => void;
  compact?: boolean;
  counts?: Record<string, number>;
}) {
  function setWeight(category: Category, weight: number) {
    const existing = value.filter((entry) => entry.category !== category);
    onChange(weight > 0 ? [...existing, { category, weight }] : existing);
  }

  const chosen = value.filter((entry) => entry.weight > 0).length;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-xs text-muted">
          {chosen === 0
            ? "Nothing chosen yet. The catalogue stays in general discovery."
            : `${chosen} ${chosen === 1 ? "category" : "categories"} chosen.`}
        </p>
        {chosen > 0 ? (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-xs text-muted underline underline-offset-4 hover:text-ink"
          >
            Clear all
          </button>
        ) : null}
      </div>
      <div className={`grid gap-2 ${compact ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
        {CATEGORIES.map((category) => {
          const current = value.find((entry) => entry.category === category)?.weight ?? 0;
          return (
            <label
              key={category}
              className={`grid gap-1 rounded border px-3 py-2.5 ${
                current > 0 ? "border-accent/50 bg-accent/5" : "border-line bg-surface"
              }`}
            >
              <span className="text-sm font-medium text-ink">{category}</span>
              {counts ? (
                <span className="text-[0.68rem] text-muted">
                  {counts[category] ? `${counts[category]} upcoming` : "No upcoming records yet"}
                </span>
              ) : null}
              <select
                aria-label={`Interest level for ${category}`}
                value={String(current)}
                onChange={(event) => setWeight(category, Number(event.target.value))}
                className="h-9 rounded border border-line bg-surface px-2 text-xs text-ink"
              >
                {levels.map((level) => (
                  <option key={level.weight} value={level.weight}>
                    {level.label}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      </div>
    </div>
  );
}
