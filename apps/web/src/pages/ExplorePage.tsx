import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import type { Category, ParsedChip } from "@led/shared";
import { CATEGORIES } from "@led/shared";
import { api } from "../lib/api";
import type { MetaResponse, SearchResponse } from "../lib/types";
import { SearchBar } from "../components/SearchBar";
import { EventCard } from "../components/EventCard";
import { FilterPanel, emptyFilterState, type FilterState } from "../components/FilterPanel";
import { MapPanel, MapToggle } from "../components/MapPanel";
import { EmptyPanel, ErrorPanel, LoadingPanel, PageIntro, PageSection } from "../components/ui";
import { useAuth } from "../context/AuthContext";

const PAGE_SIZE = 12;

function readFilters(params: URLSearchParams): FilterState {
  const categories = params.getAll("category").filter((value): value is Category =>
    (CATEGORIES as readonly string[]).includes(value),
  );
  return {
    cityId: params.get("cityId") ?? "",
    stateCode: params.get("stateCode") ?? "",
    categories,
    excludeCategories: params.getAll("excludeCategory") as Category[],
    maxPrice: params.get("maxPricePaise") ?? "",
    includeUnknownPrice: params.get("includeUnknownPrice") === "true",
    radiusKm: params.get("radiusKm") ?? "",
    dateFrom: params.get("dateFrom") ?? "",
    dateTo: params.get("dateTo") ?? "",
    timeOfDay: params.get("timeOfDay") ?? "",
    eventType: params.get("eventType") ?? "",
    availableOnly: params.get("availableOnly") === "true",
    sort: params.get("sort") ?? "relevance",
  };
}

function buildQuery(q: string, filters: FilterState, page: number, location: { lat: number; lng: number } | null): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (filters.cityId) params.set("cityId", filters.cityId);
  if (filters.stateCode) params.set("stateCode", filters.stateCode);
  for (const category of filters.categories) params.append("category", category);
  for (const category of filters.excludeCategories) params.append("excludeCategory", category);
  if (filters.maxPrice) params.set("maxPricePaise", filters.maxPrice);
  if (filters.includeUnknownPrice) params.set("includeUnknownPrice", "true");
  if (filters.radiusKm) params.set("radiusKm", filters.radiusKm);
  if (location) {
    params.set("lat", String(location.lat));
    params.set("lng", String(location.lng));
  }
  if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
  if (filters.dateTo) params.set("dateTo", filters.dateTo);
  if (filters.timeOfDay) params.set("timeOfDay", filters.timeOfDay);
  if (filters.eventType) params.set("eventType", filters.eventType);
  if (filters.availableOnly) params.set("availableOnly", "true");
  if (filters.sort) params.set("sort", filters.sort);
  params.set("page", String(page));
  params.set("pageSize", String(PAGE_SIZE));
  return params.toString();
}

function chipRemovalKey(chip: ParsedChip): string {
  return `${chip.kind}:${String(chip.value ?? chip.key)}`;
}

