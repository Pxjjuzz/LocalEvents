import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import type { SchedulePreference } from "@led/shared";
import { api } from "../lib/api";
import type { MetaResponse } from "../lib/types";
import { useToast } from "../context/ToastContext";
import { InterestPicker, type InterestValue } from "../components/InterestPicker";
import { fieldClass, primaryButtonClass, secondaryButtonClass } from "../components/ui";
import { useAuth } from "../context/AuthContext";

const budgetOptions = [
  { value: "", label: "No budget limit" },
  { value: "0", label: "Free events only" },
  { value: "50000", label: "Up to ₹500" },
  { value: "100000", label: "Up to ₹1,000" },
  { value: "250000", label: "Up to ₹2,500" },
  { value: "500000", label: "Up to ₹5,000" },
];

const schedules: { value: SchedulePreference; label: string; note: string }[] = [
  { value: "any", label: "Any day", note: "Do not filter by schedule." },
  { value: "weekend", label: "Weekends", note: "Saturday and Sunday." },
  { value: "weekday", label: "Weekdays", note: "Monday to Friday." },
  { value: "evening", label: "Evenings", note: "Known start time after 5 pm." },
  { value: "morning", label: "Mornings", note: "Known start time before noon." },
];

export function OnboardingPage() {
  const { user, refresh } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const meta = useQuery({
    queryKey: ["meta"],
    queryFn: () => api<MetaResponse>("/api/meta"),
    staleTime: 10 * 60_000,
  });

  const [cityId, setCityId] = useState(user?.preferences.cityId ? String(user.preferences.cityId) : "");
  const [stateCode, setStateCode] = useState(user?.preferences.stateCode ?? "");
  const [budget, setBudget] = useState(
    user?.preferences.budgetMaxPaise === null || user?.preferences.budgetMaxPaise === undefined
      ? ""
      : String(user.preferences.budgetMaxPaise),
  );
  const [schedule, setSchedule] = useState<SchedulePreference>(user?.preferences.schedule ?? "any");
  const [interests, setInterests] = useState<InterestValue[]>(user?.interests ?? []);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cityOptions = meta.data?.cities.slice().sort((a, b) => a.name.localeCompare(b.name)) ?? [];

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (interests.filter((entry) => entry.weight > 0).length === 0) {
      setError("Choose at least one category, or use the skip link below to stay in general discovery.");
      return;
    }
    setPending(true);
    try {
      await api("/api/me/preferences", {
        method: "PUT",
        body: {
          cityId: cityId ? Number(cityId) : null,
          stateCode: stateCode || null,
          budgetMaxPaise: budget === "" ? null : Number(budget),
          schedule,
        },
      });
      await api("/api/me/interests", {
        method: "PUT",
        body: { interests },
      });
      await refresh();
      notify("Preferences saved. The ranking now uses them.");
      navigate("/explore");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save preferences.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[980px] px-4 py-12 sm:px-6 lg:py-16">
      <div className="border-b border-line pb-6">
        <p className="eyebrow">Step one of one</p>
        <h1 className="display mt-3 text-4xl font-extrabold text-ink sm:text-5xl">
          Give the ranking something real to work with.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
          This takes about a minute. Everything you choose is stored locally and can be edited or
          removed later. If you skip, the catalogue stays in general discovery and never claims a
          personal match.
        </p>
      </div>

      <form onSubmit={save} className="mt-8 grid gap-10">
        <section aria-labelledby="where-heading">
          <div className="mb-3 flex items-baseline gap-3">
            <span className="font-display text-2xl font-extrabold text-accent">01</span>
            <div>
              <h2 id="where-heading" className="font-display text-xl font-semibold text-ink">
                Where are you starting from?
              </h2>
              <p className="text-sm text-muted">Used for distance and for the default city view.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="onboard-city" className="mb-1.5 block text-sm font-medium text-ink">
                City
              </label>
              <select
                id="onboard-city"
                value={cityId}
                onChange={(event) => {
                  const next = event.target.value;
                  setCityId(next);
                  const city = meta.data?.cities.find((entry) => String(entry.id) === next);
                  if (city) setStateCode(city.stateCode);
                }}
                className={fieldClass()}
              >
                <option value="">Choose later</option>
                {cityOptions.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name}, {city.stateName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="onboard-state" className="mb-1.5 block text-sm font-medium text-ink">
                State or union territory
              </label>
              <select
                id="onboard-state"
                value={stateCode}
                onChange={(event) => setStateCode(event.target.value)}
                className={fieldClass()}
              >
                <option value="">All of India</option>
                {meta.data?.states.map((state) => (
                  <option key={state.code} value={state.code}>
                    {state.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <section aria-labelledby="taste-heading">
          <div className="mb-3 flex items-baseline gap-3">
            <span className="font-display text-2xl font-extrabold text-accent">02</span>
            <div>
              <h2 id="taste-heading" className="font-display text-xl font-semibold text-ink">
                What do you actually go out for?
              </h2>
              <p className="text-sm text-muted">
                Interest carries 40% of the score. Favourites count more than curiosities.
              </p>
            </div>
          </div>
          <InterestPicker value={interests} onChange={setInterests} counts={meta.data?.categoryCounts} />
        </section>

        <section aria-labelledby="practical-heading">
          <div className="mb-3 flex items-baseline gap-3">
            <span className="font-display text-2xl font-extrabold text-accent">03</span>
            <div>
              <h2 id="practical-heading" className="font-display text-xl font-semibold text-ink">
                Budget and timing
              </h2>
              <p className="text-sm text-muted">
                These only score where the catalogue has a published price or start time.
              </p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="onboard-budget" className="mb-1.5 block text-sm font-medium text-ink">
                Entry budget
              </label>
              <select
                id="onboard-budget"
                value={budget}
                onChange={(event) => setBudget(event.target.value)}
                className={fieldClass()}
              >
                {budgetOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-medium text-ink">When do you usually go?</span>
              <div className="grid gap-1.5">
                {schedules.map((option) => (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-start gap-2 rounded border px-3 py-2 text-sm ${
                      schedule === option.value ? "border-accent/60 bg-accent/5" : "border-line"
                    }`}
                  >
                    <input
                      type="radio"
                      name="schedule"
                      value={option.value}
                      checked={schedule === option.value}
                      onChange={() => setSchedule(option.value)}
                      className="mt-1 accent-[var(--accent)]"
                    />
                    <span>
                      <span className="font-medium text-ink">{option.label}</span>
                      <span className="block text-xs text-muted">{option.note}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </section>

        {error ? (
          <p role="alert" className="rounded border border-accent/40 bg-accent/5 px-3 py-2 text-sm text-ink">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-6">
          <button type="submit" disabled={pending} className={primaryButtonClass()}>
            {pending ? "Saving preferences" : "Save and open the catalogue"}
          </button>
          <Link to="/explore" className={secondaryButtonClass()}>
            Skip for now
          </Link>
          <p className="text-xs text-muted">You can change all of this on your profile page.</p>
        </div>
      </form>
    </div>
  );
}
