import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import type { SchedulePreference, UserProfile } from "@led/shared";
import { api } from "../lib/api";
import type { MetaResponse } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { InterestPicker, type InterestValue } from "../components/InterestPicker";
import {
  PageSection,
  SectionHeading,
  fieldClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "../components/ui";

const schedules: { value: SchedulePreference; label: string }[] = [
  { value: "any", label: "Any day" },
  { value: "weekend", label: "Weekends" },
  { value: "weekday", label: "Weekdays" },
  { value: "evening", label: "Evenings" },
  { value: "morning", label: "Mornings" },
];

export function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const meta = useQuery({
    queryKey: ["meta"],
    queryFn: () => api<MetaResponse>("/api/meta"),
    staleTime: 10 * 60_000,
  });

  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [cityId, setCityId] = useState(user?.preferences.cityId ? String(user.preferences.cityId) : "");
  const [stateCode, setStateCode] = useState(user?.preferences.stateCode ?? "");
  const [budgetRupees, setBudgetRupees] = useState(
    user?.preferences.budgetMaxPaise === null || user?.preferences.budgetMaxPaise === undefined
      ? ""
      : String(user.preferences.budgetMaxPaise / 100),
  );
  const [radiusKm, setRadiusKm] = useState(
    user?.preferences.radiusKm === null || user?.preferences.radiusKm === undefined
      ? ""
      : String(user.preferences.radiusKm),
  );
  const [schedule, setSchedule] = useState<SchedulePreference>(user?.preferences.schedule ?? "any");
  const [personalization, setPersonalization] = useState(user?.preferences.personalizationEnabled ?? true);
  const [history, setHistory] = useState(user?.preferences.historyEnabled ?? true);
  const [interests, setInterests] = useState<InterestValue[]>(user?.interests ?? []);
  const [pending, setPending] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName);
    setCityId(user.preferences.cityId ? String(user.preferences.cityId) : "");
    setStateCode(user.preferences.stateCode ?? "");
    setBudgetRupees(
      user.preferences.budgetMaxPaise === null ? "" : String(user.preferences.budgetMaxPaise / 100),
    );
    setRadiusKm(user.preferences.radiusKm === null ? "" : String(user.preferences.radiusKm));
    setSchedule(user.preferences.schedule);
    setPersonalization(user.preferences.personalizationEnabled);
    setHistory(user.preferences.historyEnabled);
    setInterests(user.interests);
  }, [user]);

  if (!user) return null;

  const cityOptions = meta.data?.cities.slice().sort((a, b) => a.name.localeCompare(b.name)) ?? [];

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    setPending("profile");
    try {
      const result = await api<{ user: UserProfile }>("/api/me/profile", {
        method: "PATCH",
        body: { displayName },
      });
      setUser(result.user);
      notify("Display name updated.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not update the display name.", "error");
    } finally {
      setPending(null);
    }
  }

  async function savePreferences(event: React.FormEvent) {
    event.preventDefault();
    setPending("preferences");
    try {
      const result = await api<{ user: UserProfile }>("/api/me/preferences", {
        method: "PUT",
        body: {
          cityId: cityId ? Number(cityId) : null,
          stateCode: stateCode || null,
          budgetMaxPaise: budgetRupees === "" ? null : Math.round(Number(budgetRupees) * 100),
          radiusKm: radiusKm === "" ? null : Number(radiusKm),
          schedule,
          personalizationEnabled: personalization,
          historyEnabled: history,
        },
      });
      setUser(result.user);
      notify("Preferences saved.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not save preferences.", "error");
    } finally {
      setPending(null);
    }
  }

  async function saveInterests() {
    setPending("interests");
    try {
      const result = await api<{ user: UserProfile }>("/api/me/interests", {
        method: "PUT",
        body: { interests },
      });
      setUser(result.user);
      notify("Interest profile saved.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not save interests.", "error");
    } finally {
      setPending(null);
    }
  }

  function useLocation() {
    setLocationError(null);
    if (!("geolocation" in navigator)) {
      setLocationError("This browser does not expose location.");
      return;
    }
    setPending("location");
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const result = await api<{ user: UserProfile }>("/api/me/preferences", {
            method: "PUT",
            body: {
              useApproxLocation: true,
              approxLat: Number(position.coords.latitude.toFixed(4)),
              approxLng: Number(position.coords.longitude.toFixed(4)),
            },
          });
          setUser(result.user);
          notify("Approximate location saved for ranking. It stays in the local database.");
        } catch (error) {
          notify(error instanceof Error ? error.message : "Could not save the location.", "error");
        } finally {
          setPending(null);
        }
      },
      (error) => {
        setPending(null);
        setLocationError(
          error.code === error.PERMISSION_DENIED
            ? "Permission declined. You can still choose a city above."
            : "Could not read the location. Choose a city instead.",
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
    );
  }

  async function clearLocation() {
    setPending("location");
    try {
      const result = await api<{ user: UserProfile }>("/api/me/preferences", {
        method: "PUT",
        body: { useApproxLocation: false, approxLat: null, approxLng: null },
      });
      setUser(result.user);
      notify("Saved location cleared.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not clear the location.", "error");
    } finally {
      setPending(null);
    }
  }

  async function clearHistory() {
    setPending("history");
    try {
      const result = await api<{ removed: number; message: string }>("/api/me/history", { method: "DELETE" });
      setConfirmClear(false);
      notify(`${result.removed} activity ${result.removed === 1 ? "entry" : "entries"} removed. Saved events and bookings are unchanged.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not clear history.", "error");
    } finally {
      setPending(null);
    }
  }

  async function signOutEverywhere() {
    try {
      await api("/api/auth/logout-all", { method: "POST" });
      await logout();
      navigate("/");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not sign out everywhere.", "error");
    }
  }

  return (
    <PageSection className="max-w-4xl pb-16">
      <header className="border-b border-line pb-8 pt-10">
        <p className="eyebrow">Your account</p>
        <h1 className="display mt-3 text-4xl font-extrabold text-ink sm:text-5xl">{user.displayName}</h1>
        <p className="mt-3 text-sm text-muted">
          @{user.username} · {user.email} ·{" "}
          {user.role === "admin" ? (
            <Link to="/admin" className="font-semibold text-accent underline underline-offset-4">
              catalogue admin
            </Link>
          ) : (
            "standard account"
          )}
        </p>
      </header>

      <section className="py-8" aria-labelledby="identity-heading">
        <SectionHeading label="Identity" title="Display name" />
        <form onSubmit={saveProfile} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[240px] flex-1">
            <label htmlFor="profile-name" className="mb-1.5 block text-sm font-medium text-ink">
              Display name
            </label>
            <input
              id="profile-name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              maxLength={60}
              className={fieldClass()}
            />
          </div>
          <button type="submit" disabled={pending === "profile"} className={secondaryButtonClass()}>
            {pending === "profile" ? "Saving" : "Save name"}
          </button>
        </form>
      </section>

      <section className="border-t border-line py-8" aria-labelledby="preferences-heading">
        <SectionHeading label="Ranking inputs" title="Location, budget and schedule" />
        <form onSubmit={savePreferences} className="grid gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-city" className="mb-1.5 block text-sm font-medium text-ink">
                Home city
              </label>
              <select
                id="profile-city"
                value={cityId}
                onChange={(event) => {
                  const next = event.target.value;
                  setCityId(next);
                  const city = meta.data?.cities.find((entry) => String(entry.id) === next);
                  if (city) setStateCode(city.stateCode);
                }}
                className={fieldClass()}
              >
                <option value="">Not set</option>
                {cityOptions.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name}, {city.stateName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="profile-state" className="mb-1.5 block text-sm font-medium text-ink">
                State or union territory
              </label>
              <select
                id="profile-state"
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
            <div>
              <label htmlFor="profile-budget" className="mb-1.5 block text-sm font-medium text-ink">
                Maximum entry price in rupees
              </label>
              <input
                id="profile-budget"
                type="number"
                min={0}
                step={50}
                inputMode="numeric"
                placeholder="No limit"
                value={budgetRupees}
                onChange={(event) => setBudgetRupees(event.target.value)}
                className={fieldClass()}
              />
              <p className="mt-1 text-[0.7rem] text-muted">Leave empty for no budget limit. Use 0 for free events only.</p>
            </div>
            <div>
              <label htmlFor="profile-radius" className="mb-1.5 block text-sm font-medium text-ink">
                Preferred radius in kilometres
              </label>
              <input
                id="profile-radius"
                type="number"
                min={1}
                max={500}
                inputMode="numeric"
                placeholder="No radius"
                value={radiusKm}
                onChange={(event) => setRadiusKm(event.target.value)}
                className={fieldClass()}
              />
            </div>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink">Usual schedule</legend>
            <div className="flex flex-wrap gap-2">
              {schedules.map((option) => (
                <label
                  key={option.value}
                  className={`flex cursor-pointer items-center gap-2 rounded border px-3 py-2 text-sm ${
                    schedule === option.value ? "border-accent/60 bg-accent/5 text-ink" : "border-line text-muted"
                  }`}
                >
                  <input
                    type="radio"
                    name="profile-schedule"
                    value={option.value}
                    checked={schedule === option.value}
                    onChange={() => setSchedule(option.value)}
                    className="accent-[var(--accent)]"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-3">
            <label className="flex cursor-pointer items-start gap-3 rounded border border-line px-3 py-2.5">
              <input
                type="checkbox"
                checked={personalization}
                onChange={(event) => setPersonalization(event.target.checked)}
                className="mt-1 accent-[var(--accent)]"
              />
              <span>
                <span className="block text-sm font-medium text-ink">Use my profile in ranking</span>
                <span className="block text-xs text-muted">
                  When off, every surface falls back to factual general discovery.
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded border border-line px-3 py-2.5">
              <input
                type="checkbox"
                checked={history}
                onChange={(event) => setHistory(event.target.checked)}
                className="mt-1 accent-[var(--accent)]"
              />
              <span>
                <span className="block text-sm font-medium text-ink">Record view history</span>
                <span className="block text-xs text-muted">
                  Views, saves and demo bookings improve the activity signal. Turning this off stops
                  new view records.
                </span>
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={pending === "preferences"} className={primaryButtonClass()}>
              {pending === "preferences" ? "Saving" : "Save preferences"}
            </button>
            {user.preferences.useApproxLocation && user.preferences.approxLat !== null ? (
              <span className="text-xs text-verified">
                Approximate location saved ({user.preferences.approxLat}, {user.preferences.approxLng}).
              </span>
            ) : (
              <span className="text-xs text-muted">No saved coordinates.</span>
            )}
          </div>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2 rounded border border-line bg-surface px-4 py-3">
          <p className="mr-auto text-xs text-muted">
            Device location is optional. It is read only after you press the button.
          </p>
          <button
            type="button"
            onClick={useLocation}
            disabled={pending === "location"}
            className="min-h-9 rounded border border-line px-3 text-xs font-semibold text-ink hover:border-accent/60 disabled:opacity-55"
          >
            {pending === "location" ? "Locating" : "Use approximate location"}
          </button>
          {user.preferences.useApproxLocation ? (
            <button
              type="button"
              onClick={() => void clearLocation()}
              className="min-h-9 rounded border border-line px-3 text-xs text-muted hover:text-ink"
            >
              Clear saved location
            </button>
          ) : null}
        </div>
        {locationError ? <p className="mt-2 text-xs text-accent">{locationError}</p> : null}
      </section>

      <section className="border-t border-line py-8" aria-labelledby="interests-heading">
        <SectionHeading label="Interests" title="What you want more of" />
        <InterestPicker value={interests} onChange={setInterests} compact counts={meta.data?.categoryCounts} />
        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => void saveInterests()}
            disabled={pending === "interests"}
            className={primaryButtonClass()}
          >
            {pending === "interests" ? "Saving" : "Save interests"}
          </button>
          <Link to="/onboarding" className="text-sm text-muted underline underline-offset-4 hover:text-ink">
            Open the guided setup
          </Link>
        </div>
      </section>

      <section className="border-t border-line py-8" aria-labelledby="data-heading">
        <SectionHeading label="Your data" title="Export, clear, sign out" />
        <div className="grid gap-3 sm:grid-cols-3">
          <a href="/api/me/export" download className={secondaryButtonClass()}>
            Export my data as JSON
          </a>
          {confirmClear ? (
            <div className="flex flex-wrap items-center gap-2 rounded border border-accent/40 bg-accent/5 px-3 py-2">
              <span className="text-xs text-ink">Clear all activity?</span>
              <button
                type="button"
                onClick={() => void clearHistory()}
                disabled={pending === "history"}
                className="min-h-8 rounded bg-accent px-2.5 text-xs font-semibold text-accent-ink disabled:opacity-55"
              >
                Confirm
              </button>
              <button type="button" onClick={() => setConfirmClear(false)} className="min-h-8 rounded border border-line px-2.5 text-xs text-ink">
                Cancel
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmClear(true)} className={secondaryButtonClass()}>
              Clear activity history
            </button>
          )}
          <button type="button" onClick={() => void signOutEverywhere()} className={secondaryButtonClass()}>
            Sign out of every session
          </button>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Export returns your profile, saved event ids, bookings and an activity count. Clearing
          history deletes every view, save and booking signal, but leaves saved events and demo
          bookings intact.
        </p>
      </section>
    </PageSection>
  );
}