export function ExplorePage() {
  const [params, setParams] = useSearchParams();
  const [mapOpen, setMapOpen] = useState(false);
  const { user } = useAuth();
  const hasInterests = (user?.interests.length ?? 0) > 0;

  const q = params.get("q") ?? "";
  const page = Math.max(1, Number(params.get("page") ?? 1) || 1);
  const filters = useMemo(() => readFilters(params), [params]);
  const location = useMemo(() => {
    const lat = Number(params.get("lat"));
    const lng = Number(params.get("lng"));
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (!params.get("lat") && !params.get("lng"))) return null;
    return { lat, lng, label: "Approximate device location" };
  }, [params]);

  const meta = useQuery({
    queryKey: ["meta"],
    queryFn: () => api<MetaResponse>("/api/meta"),
    staleTime: 10 * 60_000,
  });

  const queryString = useMemo(
    () => buildQuery(q, filters, page, location ? { lat: location.lat, lng: location.lng } : null),
    [q, filters, page, location],
  );

  const search = useQuery({
    queryKey: ["search", queryString],
    queryFn: () => api<SearchResponse>(`/api/search?${queryString}`),
    placeholderData: (previous) => previous,
  });

  function commit(next: URLSearchParams, resetPage = true) {
    if (resetPage) next.delete("page");
    setParams(next);
  }

  function updateFilters(next: FilterState) {
    const url = new URLSearchParams(params);
    for (const key of [
      "cityId",
      "stateCode",
      "category",
      "excludeCategory",
      "maxPricePaise",
      "includeUnknownPrice",
      "radiusKm",
      "dateFrom",
      "dateTo",
      "timeOfDay",
      "eventType",
      "availableOnly",
      "sort",
      "page",
    ]) {
      url.delete(key);
    }
    if (next.cityId) url.set("cityId", next.cityId);
    if (next.stateCode) url.set("stateCode", next.stateCode);
    for (const category of next.categories) url.append("category", category);
    for (const category of next.excludeCategories) url.append("excludeCategory", category);
    if (next.maxPrice) url.set("maxPricePaise", next.maxPrice);
    if (next.includeUnknownPrice) url.set("includeUnknownPrice", "true");
    if (next.radiusKm) url.set("radiusKm", next.radiusKm);
    if (!next.radiusKm) {
      url.delete("lat");
      url.delete("lng");
    }
    if (next.dateFrom) url.set("dateFrom", next.dateFrom);
    if (next.dateTo) url.set("dateTo", next.dateTo);
    if (next.timeOfDay) url.set("timeOfDay", next.timeOfDay);
    if (next.eventType) url.set("eventType", next.eventType);
    if (next.availableOnly) url.set("availableOnly", "true");
    if (next.sort && next.sort !== "relevance") url.set("sort", next.sort);
    setParams(url);
  }

  function removeChip(chip: ParsedChip) {
    // A parsed sentence only lives in `q`. Removing one chip must keep the rest
    // of the reading, so the remaining filters are written out as explicit
    // parameters and the sentence is dropped.
    const active = search.data?.query.filters;
    const url = new URLSearchParams();
    if (active) {
      if (active.cityId !== null) url.set("cityId", String(active.cityId));
      if (active.stateCode) url.set("stateCode", active.stateCode);
      for (const category of active.categories) {
        if (chip.kind === "category" && chip.value === category) continue;
        url.append("category", category);
      }
      for (const category of active.excludeCategories) {
        if (chip.kind === "excludeCategory" && chip.value === category) continue;
        url.append("excludeCategory", category);
      }
      for (const tag of active.tags) {
        if (chip.kind === "tag" && String(chip.value).toLowerCase() === tag.toLowerCase()) continue;
        url.append("tag", tag);
      }
      if (active.maxPricePaise !== null && chip.kind !== "price") {
        url.set("maxPricePaise", String(active.maxPricePaise));
        if (active.includeUnknownPrice) url.set("includeUnknownPrice", "true");
      }
      if (active.radiusKm !== null && chip.kind !== "radius" && chip.kind !== "nearMe") {
        url.set("radiusKm", String(active.radiusKm));
        const lat = params.get("lat");
        const lng = params.get("lng");
        if (lat && lng) {
          url.set("lat", lat);
          url.set("lng", lng);
        }
      }
      if (active.dateFrom && chip.kind !== "date") {
        url.set("dateFrom", active.dateFrom);
        if (active.dateTo) url.set("dateTo", active.dateTo);
      }
      if (active.timeOfDay && chip.kind !== "time") url.set("timeOfDay", active.timeOfDay);
      if (active.eventType) url.set("eventType", active.eventType);
      if (active.availableOnly) url.set("availableOnly", "true");
    }
    const sort = params.get("sort");
    if (sort) url.set("sort", sort);
    setParams(url);
  }

  const data = search.data;
  const activeChips = data?.query.chips ?? [];
  const ambiguities = data?.query.ambiguities ?? [];
  const uncoveredCategories = (data?.query.filters.categories ?? []).filter(
    (category) => (data?.facets.categories.find((entry) => entry.category === category)?.count ?? 0) === 0,
  );

  return (
    <PageSection className="pb-16">
      <PageIntro
        eyebrow="Explore the catalogue"
        title="Search what is actually on."
        lead="Plain language is enough. The parser turns a sentence into filters, and anything it cannot decide is shown as an open question instead of being guessed."
        aside={
          <div className="min-w-[180px] rounded border border-line bg-surface px-4 py-3">
            <p className="text-xs text-muted">Matching upcoming records</p>
            <p className="font-display text-4xl font-extrabold text-ink">
              {search.isLoading ? "…" : data?.total ?? 0}
            </p>
          </div>
        }
      />

      <div className="py-6">
        <SearchBar
          initialValue={q}
          onSearch={(value) => {
            const url = new URLSearchParams(params);
            if (value) url.set("q", value);
            else url.delete("q");
            commit(url);
          }}
        />
      </div>

      <div className="grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        <FilterPanel
          meta={meta.data}
          filters={filters}
          onChange={updateFilters}
          location={location}
          onLocation={(coords) => {
            const url = new URLSearchParams(params);
            if (coords) {
              url.set("lat", String(coords.lat));
              url.set("lng", String(coords.lng));
              if (!url.get("radiusKm")) url.set("radiusKm", "25");
            } else {
              url.delete("lat");
              url.delete("lng");
              url.delete("radiusKm");
            }
            url.delete("page");
            setParams(url);
          }}
          onReset={() => {
            const url = new URLSearchParams();
            if (q) url.set("q", q);
            setParams(url);
          }}
        />

        <div className="min-w-0">
          {activeChips.length > 0 ? (
            <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
              <span className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">Reading this as</span>
              {activeChips.map((chip) => (
                <button
                  key={chipRemovalKey(chip)}
                  type="button"
                  onClick={() => removeChip(chip)}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded border border-line bg-surface px-2.5 text-xs text-ink hover:border-accent/60"
                  aria-label={`Remove filter ${chip.label}`}
                >
                  {chip.label}
                  <X size={12} aria-hidden="true" />
                </button>
              ))}
            </div>
          ) : null}

          {ambiguities.length > 0 ? (
            <div className="mb-4 rounded border border-accent/40 bg-accent/5 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-accent">Still ambiguous</p>
              <ul className="mt-1 grid gap-1 text-sm text-muted">
                {ambiguities.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
            <div className="text-sm text-muted">
              {data ? (
                <>
                  <span className="font-semibold text-ink">{data.total}</span>{" "}
                  {data.total === 1 ? "record" : "records"}
                  {data.totalPages > 1 ? ` · page ${data.page} of ${data.totalPages}` : ""}
                  {data.meta.anchorLabel ? ` · from ${data.meta.anchorLabel}` : ""}
                </>
              ) : (
                "Searching"
              )}
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="results-sort" className="text-xs text-muted">
                Order
              </label>
              <select
                id="results-sort"
                value={filters.sort}
                onChange={(event) => updateFilters({ ...filters, sort: event.target.value })}
                className="h-10 rounded border border-line bg-surface px-2 text-sm text-ink"
              >
                <option value="relevance">Best fit</option>
                <option value="date">Soonest</option>
                <option value="price">Lowest price</option>
              </select>
              <MapToggle show={mapOpen} onToggle={() => setMapOpen((value) => !value)} />
            </div>
          </div>

          {mapOpen && data ? (
            <div className="mb-6">
              <MapPanel events={data.items} />
            </div>
          ) : null}

          {search.isLoading ? <LoadingPanel label="Searching the catalogue" rows={4} /> : null}

          {search.isError ? (
            <ErrorPanel
              message="The search request failed. Check that the API is running, then try again."
              onRetry={() => void search.refetch()}
            />
          ) : null}

          {data && data.items.length === 0 ? (
            <EmptyPanel
              title="No records match that reading."
              body={
                uncoveredCategories.length
                  ? `The catalogue has no upcoming verified records in ${uncoveredCategories.join(" or ")} yet, so there is nothing honest to show for this reading. Nothing is invented to fill the gap.`
                  : "Try removing a chip, widening the distance, or allowing records whose price is not published. The catalogue never fills gaps with invented listings."
              }
              action={{ to: "/festivals", label: "Browse festivals instead" }}
            />
          ) : null}

          {data && data.items.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {data.items.map((event, index) => (
                <EventCard key={event.id} event={event} priority={index < 2} />
              ))}
            </div>
          ) : null}

          {data && data.total > 0 ? (
            <div className="mt-6 flex flex-col gap-3 border-t border-line pt-4 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
              <p>
                {data.meta.generalDiscovery
                  ? hasInterests
                    ? "Nothing in these results sits in a category you chose, so no personal score is claimed. Your interests are on file and will rank records as they are added."
                    : "General discovery: no personal score is claimed for these results."
                  : "Ranked with your interest profile. Open an event to see exactly which factors scored."}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {data.meta.unknownDistanceExcluded > 0 ? (
                  <span>{data.meta.unknownDistanceExcluded} without coordinates excluded</span>
                ) : null}
                {data.meta.unknownPriceExcluded > 0 ? (
                  <span>{data.meta.unknownPriceExcluded} without a published price excluded</span>
                ) : null}
                {data.meta.unknownTimeExcluded > 0 ? (
                  <span>{data.meta.unknownTimeExcluded} without a start time excluded</span>
                ) : null}
              </div>
            </div>
          ) : null}

          {data && data.totalPages > 1 ? (
            <nav aria-label="Result pages" className="mt-6 flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={data.page <= 1}
                onClick={() => {
                  const url = new URLSearchParams(params);
                  url.set("page", String(data.page - 1));
                  setParams(url);
                }}
                className="inline-flex min-h-10 items-center rounded border border-line px-3 text-sm text-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <p className="text-sm text-muted">
                Page {data.page} of {data.totalPages}
              </p>
              <button
                type="button"
                disabled={data.page >= data.totalPages}
                onClick={() => {
                  const url = new URLSearchParams(params);
                  url.set("page", String(data.page + 1));
                  setParams(url);
                }}
                className="inline-flex min-h-10 items-center rounded border border-line px-3 text-sm text-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </nav>
          ) : null}
        </div>
      </div>

      <p className="mt-10 text-xs text-muted">
        Missing something? The catalogue only lists events with a public source.{" "}
        <Link to="/about" className="underline underline-offset-4 hover:text-ink">
          Read how records are added
        </Link>
        .
      </p>
    </PageSection>
  );
}
