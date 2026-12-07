import { useState } from "react";
import { CATEGORIES, type Category } from "@led/shared";
import { ChevronDown, LocateFixed, SlidersHorizontal } from "lucide-react";
import type { MetaResponse } from "../lib/types";
import { fieldClass } from "./ui";

export interface FilterState {
  cityId: string;
  stateCode: string;
  categories: Category[];
  excludeCategories: Category[];
  maxPrice: string;
  includeUnknownPrice: boolean;
  radiusKm: string;
  dateFrom: string;
  dateTo: string;
  timeOfDay: string;
  eventType: string;
  availableOnly: boolean;
  sort: string;
}

export const emptyFilterState: FilterState = {
  cityId: "",
  stateCode: "",
  categories: [],
  excludeCategories: [],
  maxPrice: "",
  includeUnknownPrice: false,
  radiusKm: "",
  dateFrom: "",
  dateTo: "",
  timeOfDay: "",
  eventType: "",
  availableOnly: false,
  sort: "relevance",
};

const priceOptions = [
  { value: "", label: "Any price" },
  { value: "0", label: "Free entry" },
  { value: "50000", label: "Under ₹500" },
  { value: "100000", label: "Under ₹1,000" },
  { value: "250000", label: "Under ₹2,500" },
  { value: "500000", label: "Under ₹5,000" },
];

const radiusOptions = [
  { value: "", label: "Any distance" },
  { value: "5", label: "Within 5 km" },
  { value: "25", label: "Within 25 km" },
  { value: "50", label: "Within 50 km" },
  { value: "100", label: "Within 100 km" },
  { value: "250", label: "Within 250 km" },
];

function CheckboxRow({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-ink">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 shrink-0 accent-[var(--accent)]"
      />
      {label}
    </label>
  );
}

