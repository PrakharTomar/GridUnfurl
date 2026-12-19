"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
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
import { guessKeyColumn, type FuzzySensitivity, type JoinType, type MergeSummary } from "./logic";
import { sampleCsvA, sampleCsvB } from "./sample-data";

type Side = "A" | "B";
type FileInfo = {
  fileName: string;
  sheetName: string;
  headers: string[];
  rowCount: number;
};
type MergeResult = {
  workbook: ArrayBuffer;
  fileName: string;
  headers: string[];
  previewRows: string[][];
  summary: MergeSummary;
};
type WorkerMessage =
  | { type: "progress"; progress: number; message: string }
  | ({ type: "inspected"; side: Side } & FileInfo)
  | ({ type: "result" } & MergeResult)
  | { type: "error"; side?: Side; message: string };
type WorkerRequest =
  | { type: "inspect"; side: Side; fileName: string; fileBuffer: ArrayBuffer }
  | { type: "sample"; csvA: string; csvB: string }
  | {
      type: "merge";
      keyA: number;
      keyB: number;
      joinType: JoinType;
      fuzzy: boolean;
      sensitivity: FuzzySensitivity;
    };

const workbookMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const selectClass =
  "focus-ring mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800";

export default function SheetMergerTool() {
  const fileAInput = useRef<HTMLInputElement>(null);
  const fileBInput = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [fileA, setFileA] = useState<FileInfo | null>(null);
  const [fileB, setFileB] = useState<FileInfo | null>(null);
  const [keyA, setKeyA] = useState(0);
  const [keyB, setKeyB] = useState(0);
  const [joinType, setJoinType] = useState<JoinType>("inner");
  const [fuzzy, setFuzzy] = useState(false);
  const [sensitivity, setSensitivity] = useState<FuzzySensitivity>("medium");
  const [result, setResult] = useState<MergeResult | null>(null);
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
        const info = {
          fileName: data.fileName,
          sheetName: data.sheetName,
          headers: data.headers,
          rowCount: data.rowCount,
        };
        if (data.side === "A") {
          setFileA(info);
          setKeyA(guessKeyColumn(data.headers));
        } else {
          setFileB(info);
          setKeyB(guessKeyColumn(data.headers));
        }
        setBusy(false);
        setResult(null);
        setError("");
        return;
      }
      setResult(data);
      setBusy(false);
    };
    worker.onerror = () => {
      setError("We couldn't process these files. Please try another CSV or Excel workbook.");
      setBusy(false);
      worker.terminate();
      workerRef.current = null;
    };
    workerRef.current = worker;
    return worker;
  }

  async function handleFile(side: Side, file?: File) {
    if (!file) return;
    const fileInput = side === "A" ? fileAInput.current : fileBInput.current;
    if (!/\.(csv|xlsx)$/i.test(file.name)) {
      setError("Choose a .csv or .xlsx file.");
      if (fileInput) fileInput.value = "";
      return;
    }

    setError("");
    setResult(null);
    if (side === "A") setFileA(null);
    else setFileB(null);
    setBusy(true);
    setProgress(0);
    setProgressMessage(`Reading file ${side}…`);
    try {
      const fileBuffer = await file.arrayBuffer();
      getWorker().postMessage({ type: "inspect", side, fileName: file.name, fileBuffer }, [fileBuffer]);
    } catch {
      setError("We couldn't open that file. Please choose it again.");
      setBusy(false);
    } finally {
      if (fileInput) fileInput.value = "";
    }
  }

  function useSample() {
    setError("");
    setResult(null);
    setFileA(null);
    setFileB(null);
    setBusy(true);
    setProgress(0);
    setProgressMessage("Preparing sample files…");
    getWorker().postMessage({ type: "sample", csvA: sampleCsvA, csvB: sampleCsvB });
  }

  function mergeFiles() {
    if (!fileA || !fileB) return;
    setError("");
    setResult(null);
    setBusy(true);
    setProgress(0);
    setProgressMessage("Starting the merge…");
    const request: WorkerRequest = {
      type: "merge",
      keyA,
      keyB,
      joinType,
      fuzzy,
      sensitivity,
    };
    getWorker().postMessage(request);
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

  function updateJoinType(value: JoinType) {
    setJoinType(value);
    setResult(null);
  }

  function updateFuzzy(value: boolean) {
    setFuzzy(value);
    setResult(null);
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <FilePicker
          file={fileA}
          inputRef={fileAInput}
          onFile={(file) => void handleFile("A", file)}
          side="A"
          title="Main spreadsheet"
          disabled={busy}
        />
        <FilePicker
          file={fileB}
          inputRef={fileBInput}
          onFile={(file) => void handleFile("B", file)}
          side="B"
          title="Spreadsheet to join"
          disabled={busy}
        />
      </div>

      <div className="flex flex-col items-center gap-2 text-center">
        <span className="text-xs text-slate-500">Not ready with files?</span>
        <Button onClick={useSample} variant="secondary" disabled={busy}><Sparkles size={15} /> Try with sample data</Button>
      </div>

      {busy && (
        <div className="animate-fade-up rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <LoaderCircle className="animate-spin text-blue-600" size={17} />
            <span aria-live="polite">{progressMessage || "Working on your files…"}</span>
            <span className="ml-auto text-xs tabular-nums text-slate-500">{progress}%</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {error && <p className="animate-fade-up rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p>}

      {fileA && fileB && (
        <>
          <section className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
            <ColumnSelect
              file={fileA}
              label="Key column in file A"
              onChange={(value) => { setKeyA(value); setResult(null); }}
              value={keyA}
            />
            <ColumnSelect
              file={fileB}
              label="Key column in file B"
              onChange={(value) => { setKeyB(value); setResult(null); }}
              value={keyB}
            />
            <label className="text-xs font-semibold text-slate-700">
              Join type
              <select className={selectClass} onChange={(event) => updateJoinType(event.target.value as JoinType)} value={joinType}>
                <option value="inner">Inner · matching rows only</option>
                <option value="left">Left · keep every row from A</option>
                <option value="right">Right · keep every row from B</option>
                <option value="outer">Full outer · keep unmatched rows from both</option>
              </select>
            </label>
            <div className="space-y-3 self-end">
              <label className="flex min-h-10 items-center gap-2 text-xs font-medium text-slate-700">
                <input checked={fuzzy} className="h-4 w-4 accent-blue-600" onChange={(event) => updateFuzzy(event.target.checked)} type="checkbox" />
                Match small key typos
              </label>
              {fuzzy && (
                <label className="block text-xs font-semibold text-slate-700">
                  Fuzzy sensitivity
                  <select className={selectClass} onChange={(event) => { setSensitivity(event.target.value as FuzzySensitivity); setResult(null); }} value={sensitivity}>
                    <option value="strict">Strict · 90%</option>
                    <option value="medium">Medium · 82%</option>
                    <option value="loose">Loose · 72%</option>
                  </select>
                </label>
              )}
            </div>
            <p className="flex items-center gap-2 text-[11px] leading-5 text-slate-500 sm:col-span-2">
              <LockKeyhole className="shrink-0 text-emerald-600" size={14} />
              Keys are compared without case or extra spaces. Blank keys never match. Exact duplicate keys produce every matching row combination.
            </p>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
            <p className="flex items-center gap-2 text-xs text-slate-600"><FileSpreadsheet className="shrink-0 text-blue-600" size={15} /> Both files stay on this device. A new workbook is created.</p>
            <Button disabled={busy} onClick={mergeFiles}><FileSpreadsheet size={16} /> Merge and preview</Button>
          </div>
        </>
      )}

      {result && (
        <section aria-live="polite" className="animate-fade-up overflow-hidden rounded-2xl border border-emerald-200 bg-white">
          <div className="border-b border-emerald-100 bg-emerald-50/70 p-4 sm:px-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="shrink-0 text-emerald-600" size={20} />
                <div>
                  <p className="text-sm font-bold text-slate-900">Your merged workbook is ready</p>
                  <p className="mt-0.5 text-xs text-slate-600">{result.fileName}</p>
                </div>
              </div>
              <Button className="shrink-0" onClick={downloadWorkbook}><Download size={16} /> Download .xlsx</Button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <SummaryItem label="Rows in A" value={result.summary.inputRowsA} />
              <SummaryItem label="Rows in B" value={result.summary.inputRowsB} />
              <SummaryItem label="Exact matches" value={result.summary.exactMatches} />
              <SummaryItem label="Fuzzy matches" value={result.summary.fuzzyMatches} />
              <SummaryItem label="Unmatched A / B" value={`${result.summary.unmatchedA} / ${result.summary.unmatchedB}`} />
              <SummaryItem label="Output rows" value={result.summary.outputRows} />
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <h3 className="text-sm font-bold text-slate-900">Preview · first {result.previewRows.length} rows</h3>
            <div className="mt-3 max-h-[420px] overflow-auto rounded-xl border border-slate-200">
              <table className="min-w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-[1] bg-blue-600 text-white">
                  <tr>{result.headers.map((header, index) => <th className="whitespace-nowrap px-3 py-2.5 font-semibold" key={`${header}-${index}`}>{header}</th>)}</tr>
                </thead>
                <tbody>
                  {result.previewRows.map((row, rowIndex) => (
                    <tr className={rowIndex % 2 ? "bg-slate-50" : "bg-white"} key={rowIndex}>
                      {result.headers.map((_header, columnIndex) => <td className="max-w-72 whitespace-pre-wrap border-t border-slate-100 px-3 py-2 text-slate-700" key={columnIndex}>{row[columnIndex]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">Showing up to 50 rows. The downloaded workbook contains the complete merge.</p>
          </div>
        </section>
      )}

      <p className="flex items-center gap-2 text-[11px] text-slate-500">
        <LockKeyhole className="text-emerald-600" size={13} />
        Your files are processed locally and never uploaded. The original files are never changed.
      </p>
    </div>
  );
}

function FilePicker({
  file,
  inputRef,
  onFile,
  side,
  title,
  disabled,
}: {
  file: FileInfo | null;
  inputRef: RefObject<HTMLInputElement | null>;
  onFile: (file?: File) => void;
  side: Side;
  title: string;
  disabled: boolean;
}) {
  return (
    <section
      className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-4 transition hover:border-blue-300"
      onDragOver={(event) => { if (!disabled) event.preventDefault(); }}
      onDrop={(event) => {
        event.preventDefault();
        if (!disabled) onFile(event.dataTransfer.files[0]);
      }}
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600 shadow-sm"><Upload size={18} /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-slate-800">File {side} · {title}</h3>
          <p className="mt-1 text-xs text-slate-500">CSV or XLSX · up to 50,000 rows</p>
          {file && <p className="mt-2 truncate text-xs font-medium text-slate-700" title={file.fileName}>{file.fileName} · {file.rowCount.toLocaleString()} rows · {file.sheetName}</p>}
        </div>
      </div>
      <input
        ref={inputRef}
        accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        aria-hidden="true"
        className="hidden"
        onChange={(event) => onFile(event.currentTarget.files?.[0])}
        tabIndex={-1}
        type="file"
      />
      <Button className="mt-4 w-full" disabled={disabled} onClick={() => inputRef.current?.click()} type="button" variant="secondary">
        {file ? "Replace file" : "Choose file"}
      </Button>
      <p className="mt-2 text-center text-[10px] text-slate-400">or drag and drop it here</p>
    </section>
  );
}

function ColumnSelect({ file, label, onChange, value }: {
  file: FileInfo;
  label: string;
  onChange: (value: number) => void;
  value: number;
}) {
  return (
    <label className="text-xs font-semibold text-slate-700">
      {label}
      <select className={selectClass} onChange={(event) => onChange(Number(event.target.value))} value={value}>
        {file.headers.map((header, index) => <option key={`${header}-${index}`} value={index}>{header}</option>)}
      </select>
    </label>
  );
}

function SummaryItem({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-emerald-100 bg-white px-3 py-2">
      <strong className="block text-sm tabular-nums text-slate-900">{typeof value === "number" ? value.toLocaleString() : value}</strong>
      <span className="mt-0.5 block text-[10px] text-slate-500">{label}</span>
    </div>
  );
}
