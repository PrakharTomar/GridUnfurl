"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Download, FileSpreadsheet, LoaderCircle, LockKeyhole, Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DEFAULT_CLEANER_OPTIONS,
  COLUMN_ROLES,
  type CleanSummary,
  type CleanerOptions,
  type CleanerColumn,
  type ColumnRole,
} from "./logic";
import type { CellValue } from "../excel-formatter/logic";
import type { PhoneOutputStyle } from "../../lib/normalise/phone";
import type { TextCase } from "../../lib/normalise/text";

type SheetOption = { name: string; rowCount: number; columnCount: number };
type Inspection = {
  sheets: SheetOption[];
  selectedSheetIndex: number;
  multipleSheets: boolean;
  headerRow: number;
  headers: string[];
  columns: CleanerColumn[];
  rowCount: number;
};
type CleanResult = {
  workbook: ArrayBuffer;
  fileName: string;
  summary: CleanSummary;
  beforePreview: CellValue[][];
  afterPreview: CellValue[][];
  changedCells: Array<{ row: number; column: number }>;
  changesTruncated: boolean;
  hasMergedCells: boolean;
  multipleSheets: boolean;
};
type WorkerMessage =
  | { type: "progress"; progress: number; message: string }
  | ({ type: "inspected" } & Inspection)
  | ({ type: "preview"; requestId: number } & Inspection)
  | ({ type: "complete" } & CleanResult)
  | { type: "error"; message: string };

const sampleCsv = [
  "Full Name,Phone,Email,Amount,Notes",
  '"  rahul   KUMAR ","098765 43210"," Rahul.K@GMIAL.com, ","1,23,456","  needs   review  "',
  '"a.k. sharma","91-98765-43210","mailto:<a@b.co>","1,234,567","follow up"',
  '"Dr. priya nair","98765 43210 / 91234 56789","rahul@","₹ 2,500","multiple phone values"',
  '"Scientific Sample","9.876543210E+09","sample@example.org","42","numeric phone cell"',
  '"राहुल शर्मा","+44 20 7946 0958","person@example.org","42","international contact"',
  ",,,,",
].join("\r\n");

const workbookMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const textCases: TextCase[] = ["As is", "UPPER", "lower", "Proper"];
const phoneStyles: Array<{ value: PhoneOutputStyle; label: string }> = [
  { value: "international", label: "+91 98765 43210" },
  { value: "national", label: "9876543210" },
  { value: "E.164", label: "+919876543210" },
];

