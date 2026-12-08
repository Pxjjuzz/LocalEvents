import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";

export function SearchBar({
  initialValue = "",
  onSearch,
  autoFocus = false,
  compact = false,
  placeholder = "Try “free music in Bengaluru this weekend” or “food festivals under ₹500”",
}: {
  initialValue?: string;
  onSearch?: (value: string) => void;
  autoFocus?: boolean;
  compact?: boolean;
  placeholder?: string;
}) {
  const [value, setValue] = useState(initialValue);
  const navigate = useNavigate();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = value.trim();
    if (onSearch) {
      onSearch(trimmed);
      return;
    }
    navigate(trimmed ? `/explore?q=${encodeURIComponent(trimmed)}` : "/explore");
  }

  return (
    <form role="search" onSubmit={submit} className="w-full">
      <label htmlFor="event-search" className="sr-only">
        Search events in plain language
      </label>
      <div
        className={`flex items-center gap-2 rounded-xl border border-line bg-surface p-1.5 card-shadow focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30 ${
          compact ? "" : "sm:p-2"
        }`}
      >
        <span className="grid h-11 w-10 shrink-0 place-items-center text-muted" aria-hidden="true">
          <Search size={18} />
        </span>
        <input
          id="event-search"
          name="q"
          type="search"
          autoFocus={autoFocus}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ink placeholder:text-muted focus:outline-none sm:text-base"
          autoComplete="off"
        />
        <button
          type="submit"
          className="hidden min-h-11 shrink-0 items-center rounded-lg bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors hover:brightness-95 sm:inline-flex"
        >
          Search events
        </button>
        <button
          type="submit"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-accent text-accent-ink sm:hidden"
          aria-label="Search events"
        >
          <Search size={18} aria-hidden="true" />
        </button>
      </div>
      {!compact ? (
        <p className="mt-2 text-xs text-muted">
          Offline smart search: understands Indian cities, categories, “free”, budgets, and dates like “this weekend”.
        </p>
      ) : null}
    </form>
  );
}
