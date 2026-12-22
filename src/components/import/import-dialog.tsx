"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  UploadCloud,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Loader2,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import {
  applyMapping,
  validateMappedRow,
  normalizeDedupeKey,
  type ColumnMapping,
  type ImportConfig,
  type ImportField,
  type RowError,
} from "@/lib/import/customer-import";
import { useI18n } from "@/lib/i18n/language-provider";
import type { TKey } from "@/lib/i18n/dictionaries";

type Step = "upload" | "map" | "preview" | "importing" | "summary";

interface ParsedData {
  fileName: string;
  headers: string[];
  rows: string[][];
  totalRows: number;
  truncated: boolean;
  suggestedMapping: ColumnMapping;
}

interface PreviewRow {
  rowNumber: number; // 1-based data row number as it appears in the file
  values: Record<string, string | null>;
  valid: boolean;
  errors: string[];
  rowErrors: RowError[];
  duplicateInFile: boolean;
}

interface ImportSummary {
  imported: number;
  updated: number;
  skipped: number;
  failed: number;
  /** `message` stays English (it goes into the failed-rows CSV); `display` is shown on screen. */
  errors: { index: number; name: string; key: string; message: string; display: string }[];
}

const BATCH_SIZE = 100;

// Display labels for the import field keys (the config labels stay English
// because the server also uses them for header auto-detection).
const FIELD_LABEL_KEYS: Record<string, TKey> = {
  full_name: "field.fullName",
  email: "field.email",
  phone: "field.phone",
  company: "field.company",
  linkedin: "field.linkedin",
  name: "field.companyName",
  address: "field.address",
};

/**
 * Generic bulk-import wizard (Upload → Map → Preview → Import → Summary).
 * Driven entirely by `config`; Customers, Leads, and Companies all render this
 * same component with a different field set / endpoint.
 */
