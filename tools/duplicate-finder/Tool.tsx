"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  LockKeyhole,
  Sparkles,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DuplicateMode, DuplicateSummary, FuzzySensitivity } from "./logic";
import { sampleCsv } from "./sample-data";

type FileInfo = {
  fileName: string;
  sheetName: string;
  headerRow: number;
  headers: string[];
  rowCount: number;
};
type GroupPreview = {
  group: number;
  rowsInGroup: number;
  keptRowNumber: number;
  removedRowNumbers: number[];
  example: string;
};
type DuplicateResult = {
  workbook: ArrayBuffer;
  fileName: string;
  headers: string[];
  cleanedPreview: string[][];
  groupPreview: GroupPreview[];
  summary: DuplicateSummary;
};
type WorkerMessage =
  | { type: "progress"; progress: number; message: string }
  | ({ type: "inspected" } & FileInfo)
  | ({ type: "complete" } & DuplicateResult)
  | { type: "error"; message: string };
type WorkerRequest =
  | { type: "inspect"; fileName: string; fileBuffer: ArrayBuffer }
  | { type: "sample"; csvText: string; fileName: string }
  | { type: "find"; mode: DuplicateMode; sensitivity: FuzzySensitivity };

const workbookMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const selectClass =
  "focus-ring mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800";

