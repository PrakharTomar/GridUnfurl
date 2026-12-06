"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Download, FileSpreadsheet, LoaderCircle, LockKeyhole, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

type ToolResult = {
  headers: string[];
  rows: string[][];
  rowCount: number;
  workbook: ArrayBuffer;
};

type WorkerMessage =
  | { type: "progress"; progress: number; message: string }
  | ToolResult & { type: "complete" }
  | { type: "error"; message: string };

const workbookMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export default function CsvPreviewTool() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<ToolResult | null>(null);
  const [fileName, setFileName] = useState("");
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleFile(file?: File) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Choose a CSV file to get started.");
      return;
    }

    setError("");
    setResult(null);
    setFileName(file.name);
    setBusy(true);
    setProgress(0);

    try {
      const csvText = await file.text();
      const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });

      worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
        if (data.type === "progress") {
          setProgress(data.progress);
          setProgressMessage(data.message);
        } else if (data.type === "complete") {
          setResult(data);
          setBusy(false);
          worker.terminate();
        } else {
          setError(data.message);
          setBusy(false);
          worker.terminate();
        }
      };

      worker.onerror = () => {
        setError("We couldn't process this file. Please try another CSV.");
        setBusy(false);
        worker.terminate();
      };

      worker.postMessage({ csvText });
    } catch {
      setError("We couldn't open that file. Please try choosing it again.");
      setBusy(false);
    }
  }

  function downloadWorkbook() {
    if (!result) return;
    const url = URL.createObjectURL(new Blob([result.workbook], { type: workbookMime }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileName.replace(/\.csv$/i, "") || "spreadsheet"}.xlsx`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="space-y-5">
      {!result && !busy && (
        <button
          className="focus-ring flex min-h-56 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 text-center transition hover:border-blue-400 hover:bg-blue-50/40"
          onClick={() => fileInput.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            void handleFile(event.dataTransfer.files[0]);
          }}
          type="button"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-600 shadow-sm"><Upload size={21} /></span>
          <span className="mt-4 text-sm font-bold text-slate-800">Choose a CSV file</span>
          <span className="mt-1 text-xs text-slate-500">or drag and drop it here</span>
          <span className="mt-4 rounded-lg bg-white px-3 py-1.5 text-[11px] font-medium text-slate-500 shadow-sm">CSV files only</span>
        </button>
      )}
      <input
        ref={fileInput}
        accept=".csv,text/csv"
        className="sr-only"
        onChange={(event) => void handleFile(event.target.files?.[0])}
        type="file"
      />
      {busy && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700"><LoaderCircle className="animate-spin" size={19} /></span>
            <div className="flex-1">
              <p className="text-sm font-semibold text-slate-800">Working on {fileName}</p>
              <p aria-live="polite" className="mt-1 text-xs text-slate-500">{progressMessage || "Getting started…"}</p>
            </div>
            <span className="text-xs font-semibold tabular-nums text-slate-600">{progress}%</span>
          </div>
          <div aria-label={`Processing progress: ${progress}%`} className="mt-5 h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-blue-600 transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}
      {error && <p aria-live="assertive" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {result && (
        <section aria-live="polite" className="overflow-hidden rounded-2xl border border-emerald-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-emerald-100 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="shrink-0 text-emerald-600" size={20} />
              <div>
                <p className="text-sm font-bold text-slate-900">Your preview is ready</p>
                <p className="mt-0.5 text-xs text-slate-600">{result.rowCount.toLocaleString()} {result.rowCount === 1 ? "row" : "rows"} · {result.headers.length} columns · {fileName}</p>
              </div>
            </div>
            <Button className="shrink-0" onClick={downloadWorkbook}><Download size={16} /> Download .xlsx</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50">
                <tr>{result.headers.map((header, index) => <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-semibold text-slate-600" key={`${header}-${index}`}>{header}</th>)}</tr>
              </thead>
              <tbody>
                {result.rows.map((row, rowIndex) => (
                  <tr className="border-b border-slate-100 last:border-0" key={rowIndex}>
                    {result.headers.map((header, columnIndex) => <td className="max-w-64 truncate px-4 py-3 text-slate-700" key={`${header}-${columnIndex}`}>{row[columnIndex]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
            {result.rowCount > result.rows.length && <p className="bg-slate-50 px-4 py-3 text-center text-xs text-slate-500">Showing the first {result.rows.length} rows of {result.rowCount.toLocaleString()}.</p>}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
            <p className="flex items-center gap-1.5 text-[11px] text-slate-500"><LockKeyhole size={13} className="text-emerald-600" /> Processed on this device. Your original stays untouched.</p>
            <button className="focus-ring rounded-lg px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50" onClick={() => { setResult(null); setFileName(""); if (fileInput.current) fileInput.current.value = ""; }}>Choose another file</button>
          </div>
        </section>
      )}
      {!result && !busy && (
        <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500"><LockKeyhole className="text-emerald-600" size={13} /> Your file never leaves this device</p>
      )}
      <p className="flex items-center gap-2 text-[11px] text-slate-400"><FileSpreadsheet size={13} /> A new .xlsx file is created; your CSV is never changed.</p>
    </div>
  );
}
