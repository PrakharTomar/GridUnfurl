"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { BarChart3, CheckCircle2, Download, LoaderCircle, LockKeyhole, Sparkles, TriangleAlert, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NONE, formatDay, guessMapping, type Dashboard, type DashboardOptions, type Grouping, type Mapping } from "./logic";
import { sampleCsv } from "./sample-data";

type FileInfo = { fileName: string; sheetName: string; headerRow: number; headers: string[]; rowCount: number };
type Summary = Omit<Dashboard, "rows">;
type Result = { dashboard: Summary; workbook: ArrayBuffer; fileName: string };
type WorkerMessage =
  | { type: "progress"; progress: number; message: string }
  | ({ type: "inspected" } & FileInfo)
  | ({ type: "complete" } & Result)
  | { type: "error"; message: string };

const workbookMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const fieldClass = "focus-ring mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800";
const mappingFields: { key: keyof Mapping; label: string; required: boolean }[] = [
  { key: "person", label: "Person", required: true },
  { key: "date", label: "Date", required: true },
  { key: "type", label: "Activity type", required: false },
  { key: "outcome", label: "Outcome", required: false },
  { key: "value", label: "Value or amount", required: false },
];

export default function TeamActivityDashboardTool() {
  const fileInput = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [file, setFile] = useState<FileInfo | null>(null);
  const [mapping, setMapping] = useState<Mapping>({ person: 0, date: NONE, type: NONE, outcome: NONE, value: NONE });
  const [grouping, setGrouping] = useState<Grouping>("week");
  const [monthFirst, setMonthFirst] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => () => workerRef.current?.terminate(), []);

  function getWorker(): Worker {
    if (workerRef.current) return workerRef.current;
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
      if (data.type === "progress") {
        setProgress(data.progress);
        setProgressMessage(data.message);
        return;
      }
      if (data.type === "error") {
        setError(data.message);
        setBusy(false);
        return;
      }
      if (data.type === "inspected") {
        setFile(data);
        setMapping(guessMapping(data.headers));
        setFrom("");
        setTo("");
        setResult(null);
        setError("");
        setBusy(false);
        return;
      }
      setResult(data);
      setBusy(false);
    };
    worker.onerror = () => {
      setError("We couldn't process this file. Please try another CSV or Excel workbook.");
      setBusy(false);
      worker.terminate();
      workerRef.current = null;
    };
    workerRef.current = worker;
    return worker;
  }

  function start(message: string) {
    setError("");
    setResult(null);
    setBusy(true);
    setProgress(0);
    setProgressMessage(message);
  }

  async function handleFile(nextFile?: File) {
    if (!nextFile) return;
    if (!/\.(csv|xlsx)$/i.test(nextFile.name)) {
      setError("Choose a .csv or .xlsx file.");
      return;
    }
    setFile(null);
    start("Reading your file…");
    try {
      const fileBuffer = await nextFile.arrayBuffer();
      getWorker().postMessage({ type: "inspect", fileName: nextFile.name, fileBuffer }, [fileBuffer]);
    } catch {
      setError("We couldn't open that file. Please choose it again.");
      setBusy(false);
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function useSample() {
    setFile(null);
    start("Preparing sample data…");
    getWorker().postMessage({ type: "sample", csvText: sampleCsv, fileName: "sample-team-activity.csv" });
  }

  const blocker = file && mapping.date === NONE ? "Choose the column that holds each activity's date." : "";

  function build() {
    if (!file || blocker) return;
    start("Starting…");
    const options: DashboardOptions = { ...mapping, grouping, monthFirst, from, to };
    getWorker().postMessage({ type: "build", options });
  }

  function download() {
    if (!result) return;
    const url = URL.createObjectURL(new Blob([result.workbook], { type: workbookMime }));
    const link = document.createElement("a");
    link.href = url;
    link.download = result.fileName;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!busy) void handleFile(event.dataTransfer.files[0]);
  }

  const fileInputElement = (
    <input
      ref={fileInput}
      accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      aria-hidden="true"
      className="hidden"
      onChange={(event) => void handleFile(event.currentTarget.files?.[0])}
      tabIndex={-1}
      type="file"
    />
  );

  return (
    <div className="space-y-5">
      {!file && !busy && (
        <>
          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center transition hover:border-blue-300" onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-600 shadow-sm"><Upload size={21} /></span>
            <p className="mt-4 text-sm font-bold text-slate-800">Choose your activity log</p>
            <p className="mt-1 text-xs text-slate-500">One row per call, email, meeting or task, with a name and a date</p>
            <p className="mt-3 text-[11px] text-slate-400">.csv or .xlsx · up to 50,000 rows</p>
            {fileInputElement}
            <Button className="mt-4" onClick={() => fileInput.current?.click()} type="button" variant="secondary">Choose file</Button>
          </div>
          <div className="flex flex-col items-center gap-2 text-center">
            <span className="text-xs text-slate-500">Not ready with a file?</span>
            <Button onClick={useSample} variant="secondary"><Sparkles size={15} /> Try with sample data</Button>
          </div>
        </>
      )}

      {busy && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <LoaderCircle className="animate-spin text-blue-600" size={17} />
            <span aria-live="polite">{progressMessage || "Working on your file…"}</span>
            <span className="ml-auto text-xs tabular-nums text-slate-500">{progress}%</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {error && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p>}

      {file && (
        <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-800" title={file.fileName}>{file.fileName}</p>
              <p className="mt-1 text-xs text-slate-500">{file.sheetName} · header row {file.headerRow} · {file.rowCount.toLocaleString()} rows</p>
            </div>
            <Button disabled={busy} onClick={() => fileInput.current?.click()} variant="secondary">Choose another file</Button>
            {fileInputElement}
          </div>

          <p className="mt-4 text-xs font-semibold text-slate-700">Which column holds…</p>
          <div className="mt-1 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {mappingFields.map((field) => (
              <label className="text-xs font-semibold text-slate-700" key={field.key}>
                {field.label}{field.required ? "" : " (optional)"}
                <select
                  className={fieldClass}
                  onChange={(event) => { setMapping({ ...mapping, [field.key]: Number(event.target.value) }); setResult(null); }}
                  value={mapping[field.key]}
                >
                  {(!field.required || field.key === "date") && <option value={NONE}>{field.required ? "Choose a column" : "None"}</option>}
                  {file.headers.map((header, index) => <option key={`${header}-${index}`} value={index}>{header}</option>)}
                </select>
              </label>
            ))}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <label className="text-xs font-semibold text-slate-700">
              Group by
              <select className={fieldClass} onChange={(event) => { setGrouping(event.target.value as Grouping); setResult(null); }} value={grouping}>
                <option value="day">Day</option>
                <option value="week">Week</option>
                <option value="month">Month</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-700">
              From (optional)
              <input className={fieldClass} onChange={(event) => { setFrom(event.target.value); setResult(null); }} type="date" value={from} />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              To (optional)
              <input className={fieldClass} onChange={(event) => { setTo(event.target.value); setResult(null); }} type="date" value={to} />
            </label>
            <label className="flex items-end gap-2 pb-2.5 text-xs font-semibold text-slate-700">
              <input checked={monthFirst} className="accent-blue-600" onChange={(event) => { setMonthFirst(event.target.checked); setResult(null); }} type="checkbox" />
              Dates are month-first (01/31/2026)
            </label>
          </div>

          {blocker && <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">{blocker}</p>}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <p className="flex items-center gap-2 text-[11px] text-slate-500"><LockKeyhole className="text-emerald-600" size={14} /> Files stay on this device. Your original is never changed.</p>
            <Button disabled={busy || Boolean(blocker)} onClick={build}><BarChart3 size={16} /> Build dashboard</Button>
          </div>
        </section>
      )}

      {result && <DashboardView onDownload={download} result={result} />}
    </div>
  );
}