export function ImportDialog({
  open,
  onClose,
  config,
}: {
  open: boolean;
  onClose: () => void;
  config: ImportConfig;
}) {
  const queryClient = useQueryClient();
  const { t, lang } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>("upload");
  const [parsing, setParsing] = useState(false);
  const [parsed, setParsed] = useState<ParsedData | null>(null);
  const emptyMapping = useMemo<ColumnMapping>(() => {
    const m: ColumnMapping = {};
    for (const f of config.fields) m[f.key] = null;
    return m;
  }, [config.fields]);
  const [mapping, setMapping] = useState<ColumnMapping>(emptyMapping);
  const [duplicateMode, setDuplicateMode] = useState<"skip" | "update">("skip");
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const displayField = useMemo(
    () => config.fields.find((f) => f.required)?.key ?? config.fields[0].key,
    [config.fields]
  );
  // English: used for the failed-rows CSV header.
  const displayLabel = useMemo(
    () => config.fields.find((f) => f.key === displayField)?.label ?? "Name",
    [config.fields, displayField]
  );
  const fieldLabel = useCallback(
    (f: ImportField) => (FIELD_LABEL_KEYS[f.key] ? t(FIELD_LABEL_KEYS[f.key]) : f.label),
    [t]
  );
  const entityNoun = t(`import.noun.${config.entity}` as TKey);
  const entityNounPlural = t(`import.nounPlural.${config.entity}` as TKey);
  const dedupeLabel =
    config.dedupeField === "email" || config.dedupeField === "name"
      ? t(`import.dedupe.${config.dedupeField}` as TKey)
      : config.dedupeLabel;
  // Row-validation messages come from validateMappedRow in English; localize them for display.
  const localizeRowError = useCallback(
    (e: RowError) => {
      const field = config.fields.find((f) => f.key === e.field);
      const label = field ? fieldLabel(field) : e.field;
      if (e.message.endsWith(" is required")) return t("import.err.required", { field: label });
      const tooLong = e.message.match(/exceeds (\d+) characters$/);
      if (tooLong) return t("import.err.tooLong", { field: label, max: tooLong[1] });
      const badEmail = e.message.match(/^Invalid email: "(.*)"$/);
      if (badEmail) return t("import.err.invalidEmail", { value: badEmail[1] });
      return e.message;
    },
    [config.fields, fieldLabel, t]
  );
  const listSep = lang === "ar" ? "، " : ", ";
  // "Full name is required — map it to continue." for Customers/Leads,
  // "Company name is required — …" for Companies. Wording is unchanged from
  // the original Customers dialog.
  const requiredLabels = useMemo(
    () => config.fields.filter((f) => f.required).map(fieldLabel),
    [config.fields, fieldLabel]
  );

  const reset = useCallback(() => {
    setStep("upload");
    setParsing(false);
    setParsed(null);
    setMapping(emptyMapping);
    setDuplicateMode("skip");
    setProgress({ done: 0, total: 0 });
    setSummary(null);
    setDragOver(false);
  }, [emptyMapping]);

  const handleClose = useCallback(() => {
    if (step === "importing") return; // don't allow closing mid-import
    reset();
    onClose();
  }, [step, reset, onClose]);

  // --- Upload + parse -------------------------------------------------------
  const handleFile = useCallback(
    async (file: File) => {
      const name = file.name.toLowerCase();
      if (!name.endsWith(".xlsx") && !name.endsWith(".csv") && !name.endsWith(".xlsm") && !name.endsWith(".tsv")) {
        toast.error(t("import.wrongType"));
        return;
      }
      setParsing(true);
      try {
        const form = new FormData();
        form.append("file", file);
        const res = await fetch(`${config.endpoint}/parse`, { method: "POST", body: form });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || t("import.readFailed"));
        const data = json as ParsedData;
        if (data.rows.length === 0) {
          toast.error(t("import.noRows"));
          setParsing(false);
          return;
        }
        setParsed(data);
        setMapping({ ...emptyMapping, ...data.suggestedMapping });
        setStep("map");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : t("import.readFailed"));
      } finally {
        setParsing(false);
      }
    },
    [config.endpoint, emptyMapping, t]
  );

  const downloadTemplate = useCallback(async () => {
    try {
      const res = await fetch(`${config.endpoint}/template`);
      if (!res.ok) throw new Error(t("import.templateFailed"));
      const blob = await res.blob();
      triggerDownload(blob, config.templateFileName);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("import.downloadFailed"));
    }
  }, [config.endpoint, config.templateFileName, t]);

  // --- Preview (client-side validation) ------------------------------------
  const previewRows = useMemo<PreviewRow[]>(() => {
    if (!parsed) return [];
    const seenKeys = new Set<string>();
    return parsed.rows.map((row, i) => {
      const mapped = applyMapping(row, mapping, config.fields);
      const v = validateMappedRow(mapped, config.fields);
      const normKey = normalizeDedupeKey(v.data[config.dedupeField]);
      const duplicateInFile = normKey ? seenKeys.has(normKey) : false;
      if (normKey) seenKeys.add(normKey);
      return {
        rowNumber: i + 1,
        values: v.data,
        valid: v.valid,
        errors: v.errors.map((e) => e.message),
        rowErrors: v.errors,
        duplicateInFile,
      };
    });
  }, [parsed, mapping, config.fields, config.dedupeField]);

  const stats = useMemo(() => {
    const valid = previewRows.filter((r) => r.valid);
    const invalid = previewRows.filter((r) => !r.valid);
    const dupInFile = previewRows.filter((r) => r.valid && r.duplicateInFile);
    return { valid: valid.length, invalid: invalid.length, dupInFile: dupInFile.length, total: previewRows.length };
  }, [previewRows]);

  const requiredMapped = config.fields.every((f) => !f.required || mapping[f.key] !== null);

  // --- Import ---------------------------------------------------------------
  const runImport = useCallback(async () => {
    if (!parsed) return;
    const validPreview = previewRows.filter((r) => r.valid);
    const invalidPreview = previewRows.filter((r) => !r.valid);

    setStep("importing");
    setProgress({ done: 0, total: validPreview.length });

    const agg: ImportSummary = {
      imported: 0,
      updated: 0,
      skipped: 0,
      failed: invalidPreview.length,
      errors: invalidPreview.map((r) => ({
        index: r.rowNumber,
        name: r.values[displayField] ?? "",
        key: r.values[config.dedupeField] ?? "",
        message: r.errors.join("; "),
        display: r.rowErrors.map(localizeRowError).join("; "),
      })),
    };

    try {
      for (let i = 0; i < validPreview.length; i += BATCH_SIZE) {
        const slice = validPreview.slice(i, i + BATCH_SIZE);
        const res = await fetch(config.endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            duplicateMode,
            rows: slice.map((r) => {
              const obj: Record<string, string> = {};
              for (const f of config.fields) obj[f.key] = r.values[f.key] ?? "";
              return obj;
            }),
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || t("import.failed"));
        agg.imported += json.imported ?? 0;
        agg.updated += json.updated ?? 0;
        agg.skipped += json.skipped ?? 0;
        agg.failed += json.failed ?? 0;
        for (const err of json.errors ?? []) {
          const local = slice[err.index];
          agg.errors.push({
            index: local ? local.rowNumber : err.index,
            // Tolerant of both the shared runner shape {name,key} and the
            // Customers route shape {full_name,email}.
            name: err.name ?? err.full_name ?? "",
            key: err.key ?? err.email ?? "",
            message: err.message,
            display: err.message,
          });
        }
        setProgress({ done: Math.min(i + slice.length, validPreview.length), total: validPreview.length });
      }
      queryClient.invalidateQueries({ queryKey: [config.queryKey] });
      queryClient.invalidateQueries({ queryKey: ["companies"] });
      setSummary(agg);
      setStep("summary");
      toast.success(t("import.completeToast", { imported: agg.imported, updated: agg.updated }));
    } catch (e) {
      setSummary(agg);
      setStep("summary");
      toast.error(e instanceof Error ? e.message : t("import.failed"));
    }
  }, [parsed, previewRows, duplicateMode, queryClient, config, displayField, localizeRowError, t]);

  const downloadFailedRows = useCallback(() => {
    if (!summary || summary.errors.length === 0) return;
    const header = ["Row", displayLabel, capitalize(config.dedupeLabel), "Error"];
    const lines = [header, ...summary.errors.map((e) => [String(e.index), e.name, e.key, e.message])];
    const csv = lines.map((cols) => cols.map(csvCell).join(",")).join("\r\n");
    triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8" }), `failed-${config.entityNounPlural}-rows.csv`);
  }, [summary, config.dedupeLabel, config.entityNounPlural, displayLabel]);

  // --- Render ---------------------------------------------------------------
  return (
    <Modal open={open} onClose={handleClose} title={t(`import.title.${config.entity}` as TKey)} size="lg">
      <StepIndicator step={step} />

      {step === "upload" && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleFile(f);
            }}
            className={`flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
              dragOver ? "border-primary bg-primary/5" : "border-border"
            }`}
          >
            {parsing ? (
              <>
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">{t("import.reading")}</p>
              </>
            ) : (
              <>
                <UploadCloud className="h-8 w-8 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">{t("import.dropHere")}</p>
                  <p className="text-xs text-muted-foreground">{t("import.fileTypes")}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                  <FileSpreadsheet className="h-4 w-4" /> {t("import.chooseFile")}
                </Button>
              </>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xlsm,.csv,.tsv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = "";
              }}
            />
          </div>
          <div className="flex items-center justify-between rounded-lg bg-surface-muted px-4 py-3">
            <div>
              <p className="text-sm font-medium">{t("import.needFormat")}</p>
              <p className="text-xs text-muted-foreground">{t("import.templateHint")}</p>
            </div>
            <Button variant="outline" size="sm" onClick={downloadTemplate}>
              <Download className="h-4 w-4" /> {t("import.template")}
            </Button>
          </div>
        </div>
      )}

      {step === "map" && parsed && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t("import.detected", {
              columns: parsed.headers.length,
              rows: parsed.totalRows,
              file: parsed.fileName,
            })}
          </p>
          {parsed.truncated && (
            <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-400">
              {t("import.truncated", { count: parsed.rows.length })}
            </p>
          )}
          <div className="space-y-3">
            {config.fields.map((field) => (
              <div key={field.key} className="grid grid-cols-2 items-center gap-3">
                <div>
                  <span className="text-sm font-medium">{fieldLabel(field)}</span>
                  {field.required && <span className="ms-1 text-red-500">*</span>}
                  <p className="text-xs text-muted-foreground">{t("import.example", { example: field.example })}</p>
                </div>
                <Select
                  value={mapping[field.key] ?? ""}
                  onChange={(e) =>
                    setMapping((m) => ({
                      ...m,
                      [field.key]: e.target.value === "" ? null : Number(e.target.value),
                    }))
                  }
                >
                  <option value="">{t("import.notMapped")}</option>
                  {parsed.headers.map((h, idx) => (
                    <option key={idx} value={idx}>
                      {h || t("import.column", { n: idx + 1 })}
                    </option>
                  ))}
                </Select>
              </div>
            ))}
          </div>
          {!requiredMapped && (
            <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-500">
              {t(requiredLabels.length === 1 ? "import.requiredOne" : "import.requiredMany", {
                fields: requiredLabels.join(listSep),
              })}
            </p>
          )}
          <div className="flex justify-between pt-2">
            <Button variant="outline" onClick={() => setStep("upload")}>
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> {t("common.back")}
            </Button>
            <Button onClick={() => setStep("preview")} disabled={!requiredMapped}>
              {t("import.previewButton")} <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </Button>
          </div>
        </div>
      )}

      {step === "preview" && parsed && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <StatBox label={t("import.validRows")} value={stats.valid} tone="good" />
            <StatBox label={t("import.invalidRows")} value={stats.invalid} tone={stats.invalid ? "bad" : "neutral"} />
            <StatBox label={t("import.dupesInFile")} value={stats.dupInFile} tone={stats.dupInFile ? "warn" : "neutral"} />
          </div>

          <div className="rounded-lg border border-border">
            <div className="max-h-64 overflow-auto">
              <table className="w-full text-start text-xs">
                <thead className="sticky top-0 bg-surface-muted">
                  <tr>
                    <th className="px-2 py-2 font-medium">#</th>
                    {config.fields.map((f) => (
                      <th key={f.key} className="px-2 py-2 font-medium">
                        {fieldLabel(f)}
                      </th>
                    ))}
                    <th className="px-2 py-2 font-medium">{t("field.status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRows.slice(0, 100).map((r) => (
                    <tr key={r.rowNumber} className="border-t border-border">
                      <td className="px-2 py-1.5 text-muted-foreground">{r.rowNumber}</td>
                      {config.fields.map((f) => (
                        <td key={f.key} className="px-2 py-1.5">
                          {r.values[f.key] ||
                            (f.key === displayField ? <em className="text-muted-foreground">—</em> : "—")}
                        </td>
                      ))}
                      <td className="px-2 py-1.5">
                        {!r.valid ? (
                          <span className="text-red-500" title={r.rowErrors.map(localizeRowError).join("; ")}>
                            {r.rowErrors.map(localizeRowError).join("; ")}
                          </span>
                        ) : r.duplicateInFile ? (
                          <span className="text-amber-600 dark:text-amber-400">{t("import.duplicateInFile")}</span>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-400">{t("import.ok")}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {previewRows.length > 100 && (
              <p className="border-t border-border px-2 py-1.5 text-xs text-muted-foreground">
                {t("import.showingFirst", { total: previewRows.length })}
              </p>
            )}
          </div>

          <div className="rounded-lg bg-surface-muted p-3">
            <p className="mb-2 text-sm font-medium">
              {t("import.whenExists", { noun: entityNoun, key: dedupeLabel })}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="dupmode"
                  checked={duplicateMode === "skip"}
                  onChange={() => setDuplicateMode("skip")}
                />
                {t("import.skipIt")} <span className="text-xs text-muted-foreground">{t("import.recommended")}</span>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="dupmode"
                  checked={duplicateMode === "update"}
                  onChange={() => setDuplicateMode("update")}
                />
                {t("import.updateExisting", { noun: entityNoun })}
              </label>
            </div>
          </div>

          <div className="flex justify-between pt-1">
            <Button variant="outline" onClick={() => setStep("map")}>
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> {t("common.back")}
            </Button>
            <Button onClick={runImport} disabled={stats.valid === 0}>
              {t("import.importButton", {
                count: stats.valid,
                noun: stats.valid === 1 ? entityNoun : entityNounPlural,
              })}{" "}
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </Button>
          </div>
        </div>
      )}

      {step === "importing" && (
        <div className="space-y-4 py-6 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
          <p className="text-sm font-medium">
            {t("import.importing", { done: progress.done, total: progress.total })}
          </p>
          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">{t("import.keepOpen")}</p>
        </div>
      )}

      {step === "summary" && summary && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {summary.failed === 0 ? (
              <CheckCircle2 className="h-6 w-6 text-emerald-500" />
            ) : (
              <AlertTriangle className="h-6 w-6 text-amber-500" />
            )}
            <p className="text-sm font-medium">{t("import.finished")}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatBox label={t("import.imported")} value={summary.imported} tone="good" />
            <StatBox label={t("import.updated")} value={summary.updated} tone={summary.updated ? "good" : "neutral"} />
            <StatBox label={t("import.skipped")} value={summary.skipped} tone={summary.skipped ? "warn" : "neutral"} />
            <StatBox label={t("import.failedLabel")} value={summary.failed} tone={summary.failed ? "bad" : "neutral"} />
          </div>
          {summary.skipped > 0 && (
            <p className="text-xs text-muted-foreground">
              {t("import.skippedNote", { nounPlural: entityNounPlural, key: dedupeLabel })}
            </p>
          )}
          {summary.errors.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">{t("import.couldNotImport", { count: summary.errors.length })}</p>
                <Button variant="outline" size="sm" onClick={downloadFailedRows}>
                  <Download className="h-4 w-4" /> {t("import.downloadFailedRows")}
                </Button>
              </div>
              <div className="max-h-40 overflow-auto rounded-lg border border-border">
                <table className="w-full text-start text-xs">
                  <thead className="sticky top-0 bg-surface-muted">
                    <tr>
                      <th className="px-2 py-1.5 font-medium">{t("import.row")}</th>
                      <th className="px-2 py-1.5 font-medium">{t("field.name")}</th>
                      <th className="px-2 py-1.5 font-medium">{t("import.reason")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.errors.slice(0, 200).map((e, i) => (
                      <tr key={i} className="border-t border-border">
                        <td className="px-2 py-1 text-muted-foreground">{e.index}</td>
                        <td className="px-2 py-1">{e.name || "—"}</td>
                        <td className="px-2 py-1 text-red-500">{e.display}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={reset}>
              {t("import.another")}
            </Button>
            <Button onClick={handleClose}>{t("import.done")}</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

// --- Small presentational helpers ------------------------------------------

function StepIndicator({ step }: { step: Step }) {
  const { t } = useI18n();
  const steps: { key: Step; label: string }[] = [
    { key: "upload", label: t("import.step.upload") },
    { key: "map", label: t("import.step.map") },
    { key: "preview", label: t("import.step.preview") },
    { key: "summary", label: t("import.step.done") },
  ];
  const order: Step[] = ["upload", "map", "preview", "importing", "summary"];
  const currentIdx = order.indexOf(step);
  return (
    <div className="mb-5 flex items-center gap-2 text-xs">
      {steps.map((s, i) => {
        const idx = order.indexOf(s.key);
        const active = step === s.key || (s.key === "summary" && step === "importing");
        const done = currentIdx > idx && !active;
        return (
          <div key={s.key} className="flex items-center gap-2">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold ${
                active
                  ? "bg-primary text-primary-foreground"
                  : done
                    ? "bg-emerald-500 text-white"
                    : "bg-surface-muted text-muted-foreground"
              }`}
            >
              {i + 1}
            </span>
            <span className={active ? "font-medium text-foreground" : "text-muted-foreground"}>{s.label}</span>
            {i < steps.length - 1 && <span className="mx-1 inline-block text-muted-foreground rtl:rotate-180">›</span>}
          </div>
        );
      })}
    </div>
  );
}

function StatBox({ label, value, tone }: { label: string; value: number; tone: "good" | "bad" | "warn" | "neutral" }) {
  const toneClasses = {
    good: "text-emerald-600 dark:text-emerald-400",
    bad: "text-red-500",
    warn: "text-amber-600 dark:text-amber-400",
    neutral: "text-foreground",
  };
  return (
    <div className="rounded-lg border border-border p-3 text-center">
      <div className={`text-2xl font-semibold ${toneClasses[tone]}`}>{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function csvCell(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
