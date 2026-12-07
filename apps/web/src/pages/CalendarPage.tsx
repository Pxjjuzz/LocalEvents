import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { endOfMonth, startOfMonth } from "@led/shared";
import { api } from "../lib/api";
import type { CalendarResponse } from "../lib/types";
import { ErrorPanel, LoadingPanel, PageIntro, PageSection, SectionHeading } from "../components/ui";
import { eventDate, monthLabel, placeLabel, priceLabel } from "../lib/format";

const weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function buildGrid(month: string): { date: string; inMonth: boolean }[] {
  const first = startOfMonth(`${month}-01`);
  const last = endOfMonth(first);
  const startWeekday = new Date(`${first}T12:00:00Z`).getUTCDay();
  const cells: { date: string; inMonth: boolean }[] = [];
  const start = new Date(`${first}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() - startWeekday);
  const cursor = new Date(start);
  while (cells.length < 42) {
    const date = cursor.toISOString().slice(0, 10);
    cells.push({ date, inMonth: date >= first && date <= last });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (date > last && cells.length % 7 === 4 && cells.length >= 35) break;
  }
  return cells;
}

export function CalendarPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("month") ?? "";
  const month = /^\d{4}-\d{2}$/.test(requested) ? requested : new Date().toISOString().slice(0, 7);
  const [selected, setSelected] = useState<string | null>(null);

  const calendar = useQuery({
    queryKey: ["calendar", month],
    queryFn: () => api<CalendarResponse>(`/api/calendar?month=${month}`),
  });

  const byDate = useMemo(() => {
    const map = new Map<string, CalendarResponse["days"][number]>();
    for (const day of calendar.data?.days ?? []) map.set(day.date, day);
    return map;
  }, [calendar.data]);

  const grid = useMemo(() => buildGrid(month), [month]);
  const today = calendar.data?.today ?? null;
  const initialSelected =
    today && today.slice(0, 7) === month && byDate.has(today)
      ? today
      : calendar.data?.days[0]?.date ?? null;
  const activeDate = selected ?? initialSelected;
  const activeDay = activeDate ? byDate.get(activeDate) ?? null : null;

  function go(nextMonth: string) {
    const url = new URLSearchParams(params);
    url.set("month", nextMonth);
    setParams(url);
    setSelected(null);
  }

  return (
    <PageSection className="pb-16">
      <PageIntro
        eyebrow="Month by month"
        title="Plan around what is confirmed."
        lead="Public events stretch across their full run. Observances sit on a single date. Use the month controls to move through the catalogue."
        aside={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => go(calendar.data?.previousMonth ?? month)}
              className="grid h-11 w-11 place-items-center rounded border border-line text-ink hover:border-accent/60"
              aria-label="Previous month"
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (today) go(today.slice(0, 7));
              }}
              className="min-h-11 rounded border border-line px-3 text-sm text-ink hover:border-accent/60"
            >
              This month
            </button>
            <button
              type="button"
              onClick={() => go(calendar.data?.nextMonth ?? month)}
              className="grid h-11 w-11 place-items-center rounded border border-line text-ink hover:border-accent/60"
              aria-label="Next month"
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        }
      />

      <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <p className="eyebrow">Showing</p>
          <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] text-ink">
            {monthLabel(month)}
          </h2>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-accent" aria-hidden="true" /> Public event
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-muted" aria-hidden="true" /> Date-only observance
          </span>
          <span>
            {calendar.data
              ? `${calendar.data.totals.events} records this month`
              : "Loading records"}
          </span>
        </div>
      </div>

      {calendar.isLoading ? <div className="mt-6"><LoadingPanel label="Loading the month" rows={3} /></div> : null}
      {calendar.isError ? (
        <div className="mt-6">
          <ErrorPanel message="The calendar could not be loaded." onRetry={() => void calendar.refetch()} />
        </div>
      ) : null}

      {calendar.data ? (
        <>
          <div className="mt-4 hidden grid-cols-7 border-l border-t border-line sm:grid">
            {weekdayLabels.map((day) => (
              <div key={day} className="border-b border-r border-line bg-surface/60 px-2 py-2 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-muted">
                {day}
              </div>
            ))}
            {grid.map((cell) => {
              const day = byDate.get(cell.date);
              const isToday = cell.date === today;
              const isActive = cell.date === activeDate;
              const publicCount = day?.publicEvents ?? 0;
              const observanceCount = day?.observances ?? 0;
              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => day && setSelected(cell.date)}
                  aria-pressed={isActive}
                  aria-label={`${cell.date}${day ? `, ${day.items.length} records` : ", no records"}`}
                  className={`min-h-[104px] min-w-0 border-b border-r border-line p-1.5 text-left align-top transition-colors ${
                    cell.inMonth ? "bg-bg" : "bg-surface/30 text-muted"
                  } ${day ? "hover:bg-surface-2" : "cursor-default"} ${isActive ? "ring-1 ring-inset ring-accent" : ""}`}
                >
                  <span
                    className={`inline-grid h-6 w-6 place-items-center rounded-sm text-xs font-semibold ${
                      isToday ? "bg-accent text-accent-ink" : cell.inMonth ? "text-ink" : "text-muted"
                    }`}
                  >
                    {Number(cell.date.slice(8, 10))}
                  </span>
                  <div className="mt-1 grid gap-1">
                    {day?.items.slice(0, 2).map((event) => (
                      <span
                        key={event.id}
                        className={`block truncate rounded-sm px-1 py-0.5 text-[0.64rem] leading-tight ${
                          event.eventType === "public_event"
                            ? "bg-accent/15 text-ink"
                            : "bg-surface-2 text-muted"
                        }`}
                      >
                        {event.title}
                      </span>
                    ))}
                    {day && day.items.length > 2 ? (
                      <span className="pl-1 text-[0.62rem] text-muted">+{day.items.length - 2} more</span>
                    ) : null}
                  </div>
                  <span className="mt-1 flex gap-1 sm:hidden" aria-hidden="true">
                    {publicCount > 0 ? <span className="h-1.5 w-1.5 rounded-full bg-accent" /> : null}
                    {observanceCount > 0 ? <span className="h-1.5 w-1.5 rounded-full bg-muted" /> : null}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="sm:hidden">
            <div className="mt-4 grid grid-cols-7 border-l border-t border-line">
              {weekdayLabels.map((day) => (
                <div key={day} className="border-b border-r border-line bg-surface/60 py-1.5 text-center text-[0.6rem] font-bold uppercase text-muted">
                  {day.slice(0, 1)}
                </div>
              ))}
              {grid.map((cell) => {
                const day = byDate.get(cell.date);
                const isActive = cell.date === activeDate;
                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() => day && setSelected(cell.date)}
                    aria-pressed={isActive}
                    aria-label={`${cell.date}${day ? `, ${day.items.length} records` : ", no records"}`}
                    className={`relative grid min-h-12 place-items-center border-b border-r border-line text-xs ${
                      cell.inMonth ? "text-ink" : "text-muted"
                    } ${cell.date === today ? "font-bold text-accent" : ""} ${isActive ? "bg-surface-2 ring-1 ring-inset ring-accent" : ""}`}
                  >
                    {Number(cell.date.slice(8, 10))}
                    {day ? (
                      <span className="absolute bottom-1 flex gap-0.5" aria-hidden="true">
                        {day.publicEvents > 0 ? <span className="h-1 w-1 rounded-full bg-accent" /> : null}
                        {day.observances > 0 ? <span className="h-1 w-1 rounded-full bg-muted" /> : null}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <SectionHeading
                label="Selected day"
                title={
                  activeDate
                    ? new Intl.DateTimeFormat("en-IN", {
                        timeZone: "UTC",
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                      }).format(new Date(`${activeDate}T12:00:00Z`))
                    : "Choose a day"
                }
              />
              {activeDay ? (
                <ul className="grid gap-3">
                  {activeDay.items.map((event) => (
                    <li key={event.id} className="rounded border border-line bg-surface p-3">
                      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-accent">
                        {event.eventType === "public_event" ? "Public event" : "Observance"}
                      </p>
                      <Link
                        to={`/events/${event.slug}`}
                        className="mt-1 block font-display text-base font-semibold text-ink hover:text-accent"
                      >
                        {event.title}
                      </Link>
                      <p className="mt-1 text-xs text-muted">
                        {eventDate(event)} · {placeLabel(event)}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">
                  No records on this day. Choose a day with a marker to read the listings.
                </p>
              )}
            </div>

            <div>
              <SectionHeading label="This weekend" title="The nearest two days off" />
              <div className="rounded border border-line bg-surface p-4">
                <p className="text-sm text-muted">
                  Weekend in the catalogue: {calendar.data.weekend.from} to {calendar.data.weekend.to}.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[calendar.data.weekend.from, calendar.data.weekend.to].map((date) => {
                    const day = byDate.get(date);
                    return (
                      <button
                        key={date}
                        type="button"
                        onClick={() => setSelected(date)}
                        className="min-h-10 rounded border border-line px-3 text-sm text-ink hover:border-accent/60"
                      >
                        {date} · {day ? `${day.items.length} records` : "nothing listed"}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-4 text-xs text-muted">
                  A weekend with no records is left empty. The app does not invent a market or a
                  concert to fill the grid.
                </p>
                <Link
                  to="/explore?timeOfDay=evening"
                  className="mt-4 inline-flex min-h-10 items-center rounded bg-accent px-3 text-sm font-semibold text-accent-ink"
                >
                  Find an evening event
                </Link>
              </div>
            </div>
          </div>

          <p className="mt-8 text-xs text-muted">
            {calendar.data.totals.publicEvents} public events and {calendar.data.totals.observances} observances overlap this month. Some continue into the next month, so they appear on every day they run.
          </p>
        </>
      ) : null}
    </PageSection>
  );
}