function DashboardView({ result, onDownload }: { result: Result; onDownload: () => void }) {
  const dashboard = result.dashboard;
  const skipped = dashboard.skipped.noPerson + dashboard.skipped.badDate + dashboard.skipped.outsideRange;
  const topTotal = Math.max(...dashboard.people.map((person) => person.total), 1);
  const topPeriod = Math.max(...dashboard.periods.map((period) => period.total), 1);
  const typeColors = ["bg-blue-600", "bg-sky-400", "bg-indigo-400", "bg-teal-500", "bg-amber-400", "bg-slate-400"];
  const shownTypes = dashboard.types.slice(0, 6);

  return (
    <section aria-live="polite" className="overflow-hidden rounded-2xl border border-emerald-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-emerald-100 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="shrink-0 text-emerald-600" size={20} />
          <div>
            <p className="text-sm font-bold text-slate-900">Your team dashboard</p>
            <p className="mt-0.5 text-xs text-slate-600">{formatDay(dashboard.firstDate)} to {formatDay(dashboard.lastDate)}</p>
          </div>
        </div>
        <Button className="shrink-0" onClick={onDownload}><Download size={16} /> Download Excel report</Button>
      </div>

      {skipped > 0 && (
        <p className="flex gap-2 border-b border-amber-100 bg-amber-50/60 px-4 py-2.5 text-xs text-amber-900 sm:px-5">
          <TriangleAlert className="mt-0.5 shrink-0" size={13} />
          {skipped.toLocaleString()} {skipped === 1 ? "row was" : "rows were"} not counted:{" "}
          {[dashboard.skipped.noPerson && `${dashboard.skipped.noPerson} without a name`, dashboard.skipped.badDate && `${dashboard.skipped.badDate} with a date we couldn't read`, dashboard.skipped.outsideRange && `${dashboard.skipped.outsideRange} outside the date range`].filter(Boolean).join(", ")}.
        </p>
      )}

      <div className="space-y-6 p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Kpi label="Activities" value={dashboard.total.toLocaleString()} />
          <Kpi label="People" value={dashboard.people.length.toLocaleString()} />
          <Kpi label="Per person per active day" value={dashboard.averagePerPersonDay.toLocaleString()} />
          <Kpi label={dashboard.hasValue ? "Total value" : "Days with activity"} value={dashboard.hasValue ? dashboard.totalValue.toLocaleString("en-IN") : dashboard.activeDays.toLocaleString()} />
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">Leaderboard</h3>
            {dashboard.hasType && (
              <div className="flex flex-wrap gap-3 text-[11px] text-slate-600">
                {shownTypes.map((type, index) => <span className="flex items-center gap-1" key={type}><span className={`h-2.5 w-2.5 rounded-sm ${typeColors[index]}`} />{type}</span>)}
              </div>
            )}
          </div>
          <div className="mt-3 space-y-2">
            {dashboard.people.slice(0, 15).map((person) => (
              <div className="grid grid-cols-[minmax(90px,160px)_1fr_auto] items-center gap-3 text-xs" key={person.name}>
                <span className="truncate font-semibold text-slate-800" title={person.name}>{person.name}</span>
                <div className="flex h-5 overflow-hidden rounded-md bg-slate-100" style={{ width: `${Math.max((person.total / topTotal) * 100, 3)}%` }}>
                  {dashboard.hasType
                    ? shownTypes.map((type, index) => (person.byType[type] ? <span className={typeColors[index]} key={type} style={{ width: `${(person.byType[type] / person.total) * 100}%` }} title={`${type}: ${person.byType[type]}`} /> : null))
                    : <span className="w-full bg-blue-600" />}
                </div>
                <span className="tabular-nums text-slate-600">{person.total.toLocaleString()}</span>
              </div>
            ))}
            {dashboard.people.length > 15 && <p className="text-[11px] text-slate-500">Showing the top 15 of {dashboard.people.length}. Everyone is in the Excel report.</p>}
          </div>
        </div>

        <div>
          <h3 className="text-sm font-bold text-slate-900">Activity over time</h3>
          <div className="mt-3 flex h-36 items-end gap-1 overflow-x-auto rounded-xl border border-slate-200 p-3">
            {dashboard.periods.map((period) => (
              <div className="flex min-w-[22px] flex-1 flex-col items-center justify-end gap-1" key={period.key} title={`${period.label}: ${period.total}`}>
                <span className="text-[9px] tabular-nums text-slate-500">{period.total}</span>
                <span className="w-full rounded-t bg-blue-600" style={{ height: `${Math.max((period.total / topPeriod) * 88, 2)}px` }} />
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-slate-500">
            <span>{dashboard.periods[0]?.label}</span>
            <span>{dashboard.periods[dashboard.periods.length - 1]?.label}</span>
          </div>
        </div>

        {dashboard.hasOutcome && (
          <div>
            <h3 className="text-sm font-bold text-slate-900">Outcomes</h3>
            <div className="mt-3 space-y-1.5">
              {dashboard.outcomes.slice(0, 8).map((outcome) => (
                <div className="grid grid-cols-[minmax(90px,160px)_1fr_auto] items-center gap-3 text-xs" key={outcome.name}>
                  <span className="truncate text-slate-700">{outcome.name}</span>
                  <div className="h-3 overflow-hidden rounded bg-slate-100"><span className="block h-full rounded bg-emerald-500" style={{ width: `${(outcome.count / dashboard.total) * 100}%` }} /></div>
                  <span className="tabular-nums text-slate-600">{outcome.count} · {Math.round((outcome.count / dashboard.total) * 100)}%</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
      <strong className="block text-lg tabular-nums text-slate-900">{value}</strong>
      <span className="mt-0.5 block text-[11px] text-slate-500">{label}</span>
    </div>
  );
}
