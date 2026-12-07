import { formatDateRange, formatPrice, formatShortDate, formatWeekday } from "@led/shared";
import type { EventCardData } from "@led/shared";

export { formatDate, formatRupees, formatShortDate } from "@led/shared";

export function eventDate(event: Pick<EventCardData, "startDate" | "endDate">): string {
  return formatDateRange(event.startDate, event.endDate);
}

export function eventDayBadge(event: Pick<EventCardData, "startDate" | "endDate">): {
  day: string;
  month: string;
  weekday: string;
} {
  return {
    day: event.startDate.slice(8, 10),
    month: new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "short" })
      .format(new Date(`${event.startDate}T12:00:00Z`))
      .toUpperCase(),
    weekday: formatWeekday(event.startDate),
  };
}

export function priceLabel(event: Pick<EventCardData, "priceMinPaise" | "priceMaxPaise">): string {
  return formatPrice(event.priceMinPaise, event.priceMaxPaise);
}

export function placeLabel(event: Pick<EventCardData, "cityName" | "venue" | "stateName">): string {
  if (event.cityName && event.venue) return `${event.venue}, ${event.cityName}`;
  return event.venue ?? event.cityName ?? event.stateName;
}

export function compactDate(date: string): string {
  return formatShortDate(date);
}

export function plural(count: number, singular: string, pluralForm?: string): string {
  return count === 1 ? singular : (pluralForm ?? `${singular}s`);
}

export function formatTimeRange(
  startTime: string | null,
  endTime: string | null,
  precision: "date" | "datetime",
): string {
  if (precision === "date") return "Date only";
  if (!startTime && !endTime) return "Not published";
  const pretty = (value: string | null) => {
    if (!value) return "";
    const [hour, minute] = value.split(":").map(Number) as [number, number];
    const suffix = hour >= 12 ? "pm" : "am";
    return `${hour % 12 === 0 ? 12 : hour % 12}:${String(minute).padStart(2, "0")} ${suffix}`;
  };
  if (startTime && endTime) return `${pretty(startTime)} to ${pretty(endTime)}`;
  return pretty(startTime ?? endTime);
}

export function relativeStart(startDate: string, today: string): string {
  const start = Date.parse(`${startDate}T12:00:00Z`);
  const now = Date.parse(`${today}T12:00:00Z`);
  const days = Math.round((start - now) / 86_400_000);
  if (days < 0) return "Already started";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days <= 7) return `In ${days} days`;
  return formatShortDate(startDate);
}

export function scorePercent(score: number | null): string {
  return score === null ? "" : `${Math.round(score)}`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function monthLabel(month: string): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "long", year: "numeric" }).format(
    new Date(`${month}-01T12:00:00Z`),
  );
}

export function safeExternalUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}