export default function DataCleanerTool() {
  const fileInput = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const latestRequestId = useRef(0);
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [result, setResult] = useState<CleanResult | null>(null);
  const [fileName, setFileName] = useState("");
  const [selectedSheetIndex, setSelectedSheetIndex] = useState(0);
  const [headerRow, setHeaderRow] = useState(1);
  const [columns, setColumns] = useState<CleanerColumn[]>([]);
  const [options, setOptions] = useState<CleanerOptions>(DEFAULT_CLEANER_OPTIONS);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => () => workerRef.current?.terminate(), []);

  function startWorker(): Worker {
    workerRef.current?.terminate();
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    workerRef.current = worker;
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
      if (data.type === "inspected" || data.type === "preview") {
        if (data.type === "preview" && data.requestId !== latestRequestId.current) return;
        setInspection({
          sheets: data.sheets,
          selectedSheetIndex: data.selectedSheetIndex,
          multipleSheets: data.multipleSheets,
          headerRow: data.headerRow,
          headers: data.headers,
          columns: data.columns,
          rowCount: data.rowCount,
        });
        setSelectedSheetIndex(data.selectedSheetIndex);
        setHeaderRow(data.headerRow);
        setColumns(data.columns);
        if (data.type === "inspected") {
          setBusy(false);
          setResult(null);
        }
        return;
      }
      setResult(data);
      setBusy(false);
    };
    worker.onerror = () => {
      setError("We couldn't process this file. Choose another CSV or Excel workbook and try again.");
      setBusy(false);
      worker.terminate();
      workerRef.current = null;
    };
    return worker;
  }

  async function handleFile(file?: File) {
    if (!file) return;
    const isCsv = file.name.toLowerCase().endsWith(".csv");
    const isXlsx = file.name.toLowerCase().endsWith(".xlsx");
    if (!isCsv && !isXlsx) {
      setError("Choose a .csv or .xlsx file to get started.");
      return;
    }

    setError("");
    setInspection(null);
    setResult(null);
    setFileName(file.name);
    setBusy(true);
    setProgress(0);
    setOptions(DEFAULT_CLEANER_OPTIONS);
    try {
      const buffer = await file.arrayBuffer();
      startWorker().postMessage({ type: "inspect", fileName: file.name, fileBuffer: buffer }, [buffer]);
    } catch {
      setError("We couldn't open that file. Please choose it again.");
      setBusy(false);
    }
  }

  function useSample() {
    setError("");
    setInspection(null);
    setResult(null);
    setFileName("sample-contacts.csv");
    setBusy(true);
    setProgress(0);
    setOptions(DEFAULT_CLEANER_OPTIONS);
    startWorker().postMessage({ type: "sample", fileName: "sample-contacts.csv", csvText: sampleCsv });
  }

  function requestPreview(nextSheetIndex: number, nextHeaderRow: number) {
    const worker = workerRef.current;
    if (!worker) return;
    const requestId = latestRequestId.current + 1;
    latestRequestId.current = requestId;
    setSelectedSheetIndex(nextSheetIndex);
    setHeaderRow(nextHeaderRow);
    setResult(null);
    worker.postMessage({ type: "preview", sheetIndex: nextSheetIndex, headerRow: nextHeaderRow, requestId });
  }

  function cleanFile() {
    if (!workerRef.current) return;
    setError("");
    setResult(null);
    setBusy(true);
    setProgress(0);
    workerRef.current.postMessage({
      type: "clean",
      sheetIndex: selectedSheetIndex,
      headerRow,
      columns,
      options,
    });
  }

  function downloadCleanedFile() {
    if (!result) return;
    const url = URL.createObjectURL(new Blob([result.workbook], { type: workbookMime }));
    const link = document.createElement("a");
    link.href = url;
    link.download = result.fileName;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function updateOption<Key extends keyof CleanerOptions>(key: Key, value: CleanerOptions[Key]) {
    setOptions((current) => ({ ...current, [key]: value }));
    setResult(null);
  }

  function updateColumnRole(index: number, role: ColumnRole) {
    setColumns((current) => current.map((column) => (column.index === index ? { ...column, role } : column)));
    setResult(null);
  }

  return (
    <div className="space-y-5">
      {!inspection && !busy && (
        <>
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
            <span className="mt-4 text-sm font-bold text-slate-800">Choose a CSV or Excel file</span>
            <span className="mt-1 text-xs text-slate-500">or drag and drop it here</span>
            <span className="mt-4 rounded-lg bg-white px-3 py-1.5 text-[11px] font-medium text-slate-500 shadow-sm">.csv or .xlsx · up to 50,000 rows</span>
          </button>
          <input
            ref={fileInput}
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(event) => void handleFile(event.currentTarget.files?.[0])}
            type="file"
          />
          <div className="flex flex-col items-center gap-2 text-center">
            <span className="text-xs text-slate-500">Not ready with a file?</span>
            <Button className="gap-2" onClick={useSample} variant="secondary"><Sparkles size={15} /> Try with sample data</Button>
          </div>
        </>
      )}

      {busy && (
        <div aria-live="polite" className="animate-fade-up rounded-xl border border-blue-100 bg-blue-50/60 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700"><LoaderCircle className="animate-spin text-blue-600" size={17} />{progressMessage || "Working on your file…"}</div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-blue-100" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}
      {error && <p className="animate-fade-up rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}

      {inspection && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            {inspection.multipleSheets && (
              <label className="grid gap-1 text-xs font-semibold text-slate-600">
                Sheet
                <select
                  className="h-10 min-w-48 rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800"
                  onChange={(event) => requestPreview(Number(event.target.value), 0)}
                  value={selectedSheetIndex}
                >
                  {inspection.sheets.map((sheet, index) => <option key={`${sheet.name}-${index}`} value={index}>{sheet.name}</option>)}
                </select>
              </label>
            )}
            <label className="grid gap-1 text-xs font-semibold text-slate-600">
              Header row
              <Input
                className="h-10 w-28 bg-white"
                min={1}
                max={Math.max(1, inspection.sheets[selectedSheetIndex]?.rowCount ?? 1)}
                onChange={(event) => {
                  const nextHeader = Number(event.target.value);
                  if (nextHeader > 0) requestPreview(selectedSheetIndex, nextHeader);
                }}
                type="number"
                value={headerRow}
              />
            </label>
            <p className="ml-auto text-xs text-slate-500">{fileName} · {inspection.rowCount.toLocaleString()} rows</p>
            <p className="basis-full text-xs text-slate-500">Header row {headerRow} was suggested using the same detection as the Excel Formatter. Review or change the column roles below.</p>
          </div>

          <section aria-labelledby="roles-heading" className="overflow-hidden rounded-xl border border-slate-200">
            <div className="border-b border-slate-100 px-4 py-3">
              <h3 className="text-sm font-bold text-slate-800" id="roles-heading">Column roles</h3>
              <p className="mt-1 text-xs text-slate-500">Check the guesses and choose a role for each column.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-500"><tr><th className="px-4 py-2 font-semibold">Column</th><th className="px-4 py-2 font-semibold">Use as</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {columns.map((column) => (
                    <tr key={column.index}>
                      <td className="max-w-72 truncate px-4 py-2.5 font-medium text-slate-700">{column.name}</td>
                      <td className="px-4 py-2">
                        <select
                          aria-label={`Role for ${column.name}`}
                          className="h-9 min-w-36 rounded-lg border border-slate-300 bg-white px-3 text-slate-800"
                          onChange={(event) => updateColumnRole(column.index, event.target.value as ColumnRole)}
                          value={column.role}
                        >
                          {COLUMN_ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="options-heading" className="space-y-4 rounded-xl border border-slate-200 p-4">
            <h3 className="text-sm font-bold text-slate-800" id="options-heading">Cleaning options</h3>
            <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <CheckOption label="Tidy text" checked={options.tidyText} onChange={(checked) => updateOption("tidyText", checked)} />
              <CheckOption label="Fix name and email case" checked={options.fixCase} onChange={(checked) => updateOption("fixCase", checked)} />
              <CheckOption label="Keep 2–3 letter acronyms" checked={options.keepAcronyms} onChange={(checked) => updateOption("keepAcronyms", checked)} />
              <CheckOption label="Standardise phone numbers" checked={options.phones} onChange={(checked) => updateOption("phones", checked)} />
              <CheckOption label="Clean email addresses" checked={options.emails} onChange={(checked) => updateOption("emails", checked)} />
              <CheckOption label="Fix common email domain typos" checked={options.fixEmailTypos} onChange={(checked) => updateOption("fixEmailTypos", checked)} />
              <CheckOption label="Remove blank rows" checked={options.removeBlankRows} onChange={(checked) => updateOption("removeBlankRows", checked)} />
              <CheckOption label="Remove exact duplicate rows" checked={options.removeExactDuplicates} onChange={(checked) => updateOption("removeExactDuplicates", checked)} />
              <CheckOption label="Split full names into parts" checked={options.splitNames} onChange={(checked) => updateOption("splitNames", checked)} />
              <CheckOption label="Convert grouped numbers" checked={options.normaliseNumbers} onChange={(checked) => updateOption("normaliseNumbers", checked)} />
              <CheckOption label="Fill merged cells in the output" checked={options.fillMergedCells} onChange={(checked) => updateOption("fillMergedCells", checked)} />
            </div>
            <div className="flex flex-wrap gap-4 border-t border-slate-100 pt-4">
              <label className="grid gap-1 text-xs font-semibold text-slate-600">
                Default phone country
                <select
                  className="h-9 rounded-lg border border-slate-300 bg-white px-3 font-normal text-slate-800"
                  onChange={(event) => updateOption("phoneCountry", event.target.value as CleanerOptions["phoneCountry"])}
                  value={options.phoneCountry}
                >
                  <option value="IN">India</option><option value="US">United States</option><option value="GB">United Kingdom</option>
                  <option value="CA">Canada</option><option value="AU">Australia</option><option value="AE">United Arab Emirates</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-semibold text-slate-600">
                Phone output
                <select
                  className="h-9 rounded-lg border border-slate-300 bg-white px-3 font-normal text-slate-800"
                  onChange={(event) => updateOption("phoneStyle", event.target.value as PhoneOutputStyle)}
                  value={options.phoneStyle}
                >
                  {phoneStyles.map((style) => <option key={style.value} value={style.value}>{style.label}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-semibold text-slate-600">
                Other text case
                <select
                  className="h-9 rounded-lg border border-slate-300 bg-white px-3 font-normal text-slate-800"
                  onChange={(event) => updateOption("textCase", event.target.value as TextCase)}
                  value={options.textCase}
                >
                  {textCases.map((textCase) => <option key={textCase} value={textCase}>{textCase}</option>)}
                </select>
              </label>
            </div>
            <p className="flex items-center gap-2 text-xs text-slate-500"><LockKeyhole className="text-emerald-600" size={14} /> Files are processed on this device. The original is never changed.</p>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button onClick={cleanFile} disabled={busy}><Sparkles size={15} /> Clean and preview</Button>
            <Button onClick={() => { setInspection(null); setResult(null); setColumns([]); }} variant="secondary">Choose another file</Button>
          </div>

          {result && (
            <section aria-live="polite" className="animate-fade-up space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" size={18} />
                    <div><h3 className="text-sm font-bold text-emerald-900">Your cleaned workbook is ready</h3><p className="mt-1 text-xs text-emerald-800">{result.summary.summary}</p></div>
                  </div>
                  <Button onClick={downloadCleanedFile}><Download size={15} /> Download .xlsx</Button>
                </div>
                {result.multipleSheets && <p className="mt-3 text-xs text-emerald-800">Only the selected sheet is included in this new workbook.</p>}
                {result.hasMergedCells && <p className="mt-1 text-xs text-emerald-800">Values from merged cells were filled into the cells they covered.</p>}
                {result.changesTruncated && <p className="mt-1 text-xs text-amber-800">The Changes sheet is capped at 10,000 entries.</p>}
              </div>
              <div className="grid gap-4 xl:grid-cols-2">
                <PreviewTable title="Before" rows={result.beforePreview} />
                <PreviewTable title="After · changed cells highlighted" rows={result.afterPreview} changedCells={result.changedCells} />
              </div>
              <p className="flex items-center gap-2 text-xs text-slate-500"><FileSpreadsheet size={14} /> Review the preview before saving. Your source file remains unchanged.</p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function CheckOption({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-xs text-slate-700">
      <input checked={checked} className="h-4 w-4 accent-blue-600" onChange={(event) => onChange(event.target.checked)} type="checkbox" />
      {label}
    </label>
  );
}

function PreviewTable({
  title,
  rows,
  changedCells = [],
}: {
  title: string;
  rows: CellValue[][];
  changedCells?: Array<{ row: number; column: number }>;
}) {
  const header = rows[0] ?? [];
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200">
      <h3 className="border-b border-slate-100 bg-white px-3 py-2.5 text-xs font-bold text-slate-700">{title}</h3>
      <div className="max-h-80 overflow-auto">
        <table className="min-w-full text-left text-[11px]">
          <thead className="sticky top-0 bg-slate-50 text-slate-600"><tr><th className="px-2 py-2">Row</th>{header.map((cell, index) => {
            const changed = changedCells.some((item) => item.row === 0 && item.column === index);
            return <th className={`max-w-48 px-2 py-2 font-semibold ${changed ? "bg-amber-100" : ""}`} key={index}>{cellText(cell)}</th>;
          })}</tr></thead>
          <tbody className="divide-y divide-slate-100">
            {rows.slice(1).map((row, rowIndex) => (
              <tr key={rowIndex}>
                <td className="px-2 py-2 text-slate-400">{rowIndex + 1}</td>
                {header.map((_cell, columnIndex) => {
                  const changed = changedCells.some((cell) => cell.row === rowIndex + 1 && cell.column === columnIndex);
                  return <td className={`max-w-48 whitespace-nowrap px-2 py-2 text-slate-700 ${changed ? "bg-amber-100 font-medium" : ""}`} key={columnIndex}>{cellText(row[columnIndex] ?? null)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function cellText(value: CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object" && !(value instanceof Date) && "formula" in value) {
    return String(value.result ?? `=${value.formula}`);
  }
  if (value instanceof Date) return value.toLocaleDateString();
  return String(value);
}
