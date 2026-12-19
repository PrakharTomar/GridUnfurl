"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Columns3, Download, Filter, LoaderCircle, LockKeyhole, Pencil, Plus, RotateCcw, Sparkles, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChartView } from "./charts";
import { datasetTypes, detectDatasetType, getDatasetType } from "./datasets";
import {
  AGGREGATE_LABELS,
  CHART_KIND_LABELS,
  COLUMN_KIND_LABELS,
  NO_FILTERS,
  chartData,
  chartTitle,
  chooseGrain,
  compactNumber,
  defaultAggregate,
  filterRows,
  fullNumber,
  profileDataset,
  recommendCharts,
  recommendKpis,
  type Aggregate,
  type ChartKind,
  type ChartSpec,
  type ColumnKind,
  type ColumnProfile,
  type Dataset,
  type Filters,
  type Grain,
} from "./logic";
import { sampleCsv } from "./sample-data";

type WorkerMessage =
  | { type: "progress"; progress: number; message: string }
  | { type: "loaded"; fileName: string; dataset: Dataset }
  | { type: "report"; workbook: ArrayBuffer; fileName: string }
  | { type: "error"; message: string };

const workbookMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const fieldClass = "focus-ring mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 transition-colors hover:border-slate-300";

export default function InstantDashboardTool() {
  const fileInput = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [fileName, setFileName] = useState("");
  const [data, setData] = useState<Dataset | null>(null);
  const [monthFirst, setMonthFirst] = useState(false);
  const [typeId, setTypeId] = useState("generic");
  const [confidence, setConfidence] = useState<"high" | "medium" | "low">("low");
  const [overrides, setOverrides] = useState<Record<number, ColumnKind>>({});
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [charts, setCharts] = useState<ChartSpec[]>([]);
  const [editing, setEditing] = useState("");
  const [showColumns, setShowColumns] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => () => workerRef.current?.terminate(), []);

  const profiles = useMemo(() => (data ? profileDataset(data, overrides) : []), [data, overrides]);
  const rows = useMemo(() => (data ? filterRows(data, filters) : []), [data, filters]);
  const allRows = useMemo(() => (data ? Array.from({ length: data.rowCount }, (_v, index) => index) : []), [data]);
  const kpis = useMemo(() => (data ? recommendKpis(data, profiles, typeId, rows) : []), [data, profiles, typeId, rows]);
  const dates = profiles.filter((profile) => profile.kind === "date");
  const categories = profiles.filter((profile) => profile.kind === "category");

  useEffect(() => {
    if (!data) return;
    setCharts(recommendCharts(data, profiles, typeId, allRows));
    setEditing("");
  }, [data, profiles, typeId, allRows]);

  function getWorker(): Worker {
    if (workerRef.current) return workerRef.current;
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data: message }: MessageEvent<WorkerMessage>) => {
      if (message.type === "progress") {
        setProgress(message.progress);
        setProgressMessage(message.message);
        return;
      }
      if (message.type === "error") {
        setError(message.message);
        setBusy(false);
        setDownloading(false);
        return;
      }
      if (message.type === "report") {
        const url = URL.createObjectURL(new Blob([message.workbook], { type: workbookMime }));
        const link = document.createElement("a");
        link.href = url;
        link.download = message.fileName;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setDownloading(false);
        return;
      }
      const detected = detectDatasetType(message.dataset.headers);
      setCharts([]);
      setFileName(message.fileName);
      setOverrides({});
      setFilters(NO_FILTERS);
      setTypeId(detected.type.id);
      setConfidence(detected.confidence);
      setData(message.dataset);
      setError("");
      setBusy(false);
    };
    worker.onerror = () => {
      setError("We couldn't process this file. Please try another CSV or Excel workbook.");
      setBusy(false);
      setDownloading(false);
      worker.terminate();
      workerRef.current = null;
    };
    workerRef.current = worker;
    return worker;
  }

  function start(message: string) {
    setError("");
    setBusy(true);
    setProgress(5);
    setProgressMessage(message);
  }

  async function handleFile(nextFile?: File) {
    if (!nextFile) return;
    if (!/\.(csv|xlsx)$/i.test(nextFile.name)) {
      setError("Choose a .csv or .xlsx file.");
      return;
    }
    start("Reading your file…");
    try {
      const fileBuffer = await nextFile.arrayBuffer();
      getWorker().postMessage({ type: "inspect", fileName: nextFile.name, fileBuffer, monthFirst }, [fileBuffer]);
    } catch {
      setError("We couldn't open that file. Please choose it again.");
      setBusy(false);
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function useSample() {
    start("Preparing sample data…");
    getWorker().postMessage({ type: "sample", csvText: sampleCsv, fileName: "sample-sales-orders.csv", monthFirst });
  }

  function toggleMonthFirst(value: boolean) {
    setMonthFirst(value);
    if (data) {
      start("Re-reading dates…");
      getWorker().postMessage({ type: "reparse", monthFirst: value });
    }
  }

  function downloadReport() {
    if (!data) return;
    setDownloading(true);
    getWorker().postMessage({ type: "report", typeId, overrides, filters, kpis, charts });
  }

  function updateChart(id: string, next: ChartSpec) {
    setCharts((current) => current.map((chart) => (chart.id === id ? next : chart)));
  }

  function addChart() {
    const category = categories[0] ?? profiles.find((profile) => profile.kind === "label");
    const measure = profiles.find((profile) => profile.kind === "measure");
    const base: Omit<ChartSpec, "id"> = category
      ? { kind: "bar", dimension: category.index, secondary: -1, measure: measure?.index ?? -1, aggregate: measure ? defaultAggregate(measure) : "count", why: "Your own chart. Use the pencil to change it." }
      : dates[0]
        ? { kind: "trend", dimension: dates[0].index, secondary: -1, measure: -1, aggregate: "count", why: "Your own chart. Use the pencil to change it." }
        : { kind: "histogram", dimension: measure?.index ?? 0, secondary: -1, measure: measure?.index ?? -1, aggregate: "count", why: "Your own chart. Use the pencil to change it." };
    const id = `custom-${Date.now()}`;
    setCharts((current) => [...current, { ...base, id }]);
    setEditing(id);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!busy) void handleFile(event.dataTransfer.files[0]);
  }

  const fileInputElement = (
    <input ref={fileInput} accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" aria-hidden="true" className="hidden" onChange={(event) => void handleFile(event.currentTarget.files?.[0])} tabIndex={-1} type="file" />
  );
  const type = getDatasetType(typeId);
  const filtered = rows.length !== (data?.rowCount ?? 0);

  return (
    <div className="space-y-5">
      {!data && !busy && (
        <>
          <div className="group rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center transition hover:border-blue-300 hover:bg-blue-50/30" onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-600 shadow-sm transition group-hover:-translate-y-0.5 group-hover:shadow"><Upload size={21} /></span>
            <p className="mt-4 text-sm font-bold text-slate-800">Drop any spreadsheet here</p>
            <p className="mt-1 text-xs text-slate-500">We read every column and build the charts that fit your data</p>
            <p className="mt-3 text-[11px] text-slate-400">.csv or .xlsx · up to 50,000 rows</p>
            {fileInputElement}
            <Button className="mt-4" onClick={() => fileInput.current?.click()} type="button" variant="secondary">Choose file</Button>
          </div>
          <div className="flex flex-col items-center gap-2 text-center">
            <span className="text-xs text-slate-500">Not ready with a file?</span>
            <Button onClick={useSample} variant="secondary"><Sparkles size={15} /> Try with sample sales data</Button>
          </div>
          <div>
            <p className="text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400">Works with</p>
            <div className="mt-2 flex flex-wrap justify-center gap-1.5">
              {datasetTypes.filter((item) => item.id !== "generic").map((item) => (
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600" key={item.id} title={item.example}>{item.name}</span>
              ))}
            </div>
          </div>
        </>
      )}

      {busy && (
        <div className="animate-fade-up rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <LoaderCircle className="animate-spin text-blue-600" size={17} />
            <span aria-live="polite">{progressMessage || "Working on your file…"}</span>
            <span className="ml-auto text-xs tabular-nums text-slate-500">{progress}%</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-blue-600 transition-all duration-500" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {error && <p className="animate-fade-up rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p>}

      {data && !busy && (
        <>
          <section className="animate-fade-up rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-800" title={fileName}>{fileName}</p>
                <p className="mt-0.5 text-xs text-slate-500">{data.sheetName} · header row {data.headerRow} · {data.rowCount.toLocaleString()} rows · {data.headers.length} columns</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => setShowColumns((value) => !value)} variant="secondary"><Columns3 size={15} /> Columns</Button>
                <Button onClick={() => fileInput.current?.click()} variant="secondary">Another file</Button>
                {fileInputElement}
                <Button disabled={downloading} onClick={downloadReport}>{downloading ? <LoaderCircle className="animate-spin" size={15} /> : <Download size={15} />} Excel report</Button>
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-[1.3fr_1fr_1fr]">
              <label className="text-[11px] font-semibold text-slate-600">
                This data is mostly
                <select className={fieldClass} onChange={(event) => setTypeId(event.target.value)} value={typeId}>
                  {datasetTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
                <span className="mt-1 block font-normal text-slate-500">
                  {typeId === detectDatasetType(data.headers).type.id && confidence !== "low" ? "Detected from your column names. " : ""}
                  Changes which numbers and groups come first.
                </span>
              </label>
              {dates.length > 0 ? (
                <div className="text-[11px] font-semibold text-slate-600">
                  <span className="flex items-center gap-1"><Filter size={11} /> Date range{dates.length > 1 ? " on" : ""}</span>
                  <div className="mt-1 flex gap-1.5">
                    {dates.length > 1 && (
                      <select aria-label="Date column" className={`${fieldClass} mt-0 w-auto`} onChange={(event) => setFilters({ ...filters, dateColumn: Number(event.target.value) })} value={filters.dateColumn >= 0 ? filters.dateColumn : dates[0].index}>
                        {dates.map((date) => <option key={date.index} value={date.index}>{date.name}</option>)}
                      </select>
                    )}
                    <input aria-label="From date" className={`${fieldClass} mt-0`} max={dates[0].lastDay} min={dates[0].firstDay} onChange={(event) => setFilters({ ...filters, dateColumn: filters.dateColumn >= 0 ? filters.dateColumn : dates[0].index, from: event.target.value })} type="date" value={filters.from} />
                    <input aria-label="To date" className={`${fieldClass} mt-0`} max={dates[0].lastDay} min={dates[0].firstDay} onChange={(event) => setFilters({ ...filters, dateColumn: filters.dateColumn >= 0 ? filters.dateColumn : dates[0].index, to: event.target.value })} type="date" value={filters.to} />
                  </div>
                  <label className="mt-1.5 flex items-center gap-1.5 font-normal text-slate-500">
                    <input checked={monthFirst} className="accent-blue-600" onChange={(event) => toggleMonthFirst(event.target.checked)} type="checkbox" /> Dates are month-first (01/31/2026)
                  </label>
                </div>
              ) : <div />}
              {categories.length > 0 && (
                <div className="text-[11px] font-semibold text-slate-600">
                  <span className="flex items-center gap-1"><Filter size={11} /> Show only</span>
                  <div className="mt-1 flex gap-1.5">
                    <select aria-label="Filter column" className={`${fieldClass} mt-0`} onChange={(event) => setFilters({ ...filters, column: Number(event.target.value), value: "" })} value={filters.column}>
                      <option value={-1}>Everything</option>
                      {categories.map((category) => <option key={category.index} value={category.index}>{category.name}</option>)}
                    </select>
                    {filters.column >= 0 && (
                      <select aria-label="Filter value" className={`${fieldClass} mt-0`} onChange={(event) => setFilters({ ...filters, value: event.target.value })} value={filters.value}>
                        <option value="">Any value</option>
                        {[...new Set(data.text[filters.column].filter(Boolean))].sort().slice(0, 300).map((value) => <option key={value} value={value}>{value}</option>)}
                      </select>
                    )}
                  </div>
                </div>
              )}
            </div>
            {filtered && (
              <p className="mt-3 flex items-center gap-2 text-xs text-blue-800">
                Showing {rows.length.toLocaleString()} of {data.rowCount.toLocaleString()} rows.
                <button className="focus-ring inline-flex items-center gap-1 rounded font-semibold underline-offset-2 hover:underline" onClick={() => setFilters(NO_FILTERS)} type="button"><RotateCcw size={12} /> Clear filters</button>
              </p>
            )}

            {showColumns && (
              <div className="animate-fade-up mt-4 rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-xs font-semibold text-slate-800">How we read your columns</p>
                <p className="mt-0.5 text-[11px] text-slate-500">If something looks wrong, change it: the dashboard updates straight away.</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {profiles.map((profile) => (
                    <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-2.5 py-1.5 text-xs" key={profile.index}>
                      <span className="min-w-0 truncate font-medium text-slate-700" title={`${profile.name}: ${profile.distinct} different values, e.g. ${profile.top.slice(0, 3).map((item) => item.value).join(", ")}`}>{profile.name}</span>
                      <select className="focus-ring rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[11px]" onChange={(event) => setOverrides({ ...overrides, [profile.index]: event.target.value as ColumnKind })} value={profile.kind}>
                        {(Object.keys(COLUMN_KIND_LABELS) as ColumnKind[]).filter((kind) => kind !== "empty" || profile.kind === "empty").map((kind) => <option key={kind} value={kind}>{COLUMN_KIND_LABELS[kind]}</option>)}
                      </select>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {kpis.map((kpi, index) => (
              <div className="animate-fade-up rounded-xl border border-slate-200 bg-white px-4 py-3 transition hover:-translate-y-0.5 hover:shadow-md" key={kpi.label} style={{ ["--delay" as string]: `${index * 60}ms` }} title={kpi.hint}>
                <strong className="block truncate text-xl tabular-nums text-slate-900" title={fullNumber(kpi.value, kpi.format)}><CountUp format={kpi.format} value={kpi.value} /></strong>
                <span className="mt-0.5 line-clamp-2 block text-[11px] leading-4 text-slate-500">{kpi.label}</span>
              </div>
            ))}
          </section>

          {charts.length === 0 && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              We couldn&rsquo;t find columns to chart. Open <b>Columns</b> and mark at least one column as a Number, Category or Date.
            </p>
          )}

          <section aria-label="Charts" className="grid gap-4 lg:grid-cols-2">
            {charts.map((spec, index) => (
              <ChartCard
                data={data}
                editing={editing === spec.id}
                index={index}
                key={spec.id}
                onChange={(next) => updateChart(spec.id, next)}
                onEdit={() => setEditing(editing === spec.id ? "" : spec.id)}
                onRemove={() => setCharts((current) => current.filter((chart) => chart.id !== spec.id))}
                profiles={profiles}
                records={type.records}
                rows={rows}
                spec={spec}
              />
            ))}
            <button className="focus-ring animate-fade-up flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 text-sm font-semibold text-slate-500 transition hover:border-blue-300 hover:bg-blue-50/40 hover:text-blue-700 active:scale-[0.99]" onClick={addChart} style={{ ["--delay" as string]: `${charts.length * 60}ms` }} type="button">
              <Plus size={20} /> Add a chart
            </button>
          </section>

          <p className="flex items-center gap-2 text-[11px] text-slate-500"><LockKeyhole className="text-emerald-600" size={13} /> Everything is calculated in your browser. Your file never leaves this device.</p>
        </>
      )}
    </div>
  );
}

function CountUp({ value, format }: { value: number; format?: Parameters<typeof compactNumber>[1] }) {
  const [shown, setShown] = useState(value);
  const previous = useRef(0);
  useEffect(() => {
    const from = previous.current;
    previous.current = value;
    if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    const started = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / 650);
      const eased = 1 - (1 - t) ** 3;
      setShown(from + (value - from) * eased);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  const rounded = Number.isInteger(value) ? Math.round(shown) : Math.round(shown * 100) / 100;
  return <>{compactNumber(rounded, format)}</>;
}

const KIND_ORDER: ChartKind[] = ["bar", "trend", "donut", "ranking", "histogram", "scatter", "pivot"];

function ChartCard({ spec, data, profiles, rows, records, index, editing, onEdit, onChange, onRemove }: {
  spec: ChartSpec;
  data: Dataset;
  profiles: ColumnProfile[];
  rows: number[];
  records: string;
  index: number;
  editing: boolean;
  onEdit: () => void;
  onChange: (next: ChartSpec) => void;
  onRemove: () => void;
}) {
  const result = useMemo(() => chartData(data, profiles, spec, rows), [data, profiles, spec, rows]);
  const measures = profiles.filter((profile) => profile.kind === "measure");
  const dates = profiles.filter((profile) => profile.kind === "date");
  const groups = profiles.filter((profile) => profile.kind === "category" || profile.kind === "label");
  const valueFormat = spec.measure >= 0 && !["count", "distinct"].includes(spec.aggregate) ? profiles[spec.measure]?.format : undefined;
  const valueLabel = spec.kind === "histogram" ? records[0].toUpperCase() + records.slice(1) : spec.measure >= 0 && spec.aggregate !== "count" ? `${AGGREGATE_LABELS[spec.aggregate]} ${data.headers[spec.measure]}` : records[0].toUpperCase() + records.slice(1);

  const available: Record<ChartKind, boolean> = {
    bar: groups.length > 0,
    trend: dates.length > 0,
    donut: groups.length > 0,
    ranking: groups.length > 0,
    histogram: measures.length > 0,
    scatter: measures.length > 1,
    pivot: groups.length > 1,
  };

  function changeKind(kind: ChartKind) {
    const measure = (spec.measure >= 0 && profiles[spec.measure]?.kind === "measure" ? profiles[spec.measure] : undefined) ?? [...measures].sort((a, b) => (b.format.currency ? 1 : 0) - (a.format.currency ? 1 : 0))[0];
    const value = { measure: measure?.index ?? -1, aggregate: (measure ? (spec.measure === measure.index && spec.aggregate !== "count" ? spec.aggregate : defaultAggregate(measure)) : "count") as Aggregate };
    const currentGroup = groups.find((group) => group.index === spec.dimension);
    const fit = (profile: ColumnProfile) => (profile.kind === "label" ? 10 : Math.abs(Math.log(Math.max(profile.distinct, 1) / 6)));
    const bestGroups = currentGroup ? [currentGroup, ...groups.filter((group) => group !== currentGroup).sort((a, b) => fit(a) - fit(b))] : [...groups].sort((a, b) => fit(a) - fit(b));
    const next: Record<ChartKind, Omit<ChartSpec, "id" | "why">> = {
      bar: { kind, dimension: bestGroups[0]?.index ?? 0, secondary: -1, ...value },
      donut: { kind, dimension: (bestGroups.find((group) => group.distinct <= 8) ?? bestGroups[0])?.index ?? 0, secondary: -1, measure: -1, aggregate: "count" },
      ranking: { kind, dimension: (profiles.find((profile) => profile.kind === "label") ?? bestGroups[0])?.index ?? 0, secondary: -1, ...value },
      trend: { kind, dimension: dates[0]?.index ?? 0, secondary: -1, ...value, grain: dates[0]?.firstDay ? chooseGrain(dates[0].firstDay, dates[0].lastDay!) : "month" },
      histogram: { kind, dimension: measure?.index ?? 0, secondary: -1, measure: measure?.index ?? -1, aggregate: "count" },
      scatter: { kind, dimension: measures[0]?.index ?? 0, secondary: measures[1]?.index ?? 0, measure: -1, aggregate: "count" },
      pivot: { kind, dimension: bestGroups[0]?.index ?? 0, secondary: bestGroups[1]?.index ?? 0, ...value },
    };
    onChange({ ...spec, ...next[kind], why: "Your own chart." });
  }

  const showValue = ["bar", "trend", "donut", "ranking", "pivot"].includes(spec.kind);
  const wide = spec.kind === "pivot";

  return (
    <article className={`animate-fade-up group rounded-2xl border border-slate-200 bg-white p-4 transition hover:shadow-md ${wide ? "lg:col-span-2" : ""}`} style={{ ["--delay" as string]: `${index * 60}ms` }}>
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold text-slate-900" title={chartTitle(spec, data.headers)}>{chartTitle(spec, data.headers)}</h3>
          <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-slate-500">{spec.why}</p>
        </div>
        <div className="flex shrink-0 gap-1 opacity-70 transition group-hover:opacity-100">
          <button aria-expanded={editing} aria-label="Edit chart" className={`focus-ring rounded-lg p-1.5 transition hover:bg-slate-100 active:scale-95 ${editing ? "bg-blue-50 text-blue-700" : "text-slate-500"}`} onClick={onEdit} type="button"><Pencil size={14} /></button>
          <button aria-label="Remove chart" className="focus-ring rounded-lg p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600 active:scale-95" onClick={onRemove} type="button"><X size={14} /></button>
        </div>
      </header>

      {editing && (
        <div className="animate-fade-up mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-4">
          <label className="text-[11px] font-semibold text-slate-600">
            Chart
            <select className={fieldClass} onChange={(event) => changeKind(event.target.value as ChartKind)} value={spec.kind}>
              {KIND_ORDER.map((kind) => <option disabled={!available[kind]} key={kind} value={kind}>{CHART_KIND_LABELS[kind]}</option>)}
            </select>
          </label>
          {spec.kind === "trend" && (
            <>
              <Select label="Date" onChange={(dimension) => onChange({ ...spec, dimension })} options={dates} value={spec.dimension} />
              <label className="text-[11px] font-semibold text-slate-600">
                Per
                <select className={fieldClass} onChange={(event) => onChange({ ...spec, grain: event.target.value as Grain })} value={spec.grain ?? "month"}>
                  {(["day", "week", "month", "quarter", "year"] as Grain[]).map((grain) => <option key={grain} value={grain}>{grain[0].toUpperCase() + grain.slice(1)}</option>)}
                </select>
              </label>
            </>
          )}
          {["bar", "donut", "ranking", "pivot"].includes(spec.kind) && <Select label={spec.kind === "pivot" ? "Rows" : "Group by"} onChange={(dimension) => onChange({ ...spec, dimension })} options={groups} value={spec.dimension} />}
          {spec.kind === "pivot" && <Select label="Columns" onChange={(secondary) => onChange({ ...spec, secondary })} options={groups.filter((group) => group.index !== spec.dimension)} value={spec.secondary} />}
          {spec.kind === "histogram" && <Select label="Number" onChange={(dimension) => onChange({ ...spec, dimension, measure: dimension })} options={measures} value={spec.dimension} />}
          {spec.kind === "scatter" && (
            <>
              <Select label="Across" onChange={(dimension) => onChange({ ...spec, dimension })} options={measures} value={spec.dimension} />
              <Select label="Up" onChange={(secondary) => onChange({ ...spec, secondary })} options={measures.filter((measure) => measure.index !== spec.dimension)} value={spec.secondary} />
            </>
          )}
          {showValue && (
            <>
              <label className="text-[11px] font-semibold text-slate-600">
                Value
                <select
                  className={fieldClass}
                  onChange={(event) => {
                    const measure = Number(event.target.value);
                    onChange({ ...spec, measure, aggregate: measure < 0 ? "count" : defaultAggregate(profiles[measure]) });
                  }}
                  value={spec.measure}
                >
                  <option value={-1}>Number of {records}</option>
                  {measures.map((measure) => <option key={measure.index} value={measure.index}>{measure.name}</option>)}
                </select>
              </label>
              {spec.measure >= 0 && (
                <label className="text-[11px] font-semibold text-slate-600">
                  Show
                  <select className={fieldClass} onChange={(event) => onChange({ ...spec, aggregate: event.target.value as Aggregate })} value={spec.aggregate}>
                    {(["sum", "avg", "min", "max"] as Aggregate[]).map((aggregate) => <option key={aggregate} value={aggregate}>{AGGREGATE_LABELS[aggregate]}</option>)}
                  </select>
                </label>
              )}
            </>
          )}
        </div>
      )}

      <div className="mt-3">
        <ChartView
          data={result}
          format={valueFormat}
          valueLabel={valueLabel}
          xFormat={profiles[spec.dimension]?.format}
          xLabel={data.headers[spec.dimension]}
          yFormat={spec.secondary >= 0 ? profiles[spec.secondary]?.format : undefined}
          yLabel={spec.secondary >= 0 ? data.headers[spec.secondary] : undefined}
        />
      </div>
    </article>
  );
}

function Select({ label, options, value, onChange }: { label: string; options: ColumnProfile[]; value: number; onChange: (value: number) => void }) {
  return (
    <label className="text-[11px] font-semibold text-slate-600">
      {label}
      <select className={fieldClass} onChange={(event) => onChange(Number(event.target.value))} value={value}>
        {options.map((option) => <option key={option.index} value={option.index}>{option.name}</option>)}
      </select>
    </label>
  );
}
