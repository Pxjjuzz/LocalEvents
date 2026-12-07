import { Router } from "express";
import { CATEGORIES, istDateString } from "@led/shared";
import { catalogueContext } from "../lib/request-context.js";
import { loadCities, queryEvents } from "../lib/catalogue.js";

export const metaRouter: Router = Router();

metaRouter.get("/meta", (_req, res) => {
  const context = catalogueContext();
  const upcoming = queryEvents({ includePast: false, today: istDateString() });

  const cityCounts = new Map<number, number>();
  const stateCounts = new Map<string, number>();
  const categoryCounts: Record<string, number> = {};
  for (const category of CATEGORIES) categoryCounts[category] = 0;
  for (const event of upcoming) {
    if (event.cityId !== null) cityCounts.set(event.cityId, (cityCounts.get(event.cityId) ?? 0) + 1);
    stateCounts.set(event.stateCode, (stateCounts.get(event.stateCode) ?? 0) + 1);
    categoryCounts[event.category] = (categoryCounts[event.category] ?? 0) + 1;
  }

  res.json({
    today: context.today,
    app: {
      name: "AI-Based Personalised Local Events and Festival Discovery",
      shortName: "Local Events India",
      version: context.meta.catalogue_version ?? "2026.12.1",
      mode: "offline-deterministic",
    },
    categories: CATEGORIES,
    categoryCounts,
    states: context.states.map((state) => ({
      ...state,
      eventCount: stateCounts.get(state.code) ?? 0,
    })),
    cities: loadCities().map((city) => ({
      ...city,
      eventCount: cityCounts.get(city.id) ?? 0,
    })),
    tags: context.tags,
    catalogue: {
      refreshedAt: context.meta.catalogue_refreshed_at ?? null,
      version: context.meta.catalogue_version ?? null,
      publicEvents: Number(context.meta.catalogue_public_events ?? 0),
      observances: Number(context.meta.catalogue_observances ?? 0),
      upcoming: upcoming.length,
      policy:
        "Only records with an opened official or organiser source are published. Observances are date-only and are never presented as ticketed events.",
    },
  });
});