export function FilterPanel({
  meta,
  filters,
  onChange,
  location,
  onLocation,
  onReset,
}: {
  meta: MetaResponse | undefined;
  filters: FilterState;
  onChange: (next: FilterState) => void;
  location: { lat: number; lng: number; label: string } | null;
  onLocation: (coords: { lat: number; lng: number; label: string } | null) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  function update<K extends keyof FilterState>(key: K, value: FilterState[K]) {
    onChange({ ...filters, [key]: value });
  }

  function toggleCategory(category: Category, list: "categories" | "excludeCategories") {
    const current = filters[list];
    const next = current.includes(category)
      ? current.filter((entry) => entry !== category)
      : [...current, category];
    update(list, next);
  }

  function requestLocation() {
    setLocationError(null);
    if (!("geolocation" in navigator)) {
      setLocationError("This browser does not expose location. Choose a city instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        onLocation({
          lat: Number(position.coords.latitude.toFixed(4)),
          lng: Number(position.coords.longitude.toFixed(4)),
          label: "Approximate device location",
        });
        if (!filters.radiusKm) update("radiusKm", "25");
      },
      (error) => {
        setLocating(false);
        setLocationError(
          error.code === error.PERMISSION_DENIED
            ? "Location permission was declined. Choose a city or state instead."
            : "Could not read your location. Choose a city or state instead.",
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
    );
  }

  const cityOptions = meta?.cities.slice().sort((a, b) => a.name.localeCompare(b.name)) ?? [];
  const activeCount =
    (filters.cityId ? 1 : 0) +
    (filters.stateCode ? 1 : 0) +
    filters.categories.length +
    filters.excludeCategories.length +
    (filters.maxPrice ? 1 : 0) +
    (filters.radiusKm ? 1 : 0) +
    (filters.dateFrom ? 1 : 0) +
    (filters.dateTo ? 1 : 0) +
    (filters.timeOfDay ? 1 : 0) +
    (filters.eventType ? 1 : 0) +
    (filters.availableOnly ? 1 : 0);

  const body = (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <div>
          <label htmlFor="filter-city" className="mb-1 block text-xs font-semibold text-muted">
            City
          </label>
          <select
            id="filter-city"
            value={filters.cityId}
            onChange={(event) => {
              const cityId = event.target.value;
              const city = meta?.cities.find((entry) => String(entry.id) === cityId);
              onChange({
                ...filters,
                cityId,
                stateCode: city ? city.stateCode : filters.stateCode,
              });
            }}
            className={fieldClass()}
          >
            <option value="">Anywhere in India</option>
            {cityOptions.map((city) => (
              <option key={city.id} value={city.id}>
                {city.name}, {city.stateName}
                {city.eventCount > 0 ? ` (${city.eventCount})` : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-state" className="mb-1 block text-xs font-semibold text-muted">
            State or union territory
          </label>
          <select
            id="filter-state"
            value={filters.stateCode}
            onChange={(event) => update("stateCode", event.target.value)}
            className={fieldClass()}
          >
            <option value="">All states and UTs</option>
            {meta?.states.map((state) => (
              <option key={state.code} value={state.code}>
                {state.name}
                {state.eventCount > 0 ? ` (${state.eventCount})` : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset>
        <legend className="mb-2 text-xs font-semibold text-muted">Category</legend>
        <div className="grid grid-cols-2 gap-x-3">
          {CATEGORIES.map((category) => (
            <CheckboxRow
              key={category}
              label={category}
              checked={filters.categories.includes(category)}
              onChange={() => toggleCategory(category, "categories")}
            />
          ))}
        </div>
        {filters.categories.length > 0 ? (
          <div className="mt-1.5">
            <label htmlFor="filter-exclude" className="mb-1 block text-[0.7rem] text-muted">
              Also exclude another category
            </label>
            <select
              id="filter-exclude"
              className={fieldClass()}
              value=""
              onChange={(event) => {
                const value = event.target.value as Category;
                if (value && !filters.excludeCategories.includes(value)) {
                  update("excludeCategories", [...filters.excludeCategories, value]);
                }
              }}
            >
              <option value="">Nothing excluded</option>
              {CATEGORIES.filter((category) => !filters.categories.includes(category)).map((category) => (
                <option key={category} value={category}>
                  Not {category}
                </option>
              ))}
            </select>
            {filters.excludeCategories.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {filters.excludeCategories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() =>
                      update(
                        "excludeCategories",
                        filters.excludeCategories.filter((entry) => entry !== category),
                      )
                    }
                    className="rounded border border-line px-2 py-1 text-[0.7rem] text-muted hover:border-accent/60 hover:text-ink"
                  >
                    Not {category} ×
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </fieldset>

      <div>
        <label htmlFor="filter-price" className="mb-1 block text-xs font-semibold text-muted">
          Price
        </label>
        <select
          id="filter-price"
          value={filters.maxPrice}
          onChange={(event) => update("maxPrice", event.target.value)}
          className={fieldClass()}
        >
          {priceOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <div className="mt-1.5">
          <CheckboxRow
            label="Include events with no published price"
            checked={filters.includeUnknownPrice}
            onChange={(checked) => update("includeUnknownPrice", checked)}
          />
        </div>
      </div>

      <fieldset>
        <legend className="mb-2 text-xs font-semibold text-muted">Distance</legend>
        <div className="flex gap-2">
          <select
            aria-label="Maximum distance"
            value={filters.radiusKm}
            onChange={(event) => update("radiusKm", event.target.value)}
            className={fieldClass()}
          >
            {radiusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={requestLocation}
            disabled={locating}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded border border-line px-3 text-xs font-semibold text-ink hover:border-accent/60 disabled:cursor-not-allowed disabled:opacity-55"
          >
            <LocateFixed size={14} aria-hidden="true" />
            {locating ? "Locating" : "Use my area"}
          </button>
        </div>
        {location ? (
          <p className="mt-2 flex items-center justify-between gap-2 text-[0.7rem] text-verified">
            <span>{location.label} · {location.lat}, {location.lng}</span>
            <button
              type="button"
              onClick={() => {
                onLocation(null);
                update("radiusKm", "");
              }}
              className="text-muted underline hover:text-ink"
            >
              Clear
            </button>
          </p>
        ) : (
          <p className="mt-2 text-[0.7rem] text-muted">
            Location is optional and only read after you press the button. Nothing is sent to a
            third party.
          </p>
        )}
        {locationError ? <p className="mt-1.5 text-[0.7rem] text-accent">{locationError}</p> : null}
      </fieldset>

      <div>
        <span className="mb-1 block text-xs font-semibold text-muted">Dates</span>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[0.7rem] text-muted">
            From
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(event) => update("dateFrom", event.target.value)}
              className={`${fieldClass()} mt-1`}
            />
          </label>
          <label className="text-[0.7rem] text-muted">
            To
            <input
              type="date"
              value={filters.dateTo}
              min={filters.dateFrom || undefined}
              onChange={(event) => update("dateTo", event.target.value)}
              className={`${fieldClass()} mt-1`}
            />
          </label>
        </div>
      </div>

      <div className="grid gap-3">
        <div>
          <label htmlFor="filter-time" className="mb-1 block text-xs font-semibold text-muted">
            Time of day
          </label>
          <select
            id="filter-time"
            value={filters.timeOfDay}
            onChange={(event) => update("timeOfDay", event.target.value)}
            className={fieldClass()}
          >
            <option value="">Any time</option>
            <option value="morning">Morning</option>
            <option value="afternoon">Afternoon</option>
            <option value="evening">Evening</option>
            <option value="night">Night</option>
          </select>
        </div>
        <div>
          <label htmlFor="filter-type" className="mb-1 block text-xs font-semibold text-muted">
            Record type
          </label>
          <select
            id="filter-type"
            value={filters.eventType}
            onChange={(event) => update("eventType", event.target.value)}
            className={fieldClass()}
          >
            <option value="">Everything</option>
            <option value="public_event">Public events with a listing</option>
            <option value="festival_observance">Date-only observances</option>
          </select>
        </div>
        <div>
          <label htmlFor="filter-sort" className="mb-1 block text-xs font-semibold text-muted">
            Order
          </label>
          <select
            id="filter-sort"
            value={filters.sort}
            onChange={(event) => update("sort", event.target.value)}
            className={fieldClass()}
          >
            <option value="relevance">Best fit first</option>
            <option value="date">Soonest first</option>
            <option value="price">Lowest price first</option>
          </select>
        </div>
      </div>

      <CheckboxRow
        label="Only show demo bookings with seats left"
        checked={filters.availableOnly}
        onChange={(checked) => update("availableOnly", checked)}
      />

      <button
        type="button"
        onClick={onReset}
        className="min-h-10 rounded border border-line px-3 text-sm text-muted hover:border-accent/60 hover:text-ink"
      >
        Clear all filters
      </button>
    </div>
  );

  return (
    <>
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="filter-body"
          className="flex min-h-11 w-full items-center justify-between gap-3 rounded border border-line bg-surface px-4 text-sm font-semibold text-ink"
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal size={16} aria-hidden="true" />
            Filters
            {activeCount > 0 ? (
              <span className="rounded-sm bg-accent/20 px-1.5 py-0.5 text-[0.65rem] font-bold text-ink">
                {activeCount}
              </span>
            ) : null}
          </span>
          <ChevronDown size={16} className={open ? "rotate-180 transition-transform" : "transition-transform"} aria-hidden="true" />
        </button>
        {open ? (
          <div id="filter-body" className="mt-3 rounded-md border border-line bg-surface p-4">
            {body}
          </div>
        ) : null}
      </div>

      <aside aria-label="Filters" className="hidden lg:block">
        <div className="sticky top-24 rounded-md border border-line bg-surface p-4">
          <div className="mb-4 flex items-center justify-between">
            <p className="font-display text-sm font-semibold uppercase tracking-[0.1em] text-ink">Refine</p>
            {activeCount > 0 ? <span className="text-xs text-muted">{activeCount} active</span> : null}
          </div>
          {body}
        </div>
      </aside>
    </>
  );
}
