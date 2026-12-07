import { describe, expect, it } from "vitest";
import {
  WEIGHTS,
  buildBehaviourProfile,
  haversineKm,
  rankEvents,
  scoreEvent,
  type RankableEvent,
  type RankingProfile,
} from "@led/shared";

const today = "2026-12-07";

function event(overrides: Partial<RankableEvent> = {}): RankableEvent {
  return {
    id: 1,
    slug: "example",
    title: "Example",
    category: "Music",
    tags: [],
    cityId: 1,
    cityName: "Bengaluru",
    latitude: 12.9716,
    longitude: 77.5946,
    startDate: "2026-12-12",
    endDate: null,
    startTime: null,
    timePrecision: "date",
    priceMinPaise: null,
    priceMaxPaise: null,
    eventType: "public_event",
    ...overrides,
  };
}

function profile(overrides: Partial<RankingProfile> = {}): RankingProfile {
  return {
    interests: [],
    tagWeights: [],
    budgetMaxPaise: null,
    schedule: "any",
    anchor: null,
    behaviour: buildBehaviourProfile([], new Date("2026-12-07T12:00:00.000Z")),
    personalizationEnabled: true,
    ...overrides,
  };
}

describe("recommender weights", () => {
  it("adds up to exactly one", () => {
    const total = Object.values(WEIGHTS).reduce((sum, value) => sum + value, 0);
    expect(total).toBeCloseTo(1, 10);
  });

  it("matches the documented 40/20/15/10/10/5 split", () => {
    expect(WEIGHTS).toEqual({
      interest: 0.4,
      behaviour: 0.2,
      distance: 0.15,
      budget: 0.1,
      schedule: 0.1,
      upcoming: 0.05,
    });
  });
});

describe("distance", () => {
  it("computes a plausible Bengaluru to Mumbai distance", () => {
    const km = haversineKm({ lat: 12.9716, lng: 77.5946 }, { lat: 19.076, lng: 72.8777 });
    expect(km).toBeGreaterThan(820);
    expect(km).toBeLessThan(870);
  });

  it("is unavailable, not zero, when there is no anchor", () => {
    const fit = scoreEvent(event(), profile(), today);
    const distance = fit.components.find((entry) => entry.key === "distance");
    expect(distance?.available).toBe(false);
    expect(distance?.value).toBeNull();
  });
});

describe("general discovery", () => {
  it("never claims a numeric score without interests or behaviour", () => {
    const fit = scoreEvent(event(), profile(), today);
    expect(fit.mode).toBe("general");
    expect(fit.score).toBeNull();
    expect(fit.components.every((entry) => entry.points === 0)).toBe(true);
  });

  it("stays general when personalisation is switched off", () => {
    const fit = scoreEvent(
      event(),
      profile({
        personalizationEnabled: false,
        interests: [{ category: "Music", weight: 1 }],
      }),
      today,
    );
    expect(fit.mode).toBe("general");
    expect(fit.score).toBeNull();
  });

  it("keeps factual reasons rather than match claims", () => {
    const fit = scoreEvent(event({ priceMinPaise: 0, priceMaxPaise: 0 }), profile(), today);
    expect(fit.reasons).toContain("Free entry");
    expect(fit.reasons).toContain("In Bengaluru");
  });
});

describe("personalised scoring", () => {
  it("scores an interest match and leaves other categories in general discovery", () => {
    const personal = profile({ interests: [{ category: "Music", weight: 1 }] });
    const liked = scoreEvent(event({ category: "Music" }), personal, today);
    const unliked = scoreEvent(event({ id: 2, category: "Tech" }), personal, today);
    expect(liked.mode).toBe("personalised");
    expect(liked.score).not.toBeNull();
    // No interest or behaviour evidence for Tech, so no numeric claim is made.
    expect(unliked.mode).toBe("general");
    expect(unliked.score).toBeNull();
    expect(liked.score as number).toBeGreaterThan(0);
  });

  it("weights a favourite category above a curiosity", () => {
    const favourite = scoreEvent(
      event(),
      profile({ interests: [{ category: "Music", weight: 1 }] }),
      today,
    );
    const curious = scoreEvent(
      event(),
      profile({ interests: [{ category: "Music", weight: 0.4 }] }),
      today,
    );
    expect(favourite.score as number).toBeGreaterThan(curious.score as number);
  });

  it("marks the budget factor unavailable when the price is unpublished", () => {
    const fit = scoreEvent(
      event({ priceMinPaise: null }),
      profile({ interests: [{ category: "Music", weight: 1 }], budgetMaxPaise: 100_000 }),
      today,
    );
    const budget = fit.components.find((entry) => entry.key === "budget");
    expect(budget?.available).toBe(false);
    expect(budget?.points).toBe(0);
  });

  it("marks the schedule factor unavailable for a date-only observance", () => {
    const fit = scoreEvent(
      event({ timePrecision: "date", startTime: null }),
      profile({ interests: [{ category: "Music", weight: 1 }], schedule: "evening" }),
      today,
    );
    const schedule = fit.components.find((entry) => entry.key === "schedule");
    expect(schedule?.available).toBe(false);
  });

  it("renormalises across the available weights so scores stay in 0–100", () => {
    const fit = scoreEvent(
      event({ latitude: null, longitude: null, priceMinPaise: null }),
      profile({ interests: [{ category: "Music", weight: 1 }] }),
      today,
    );
    const totalPoints = fit.components.reduce((sum, entry) => sum + entry.points, 0);
    expect(totalPoints).toBeGreaterThan(0);
    expect(totalPoints).toBeLessThanOrEqual(100.5);
    expect(fit.score).toBe(Math.round(totalPoints));
  });
});

describe("ranking order", () => {
  it("sorts higher scores first and breaks ties by date", () => {
    const personal = profile({ interests: [{ category: "Music", weight: 1 }] });
    const ranked = rankEvents(
      [
        event({ id: 1, category: "Tech", startDate: "2026-12-09" }),
        event({ id: 2, category: "Music", startDate: "2027-01-20" }),
        event({ id: 3, category: "Music", startDate: "2026-12-11" }),
      ],
      personal,
      today,
    );
    expect(ranked[0]?.event.id).toBe(3);
    expect(ranked[1]?.event.id).toBe(2);
    expect(ranked[2]?.event.id).toBe(1);
  });
});

describe("behaviour profile", () => {
  it("reports no signal for an empty history", () => {
    const behaviour = buildBehaviourProfile([], new Date("2026-12-07T12:00:00.000Z"));
    expect(behaviour.hasSignal).toBe(false);
    expect(behaviour.strongestCategory).toBeNull();
  });

  it("decays older interactions more than recent ones", () => {
    const now = new Date("2026-12-07T12:00:00.000Z");
    const recent = buildBehaviourProfile(
      [{ category: "Music", tags: [], action: "save", createdAt: "2026-12-06T10:00:00.000Z" }],
      now,
    );
    const old = buildBehaviourProfile(
      [{ category: "Music", tags: [], action: "save", createdAt: "2026-06-01T10:00:00.000Z" }],
      now,
    );
    expect(recent.hasSignal).toBe(true);
    expect(recent.categoryAffinity.Music ?? 0).toBeGreaterThan(old.categoryAffinity.Music ?? 0);
  });
});
