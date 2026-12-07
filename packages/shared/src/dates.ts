/**
 * Date helpers. Every calendar day in this project is an India-local
 * (Asia/Kolkata) day stored as a plain YYYY-MM-DD string. We never persist
 * "N days from today", and we never let a server timezone shift a date.
 */

export const IST_TIMEZONE = "Asia/Kolkata";

const DAY_MS = 86_400_000;

export function istDateString(instant: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function istClock(instant: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(instant);
}

export function isValidDateString(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(`${value}T12:00:00Z`);
  if (Number.isNaN(parsed)) return false;
  return new Date(parsed).toISOString().slice(0, 10) === value;
}

function toUtcNoon(date: string): Date {
  if (!isValidDateString(date)) throw new Error(`Invalid calendar date: ${date}`);
  return new Date(`${date}T12:00:00Z`);
}

export function addDays(date: string, days: number): string {
  return new Date(toUtcNoon(date).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

export function dayOfWeek(date: string): number {
  return toUtcNoon(date).getUTCDay();
}

export function startOfMonth(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

export function endOfMonth(date: string): string {
  const [year, month] = date.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(year, month, 0, 12)).toISOString().slice(0, 10);
}

export function startOfNextMonth(date: string): string {
  const [year, month] = date.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(year, month, 1, 12)).toISOString().slice(0, 10);
}

export function endOfNextMonth(date: string): string {
  return endOfMonth(startOfNextMonth(date));
}

/** Saturday and Sunday of the weekend that contains (or follows) today. */
export function currentWeekend(today: string): { from: string; to: string } {
  const dow = dayOfWeek(today);
  if (dow === 6) return { from: today, to: addDays(today, 1) };
  if (dow === 0) return { from: addDays(today, -1), to: today };
  const saturday = addDays(today, 6 - dow);
  return { from: saturday, to: addDays(saturday, 1) };
}

export function nextWeekend(today: string): { from: string; to: string } {
  const weekend = currentWeekend(today);
  return { from: addDays(weekend.from, 7), to: addDays(weekend.to, 7) };
}

export function mondayOfWeek(date: string): string {
  const dow = dayOfWeek(date);
  return addDays(date, -(dow === 0 ? 6 : dow - 1));
}

export function weekdayIndex(name: string): number | null {
  const key = name.toLowerCase().slice(0, 3);
  const map: Record<string, number> = {
    sun: 0,
    mon: 1,
    tue: 2,
    wed: 3,
    thu: 4,
    fri: 5,
    sat: 6,
  };
  return map[key] ?? null;
}

/** The next occurrence of a weekday, today included. */
export function nextWeekday(today: string, target: number): string {
  const delta = (target - dayOfWeek(today) + 7) % 7;
  return addDays(today, delta);
}

export function daysUntil(from: string, to: string): number {
  return Math.round((toUtcNoon(to).getTime() - toUtcNoon(from).getTime()) / DAY_MS);
}

export function isEventPast(startDate: string, endDate: string | null, today: string): boolean {
  return (endDate ?? startDate) < today;
}

export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(toUtcNoon(date));
}

export function formatShortDate(date: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  }).format(toUtcNoon(date));
}

export function formatMonthDay(date: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
  }).format(toUtcNoon(date));
}

export function formatWeekday(date: string): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "short" }).format(
    toUtcNoon(date),
  );
}

export function formatDateRange(startDate: string, endDate: string | null): string {
  if (!endDate || endDate === startDate) return formatDate(startDate);
  const startYear = startDate.slice(0, 4);
  const endYear = endDate.slice(0, 4);
  const sameMonth = startDate.slice(0, 7) === endDate.slice(0, 7);
  const startDay = Number(startDate.slice(8, 10));
  const endDay = Number(endDate.slice(8, 10));
  const endLabel = `${endDay} ${formatMonthName(endDate)}`;
  if (sameMonth) return `${startDay}–${endLabel} ${endYear}`;
  const startLabel = `${startDay} ${formatMonthName(startDate)}`;
  if (startYear === endYear) return `${startLabel} – ${endLabel} ${endYear}`;
  return `${startLabel} ${startYear} – ${endLabel} ${endYear}`;
}

function formatMonthName(date: string): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "short" }).format(
    toUtcNoon(date),
  );
}

export function formatClock(time: string | null): string {
  if (!time || !/^\d{2}:\d{2}$/.test(time)) return "";
  const [hour, minute] = time.split(":").map(Number) as [number, number];
  const suffix = hour >= 12 ? "pm" : "am";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export function timeToMinutes(time: string | null): number | null {
  if (!time || !/^\d{2}:\d{2}$/.test(time)) return null;
  const [hour, minute] = time.split(":").map(Number) as [number, number];
  return hour * 60 + minute;
}

export function timeOfDayFor(time: string | null): "morning" | "afternoon" | "evening" | "night" | null {
  const minutes = timeToMinutes(time);
  if (minutes === null) return null;
  if (minutes < 12 * 60) return "morning";
  if (minutes < 17 * 60) return "afternoon";
  if (minutes < 21 * 60) return "evening";
  return "night";
}

export function formatRupees(paise: number | null | undefined): string | null {
  if (paise === null || paise === undefined) return null;
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

export function formatPrice(priceMinPaise: number | null, priceMaxPaise: number | null): string {
  if (priceMinPaise === null && priceMaxPaise === null) return "Price not published";
  if (priceMinPaise === 0 && (priceMaxPaise === null || priceMaxPaise === 0)) return "Free entry";
  // Some listings publish the two bounds the other way round; show the cheaper first.
  const bounds = [priceMinPaise, priceMaxPaise].filter(
    (value): value is number => value !== null,
  );
  const low = Math.min(...bounds);
  const high = Math.max(...bounds);
  const min = formatRupees(low);
  const max = formatRupees(high);
  if (min && max && min !== max) return `${min}–${max}`;
  return (min ?? max) as string;
}