export default function DuplicateFinderTool() {
  const fileInput = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [file, setFile] = useState<FileInfo | null>(null);
  const [mode, setMode] = useState<DuplicateMode>("exact");
  const [sensitivity, setSensitivity] = useState<FuzzySensitivity>("medium");
  const [result, setResult] = useState<DuplicateResult | null>(null);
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
        setFile({
          fileName: data.fileName,
          sheetName: data.sheetName,
          headerRow: data.headerRow,
          headers: data.headers,
          rowCount: data.rowCount,
        });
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

  async function handleFile(nextFile?: File) {
    if (!nextFile) return;
    if (!/\.(csv|xlsx)$/i.test(nextFile.name)) {
      setError("Choose a .csv or .xlsx file.");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }

    setError("");
    setFile(null);
    setResult(null);
    setBusy(true);
    setProgress(0);
    setProgressMessage("Reading your file…");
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
    setError("");
    setFile(null);
    setResult(null);
    setBusy(true);
    setProgress(0);
    setProgressMessage("Preparing sample data…");
    getWorker().postMessage({ type: "sample", csvText: sampleCsv, fileName: "sample-rows.csv" });
  }

  function checkFile() {
    if (!file) return;
    setError("");
    setResult(null);
    setBusy(true);
    setProgress(0);
    setProgressMessage("Starting duplicate check…");
    getWorker().postMessage({ type: "find", mode, sensitivity });
  }

  function downloadWorkbook() {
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

  return (
    <div className="space-y-5">
      {!file && !busy && (
        <>
          <div
            className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center transition hover:border-blue-300"
            onDragOver={(event) => event.preventDefault()}
            onDrop={onDrop}
          >
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-600 shadow-sm"><Upload size={21} /></span>
            <p className="mt-4 text-sm font-bold text-slate-800">Choose a CSV or Excel file</p>
            <p className="mt-1 text-xs text-slate-500">or drag and drop it here</p>
            <p className="mt-3 text-[11px] text-slate-400">.csv or .xlsx · up to 50,000 rows</p>
            <input
              ref={fileInput}
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              aria-hidden="true"
              className="hidden"
              onChange={(event) => void handleFile(event.currentTarget.files?.[0])}
              tabIndex={-1}
              type="file"
            />
            <Button className="mt-4" onClick={() => fileInput.current?.click()} type="button" variant="secondary">
              Choose file
            </Button>
          </div>
          <div className="flex flex-col items-center gap-2 text-center">
            <span className="text-xs text-slate-500">Not ready with a file?</span>
            <Button onClick={useSample} variant="secondary"><Sparkles size={15} /> Try with sample data</Button>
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
            <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {error && <p className="animate-fade-up rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p>}

      {file && (
        <>
          <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-800" title={file.fileName}>{file.fileName}</p>
                <p className="mt-1 text-xs text-slate-500">{file.sheetName} · header row {file.headerRow} · {file.rowCount.toLocaleString()} non-empty rows</p>
              </div>
              <Button disabled={busy} onClick={() => fileInput.current?.click()} variant="secondary">Choose another file</Button>
              <input
                ref={fileInput}
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                aria-hidden="true"
                className="hidden"
                onChange={(event) => void handleFile(event.currentTarget.files?.[0])}
                tabIndex={-1}
                type="file"
              />
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-700">
                Duplicate mode
                <select
                  className={selectClass}
                  onChange={(event) => { setMode(event.target.value as DuplicateMode); setResult(null); }}
                  value={mode}
                >
                  <option value="exact">Exact · case and extra spaces ignored</option>
                  <option value="fuzzy">Fuzzy · detect small row differences</option>
                </select>
              </label>
              {mode === "fuzzy" && (
                <label className="text-xs font-semibold text-slate-700">
                  Sensitivity
                  <select
                    className={selectClass}
                    onChange={(event) => { setSensitivity(event.target.value as FuzzySensitivity); setResult(null); }}
                    value={sensitivity}
                  >
                    <option value="strict">Strict · 90%</option>
                    <option value="medium">Medium · 82%</option>
                    <option value="loose">Loose · 72%</option>
                  </select>
                </label>
              )}
            </div>
            {mode === "fuzzy" && (
              <p className="mt-3 rounded-xl border border-amber-100 bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-900">
                Fuzzy mode supports up to 500 rows and 256 characters per normalized row. Use exact mode for larger files or long rows.
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <p className="flex items-center gap-2 text-[11px] text-slate-500">
                <LockKeyhole className="text-emerald-600" size={14} />
                Files stay on this device. The first row in each duplicate group is kept.
              </p>
              <Button disabled={busy} onClick={checkFile}><FileSpreadsheet size={16} /> Find duplicates</Button>
            </div>
          </section>
          <p className="flex items-center gap-2 text-[11px] text-slate-500">
            <LockKeyhole className="text-emerald-600" size={13} />
            Exact mode handles up to 50,000 rows. The original file is never changed.
          </p>
        </>
      )}

      {result && (
        <section aria-live="polite" className="animate-fade-up overflow-hidden rounded-2xl border border-emerald-200 bg-white">
          <div className="border-b border-emerald-100 bg-emerald-50/70 p-4 sm:px-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="shrink-0 text-emerald-600" size={20} />
                <div>
                  <p className="text-sm font-bold text-slate-900">Duplicate check complete</p>
                  <p className="mt-0.5 text-xs text-slate-600">{result.fileName}</p>
                </div>
              </div>
              <Button className="shrink-0" onClick={downloadWorkbook}><Download size={16} /> Download .xlsx</Button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <SummaryItem label="Input rows" value={result.summary.inputRows} />
              <SummaryItem label="Duplicate groups" value={result.summary.duplicateGroups} />
              <SummaryItem label="Rows removed" value={result.summary.rowsRemoved} />
              <SummaryItem label="Cleaned rows" value={result.summary.cleanedRows} />
            </div>
          </div>

          <div className="space-y-5 p-4 sm:p-5">
            <PreviewTable headers={result.headers} rows={result.cleanedPreview} title="Cleaned preview" />
            <section>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">Duplicate groups</h3>
                <span className="text-[11px] text-slate-500">Showing up to 50 groups</span>
              </div>
              {result.groupPreview.length === 0 ? (
                <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">No duplicate rows found. Your cleaned sheet keeps every non-empty row.</p>
              ) : (
                <div className="mt-3 max-h-[360px] overflow-auto rounded-xl border border-slate-200">
                  <table className="min-w-full border-collapse text-left text-xs">
                    <thead className="sticky top-0 z-[1] bg-slate-50 text-slate-600">
                      <tr>{["Group", "Rows", "Kept row", "Removed rows", "Example"].map((header) => <th className="whitespace-nowrap border-b border-slate-200 px-3 py-2.5 font-semibold" key={header}>{header}</th>)}</tr>
                    </thead>
                    <tbody>
                      {result.groupPreview.map((group) => (
                        <tr className="odd:bg-white even:bg-slate-50" key={group.group}>
                          <td className="border-t border-slate-100 px-3 py-2">{group.group}</td>
                          <td className="border-t border-slate-100 px-3 py-2">{group.rowsInGroup}</td>
                          <td className="border-t border-slate-100 px-3 py-2">{group.keptRowNumber}</td>
                          <td className="border-t border-slate-100 px-3 py-2">{group.removedRowNumbers.join(", ")}</td>
                          <td className="max-w-80 truncate border-t border-slate-100 px-3 py-2" title={group.example}>{group.example}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </section>
      )}
    </div>
  );
}

function PreviewTable({ headers, rows, title }: { headers: string[]; rows: string[][]; title: string }) {
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        <span className="text-[11px] text-slate-500">First {rows.length} of the cleaned rows</span>
      </div>
      <div className="mt-3 max-h-[360px] overflow-auto rounded-xl border border-slate-200">
        <table className="min-w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-[1] bg-blue-600 text-white">
            <tr>{headers.map((header, index) => <th className="whitespace-nowrap px-3 py-2.5 font-semibold" key={`${header}-${index}`}>{header}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr className={rowIndex % 2 ? "bg-slate-50" : "bg-white"} key={rowIndex}>
                {headers.map((_header, columnIndex) => <td className="max-w-72 whitespace-pre-wrap border-t border-slate-100 px-3 py-2 text-slate-700" key={columnIndex}>{row[columnIndex]}</td>)}
              </tr>
            ))}
            {rows.length === 0 && <tr><td className="px-4 py-7 text-center text-slate-500" colSpan={headers.length}>There are no non-empty rows to show.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function SummaryItem({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-emerald-100 bg-white px-3 py-2">
      <strong className="block text-sm tabular-nums text-slate-900">{value.toLocaleString()}</strong>
      <span className="mt-0.5 block text-[10px] text-slate-500">{label}</span>
    </div>
  );
}
