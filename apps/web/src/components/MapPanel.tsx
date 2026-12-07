import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { EventCardData } from "@led/shared";
import "leaflet/dist/leaflet.css";
import { eventDate, placeLabel } from "../lib/format";

export function MapPanel({
  events,
  height = 420,
}: {
  events: EventCardData[];
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"idle" | "ready" | "failed">("idle");

  const located = events.filter(
    (event) => event.latitude !== null && event.longitude !== null,
  );

  useEffect(() => {
    if (status !== "ready" || !containerRef.current) return;
    const pointsSource = events.filter(
      (event) => event.latitude !== null && event.longitude !== null,
    );
    if (pointsSource.length === 0) return;
    let cancelled = false;
    let map: import("leaflet").Map | null = null;

    void (async () => {
      try {
        const L = await import("leaflet");
        if (cancelled || !containerRef.current) return;
        map = L.map(containerRef.current, {
          scrollWheelZoom: false,
          attributionControl: true,
        });
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 18,
          attribution: "&copy; OpenStreetMap contributors",
        }).addTo(map);

        const points: [number, number][] = [];
        for (const event of pointsSource) {
          const lat = event.latitude as number;
          const lng = event.longitude as number;
          points.push([lat, lng]);
          const icon = L.divIcon({
            className: "",
            html: `<span style="display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--accent);color:var(--accent-ink);font:700 11px/1 var(--font-sans);border:2px solid var(--surface);box-shadow:0 2px 8px rgba(0,0,0,.35)">${event.startDate.slice(8, 10)}</span>`,
            iconSize: [26, 26],
            iconAnchor: [13, 13],
          });
          L.marker([lat, lng], { icon, title: event.title, alt: `${event.title} map marker` })
            .addTo(map)
            .bindPopup(
              `<strong>${escapeHtml(event.title)}</strong><br>${escapeHtml(placeLabel(event))}<br>${escapeHtml(eventDate(event))}<br><a href="/events/${encodeURIComponent(event.slug)}">Open event</a>`,
            );
        }
        if (points.length === 1 && points[0]) {
          map.setView(points[0], 9);
        } else if (points.length > 1) {
          map.fitBounds(L.latLngBounds(points).pad(0.25));
        }
      } catch {
        if (!cancelled) setStatus("failed");
      }
    })();

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [status, events]);

  if (located.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-line bg-surface/50 p-6 text-sm text-muted">
        None of these records has coordinates in the catalogue. The map is optional: every event
        still lists its city, venue and source below.
      </div>
    );
  }

  if (status === "idle") {
    return (
      <div className="rounded-md border border-line bg-surface/60 p-6">
        <p className="text-sm text-muted">
          The map loads OpenStreetMap tiles from the network. It is optional.
        </p>
        <button
          type="button"
          onClick={() => setStatus("ready")}
          className="mt-3 inline-flex min-h-10 items-center rounded border border-line bg-surface px-3 text-sm font-semibold text-ink hover:border-accent/60"
        >
          Load the map
        </button>
      </div>
    );
  }

  if (status === "failed") {
    return (
      <div role="alert" className="rounded-md border border-line bg-surface/60 p-6">
        <p className="text-sm font-semibold text-ink">The map could not load.</p>
        <p className="mt-1 text-sm text-muted">
          This can happen offline or when the tile host is blocked. Use the list of results
          instead; coordinates and venues are still shown on each record.
        </p>
      </div>
    );
  }

  return (
    <div className="map-shell">
      <div
        ref={containerRef}
        style={{ height }}
        className="w-full overflow-hidden rounded-md border border-line"
        role="region"
        aria-label="Map of search results with coordinates"
      />
      <p className="mt-2 text-[0.7rem] text-muted">
        {located.length} of {events.length} results have coordinates. Base map &copy; OpenStreetMap
        contributors. No location data leaves this machine except tile requests.
      </p>
    </div>
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function MapToggle({
  show,
  onToggle,
}: {
  show: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={show}
      className={`inline-flex min-h-10 items-center gap-2 rounded border px-3 text-sm font-semibold transition-colors ${
        show ? "border-accent/60 bg-accent/10 text-ink" : "border-line bg-surface text-muted hover:text-ink"
      }`}
    >
      {show ? "Hide map" : "Show map"}
    </button>
  );
}

export function MapFallbackList({ events }: { events: EventCardData[] }) {
  return (
    <ul className="grid gap-2 text-sm">
      {events.slice(0, 8).map((event) => (
        <li key={event.id}>
          <Link to={`/events/${event.slug}`} className="text-ink underline decoration-line hover:decoration-accent">
            {event.title}
          </Link>{" "}
          <span className="text-muted">{placeLabel(event)}</span>
        </li>
      ))}
    </ul>
  );
}
