import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type {
  ImportCommitResponse,
  ImportPreviewResponse,
  MetaResponse,
} from "../../lib/types";
import { useToast } from "../../context/ToastContext";
import {
  ErrorPanel,
  LoadingPanel,
  SectionHeading,
  primaryButtonClass,
  secondaryButtonClass,
} from "../../components/ui";

interface TemplateResponse {
  note: string;
  record: Record<string, unknown>;
}

function statusTone(ok: boolean, duplicate?: boolean): string {
  if (!ok) return "border-accent/40 bg-accent/5 text-ink";
  if (duplicate) return "border-line bg-surface-2 text-muted";
  return "border-verified/40 bg-verified/5 text-ink";
}

export function AdminImportPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [payload, setPayload] = useState("");
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [committed, setCommitted] = useState<ImportCommitResponse | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const template = useQuery({
    queryKey: ["admin", "import-template"],
    queryFn: () => api<TemplateResponse>("/api/admin/import/template"),
    staleTime: Infinity,
  });

  const meta = useQuery({
    queryKey: ["meta"],
    queryFn: () => api<MetaResponse>("/api/meta"),
    staleTime: 10 * 60_000,
  });

  function readRecords(): unknown[] | null {
    setParseError(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(payload);
    } catch {
      setParseError("That is not valid JSON. Paste an array of records, or a single record object.");
      return null;
    }
    if (Array.isArray(parsed)) return parsed;
    if (parsed && typeof parsed === "object") return [parsed];
    setParseError("The JSON must be an object or an array of objects.");
    return null;
  }

  const previewMutation = useMutation({
    mutationFn: (records: unknown[]) =>
      api<ImportPreviewResponse>("/api/admin/import/preview", {
        method: "POST",
        body: { records },
      }),
    onSuccess: (result) => {
      setPreview(result);
      setCommitted(null);
    },
    onError: (error) =>
      notify(error instanceof Error ? error.message : "The preview failed.", "error"),
  });

  const commitMutation = useMutation({
    mutationFn: (records: unknown[]) =>
      api<ImportCommitResponse>("/api/admin/import/commit", {
        method: "POST",
        body: { records },
      }),
    onSuccess: (result) => {
      setCommitted(result);
      setPreview(null);
      notify(`Imported ${result.summary.inserted} record(s).`);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      void queryClient.invalidateQueries({ queryKey: ["search"] });
      void queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      void queryClient.invalidateQueries({ queryKey: ["meta"] });
    },
    onError: (error) =>
      notify(error instanceof Error ? error.message : "The import failed.", "error"),
  });

  const pending = previewMutation.isPending || commitMutation.isPending;
  const validRecords = preview?.results.filter((result) => result.ok && !result.duplicate) ?? [];

  return (
    <div className="grid gap-6">
      <SectionHeading
        label="Bring in a record"
        title="Validated import"
        action={
          <button
            type="button"
            disabled={pending || !template.data}
            onClick={() => {
              if (!template.data) return;
              setPayload(JSON.stringify([template.data.record], null, 2));
              setPreview(null);
              setCommitted(null);
              setParseError(null);
            }}
            className={secondaryButtonClass()}
          >
            Load a template
          </button>
        }
      />

      <div className="rounded border border-line bg-surface/50 px-4 py-3 text-sm leading-relaxed text-muted">
        <p className="font-semibold text-ink">Nothing is written until you press the commit button.</p>
        <p className="mt-1">
          Preview validates every record against the same schema the seed uses. A record needs a
          title, a slug, a date, and at least one source you actually opened, with a matching
          verification timestamp. Duplicate slugs are reported and skipped.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="grid gap-2">
          <label htmlFor="import-json" className="text-xs font-semibold text-muted">
            JSON records, one object or an array
          </label>
          <textarea
            id="import-json"
            value={payload}
            onChange={(event) => {
              setPayload(event.target.value);
              setPreview(null);
              setCommitted(null);
            }}
            rows={20}
            spellCheck={false}
            placeholder={'[\n  {\n    "title": "…",\n    "slug": "…"\n  }\n]'}
            className="min-h-[320px] w-full rounded border border-line bg-surface px-3 py-2 font-mono text-xs leading-relaxed text-ink focus:border-accent focus:outline-none"
          />
          {parseError ? (
            <p role="alert" className="rounded border border-accent/40 bg-accent/5 px-3 py-2 text-sm text-ink">
              {parseError}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending || !payload.trim()}
              onClick={() => {
                const records = readRecords();
                if (records) previewMutation.mutate(records);
              }}
              className={primaryButtonClass()}
            >
              {previewMutation.isPending ? "Checking" : "Preview these records"}
            </button>
            <button
              type="button"
              disabled={!preview || validRecords.length === 0 || pending}
              onClick={() => {
                const records = readRecords();
                if (records) commitMutation.mutate(records);
              }}
              className={secondaryButtonClass()}
            >
              {commitMutation.isPending
                ? "Committing"
                : `Commit ${validRecords.length || ""} valid ${validRecords.length === 1 ? "record" : "records"}`}
            </button>
            <button
              type="button"
              onClick={() => {
                setPayload("");
                setPreview(null);
                setCommitted(null);
                setParseError(null);
              }}
              className="min-h-11 rounded border border-line px-4 text-sm text-muted hover:text-ink"
            >
              Clear
            </button>
          </div>
        </div>

        <aside className="grid content-start gap-4">
          <div className="rounded border border-line bg-surface p-4">
            <p className="eyebrow">Reference</p>
            <p className="mt-1.5 text-sm text-muted">
              {meta.data
                ? `${meta.data.cities.length} city ids and ${meta.data.states.length} state codes are available.`
                : "Loading city and state reference…"}
            </p>
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-semibold text-ink">
                Show state codes
              </summary>
              <ul className="mt-2 grid max-h-48 grid-cols-2 gap-1 overflow-y-auto text-[0.7rem] text-muted">
                {meta.data?.states.map((state) => (
                  <li key={state.code}>
                    <span className="font-mono text-ink">{state.code}</span> {state.name}
                  </li>
                ))}
              </ul>
            </details>
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-semibold text-ink">
                Show city ids with records
              </summary>
              <ul className="mt-2 grid max-h-48 gap-1 overflow-y-auto text-[0.7rem] text-muted">
                {meta.data?.cities
                  .filter((city) => city.eventCount > 0)
                  .map((city) => (
                    <li key={city.id}>
                      <span className="font-mono text-ink">{city.id}</span> {city.name},{" "}
                      {city.stateCode}
                    </li>
                  ))}
              </ul>
            </details>
          </div>

          <div className="rounded border border-line bg-surface p-4 text-xs leading-relaxed text-muted">
            <p className="font-semibold text-ink">Category artwork</p>
            <p className="mt-1">
              Put a path like{" "}
              <code className="font-mono text-ink">/images/categories/music.svg</code> and set{" "}
              <code className="font-mono text-ink">imageKind</code> to{" "}
              <code className="font-mono text-ink">representative_artwork</code>. Only use{" "}
              <code className="font-mono text-ink">official_image</code> when the organiser page
              grants you the right to show it.
            </p>
          </div>
        </aside>
      </div>

      {preview ? (
        <section className="grid gap-3" aria-live="polite">
          <SectionHeading
            label="Preview"
            title={`${preview.valid} valid · ${preview.invalid} invalid · ${preview.duplicates} duplicate`}
          />
          <ul className="grid gap-2">
            {preview.results.map((result) => (
              <li
                key={result.index}
                className={`rounded border px-4 py-3 text-sm ${statusTone(result.ok, result.duplicate)}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    #{result.index + 1} {result.title ?? "(no title)"}
                  </span>
                  <span className="text-[0.65rem] font-semibold uppercase tracking-[0.1em]">
                    {!result.ok
                      ? "Invalid"
                      : result.duplicate
                        ? "Duplicate, will skip"
                        : "Ready to import"}
                  </span>
                </div>
                {result.slug ? (
                  <p className="mt-1 break-all font-mono text-[0.7rem] text-muted">{result.slug}</p>
                ) : null}
                {result.errors?.length ? (
                  <ul className="mt-2 grid gap-0.5 text-xs text-ink">
                    {result.errors.map((error) => (
                      <li key={error}>· {error}</li>
                    ))}
                  </ul>
                ) : null}
                {result.warnings?.length ? (
                  <ul className="mt-2 grid gap-0.5 text-xs text-muted">
                    {result.warnings.map((warning) => (
                      <li key={warning}>· {warning}</li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {committed ? (
        <section aria-live="polite" className="grid gap-3">
          <SectionHeading
            label="Committed"
            title={`${committed.summary.inserted} inserted · ${committed.summary.skipped} skipped`}
          />
          <div className="rounded border border-verified/40 bg-verified/5 px-4 py-3 text-sm">
            <p className="font-semibold text-ink">The audit log has an entry for this import.</p>
            {committed.inserted.length ? (
              <ul className="mt-2 grid gap-0.5 font-mono text-[0.72rem] text-muted">
                {committed.inserted.map((slug) => (
                  <li key={slug}>+ {slug}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-muted">No record was inserted.</p>
            )}
            {committed.skipped.length ? (
              <ul className="mt-2 grid gap-0.5 text-xs text-muted">
                {committed.skipped.map((skip) => (
                  <li key={skip.index}>
                    #{skip.index + 1} skipped: {skip.reason}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </section>
      ) : null}

      {template.isLoading ? <LoadingPanel label="Loading the import template" rows={2} /> : null}
      {template.isError ? (
        <ErrorPanel
          message="The import template could not be loaded."
          onRetry={() => void template.refetch()}
        />
      ) : null}
    </div>
  );
}
