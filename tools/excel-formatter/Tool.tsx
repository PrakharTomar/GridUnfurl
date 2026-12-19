"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  LoaderCircle,
  LockKeyhole,
  Sparkles,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DEFAULT_OPTIONS,
  MAX_ROWS,
  type ColumnInfo,
  type ColumnType,
  type DateStyle,
  type FormatterOptions,
  type HeaderStyle,
  type BorderStyle,
  type FreezeStyle,
  type SheetSummary,
} from "./logic";

type SheetOption = { name: string; rowCount: number; columnCount: number };
type Inspection = {
  sheets: SheetOption[];
  selectedSheetIndex: number;
  multipleSheets: boolean;
  summary: SheetSummary;
};
type FormattedResult = {
  workbook: ArrayBuffer;
  fileName: string;
  summary: string;
  rowCount: number;
  columnCount: number;
  hasMergedCells: boolean;
  multipleSheets: boolean;
};
type WorkerMessage =
  | { type: "progress"; progress: number; message: string }
  | ({ type: "inspected" } & Inspection)
  | ({ type: "preview" } & Inspection & { requestId: number })
  | ({ type: "complete" } & FormattedResult)
  | { type: "error"; message: string };

const sampleCsv = [
  "Record ID;Order Date;Units;Revenue;Completion;Notes",
  "000042;03/04/2026;1,23,456;₹ 8400.50;75%;\"split shipment, check later\"",
  "+91 020 555 0180;14-Feb-2026;42;₹ 19,250.75;100%;\"follow-up needed\"",
  "123456789012345678;2026-02-20; 17 ;₹ 375.00;50%;\"wrapped text example\"",
  "000044;03/04/2026;120;₹ 120.00;0%;\"text stays readable\"",
].join("\r\n");

const columnTypes: ColumnType[] = ["Text", "Number", "Currency", "Percent", "Date", "ID/Phone"];
const headerStyles: HeaderStyle[] = ["Clean blue", "Grey", "Minimal"];
const borderStyles: BorderStyle[] = ["All cells", "Header only", "None"];
const freezeStyles: FreezeStyle[] = ["Header row", "Header row + first column", "None"];
const dateStyles: DateStyle[] = ["DD-MMM-YYYY", "YYYY-MM-DD", "DD/MM/YYYY"];
const workbookMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export default function ExcelFormatterTool() {
  const fileInput = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const latestRequestIdRef = useRef(0);
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [result, setResult] = useState<FormattedResult | null>(null);
  const [fileName, setFileName] = useState("");
  const [selectedSheetIndex, setSelectedSheetIndex] = useState(0);
  const [headerRow, setHeaderRow] = useState(1);
  const [selectedTypes, setSelectedTypes] = useState<ColumnType[]>([]);
  const [options, setOptions] = useState<FormatterOptions>(DEFAULT_OPTIONS);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => () => workerRef.current?.terminate(), []);

  function startWorker() {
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
        if (data.type === "preview" && data.requestId !== latestRequestIdRef.current) return;
        const nextInspection: Inspection = {
          sheets: data.sheets,
          selectedSheetIndex: data.selectedSheetIndex,
          multipleSheets: data.multipleSheets,
          summary: data.summary,
        };
        setInspection(nextInspection);
        setSelectedSheetIndex(data.selectedSheetIndex);
        setHeaderRow(data.summary.headerRow);
        setSelectedTypes(data.summary.columns.map((column) => column.type));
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
      setError("We couldn't process this file. Please try another CSV or Excel workbook.");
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
    setOptions(DEFAULT_OPTIONS);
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
    setFileName("sample-export.csv");
    setBusy(true);
    setProgress(0);
    setOptions(DEFAULT_OPTIONS);
    startWorker().postMessage({ type: "sample", fileName: "sample-export.csv", csvText: sampleCsv });
  }

  function requestPreview(nextSheetIndex: number, nextHeaderRow: number) {
    if (!workerRef.current) return;
    const requestId = latestRequestIdRef.current + 1;
    latestRequestIdRef.current = requestId;
    setSelectedSheetIndex(nextSheetIndex);
    setHeaderRow(nextHeaderRow);
    setResult(null);
    workerRef.current.postMessage({
      type: "preview",
      sheetIndex: nextSheetIndex,
      headerRow: nextHeaderRow,
      requestId,
    });
  }

  function formatWorkbook() {
    if (!workerRef.current) return;
    setError("");
    setResult(null);
    setBusy(true);
    setProgress(0);
    workerRef.current.postMessage({
      type: "format",
      sheetIndex: selectedSheetIndex,
      headerRow,
      columnTypes: selectedTypes,
      options,
    });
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

  function updateOption<Key extends keyof FormatterOptions>(key: Key, value: FormatterOptions[Key]) {
    setOptions((current) => ({ ...current, [key]: value }));
    setResult(null);
  }

  const maxRows = inspection?.sheets[selectedSheetIndex]?.rowCount ?? MAX_ROWS;
  const summaryLine = inspection
    ? `${inspection.summary.rowCount.toLocaleString()} ${
        inspection.summary.rowCount === 1 ? "row" : "rows"
      } · ${inspection.summary.columnCount} ${
        inspection.summary.columnCount === 1 ? "column" : "columns"
      }: ${summarizeTypes(inspection.summary.columns, selectedTypes)}`
    : "";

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
            onChange={(event) => void handleFile(event.target.files?.[0])}
            type="file"
          />
          <div className="flex flex-col items-center gap-2 text-center">
            <span className="text-xs text-slate-500">Not ready with a file?</span>
            <Button onClick={useSample} variant="secondary"><Sparkles size={15} /> Try with sample data</Button>
          </div>
        </>
      )}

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

      {error && <p aria-live="assertive" className="animate-fade-up rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p>}

      {inspection && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              {inspection.multipleSheets && (
                <label className="flex-1 text-xs font-semibold text-slate-700">
                  Sheet to format
                  <select
                    className="focus-ring mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800"
                    onChange={(event) => requestPreview(Number(event.target.value), headerRow)}
                    value={selectedSheetIndex}
                  >
                    {inspection.sheets.map((sheet, index) => <option key={`${sheet.name}-${index}`} value={index}>{sheet.name || `Sheet ${index + 1}`}</option>)}
                  </select>
                </label>
              )}
              <label className="w-full text-xs font-semibold text-slate-700 sm:w-44">
                Header row
                <Input
                  className="mt-1.5"
                  max={maxRows}
                  min={1}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    if (Number.isInteger(value) && value >= 1 && value <= maxRows) requestPreview(selectedSheetIndex, value);
                  }}
                  type="number"
                  value={headerRow}
                />
              </label>
              <p className="pb-2 text-[11px] text-slate-500">{fileName}</p>
            </div>
            <p className="mt-3 flex items-start gap-2 text-[11px] leading-5 text-slate-500">
              <Info className="mt-0.5 shrink-0 text-blue-600" size={14} />
              Header row {inspection.summary.headerRow} was suggested by looking for a row with text labels. Change it if needed.
            </p>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-4 py-3 sm:px-5">
              <h3 className="text-sm font-bold text-slate-900">Column types</h3>
              <p className="mt-1 text-xs text-slate-500">Review the suggestions or choose a type. IDs and phone numbers are protected as text.</p>
            </div>
            <div className="max-h-64 overflow-auto">
              <table className="min-w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500">
                  <tr><th className="px-4 py-2.5 font-semibold">Column</th><th className="px-4 py-2.5 font-semibold">Detected type</th><th className="px-4 py-2.5 font-semibold">Use as</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inspection.summary.columns.map((column) => (
                    <ColumnTypeRow
                      column={column}
                      key={column.index}
                      onChange={(type) => {
                        setSelectedTypes((current) => current.map((item, index) => index === column.index ? type : item));
                        setResult(null);
                      }}
                      value={selectedTypes[column.index] ?? column.type}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <h3 className="text-sm font-bold text-slate-900">Formatting options</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <OptionSelect label="Header style" value={options.headerStyle} options={headerStyles} onChange={(value) => updateOption("headerStyle", value)} />
              <OptionSelect label="Borders" value={options.borders} options={borderStyles} onChange={(value) => updateOption("borders", value)} />
              <OptionSelect label="Freeze panes" value={options.freeze} options={freezeStyles} onChange={(value) => updateOption("freeze", value)} />
              <OptionSelect label="Number grouping" value={options.numberGrouping} options={["Indian", "International"]} onChange={(value) => updateOption("numberGrouping", value)} />
              <OptionSelect label="Date display" value={options.dateStyle} options={dateStyles} onChange={(value) => updateOption("dateStyle", value)} />
              <label className="text-xs font-semibold text-slate-700">
                Decimal places
                <Input className="mt-1.5" max={6} min={0} onChange={(event) => updateOption("decimals", Number(event.target.value))} type="number" value={options.decimals} />
              </label>
            </div>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3 border-t border-slate-100 pt-4">
              <Toggle label="Filter buttons on header" checked={options.autoFilter} onChange={(checked) => updateOption("autoFilter", checked)} />
              <Toggle label="Banded rows" checked={options.bandedRows} onChange={(checked) => updateOption("bandedRows", checked)} />
              <Toggle label="Read ambiguous dates as MM/DD" checked={options.monthFirst} onChange={(checked) => updateOption("monthFirst", checked)} />
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex flex-col gap-1 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <h3 className="text-sm font-bold text-slate-900">Preview · first {inspection.summary.previewRows.length} rows</h3>
              <span className="text-xs text-slate-500">{summaryLine}</span>
            </div>
            {inspection.summary.hasMergedCells && <p className="border-b border-amber-100 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">Merged cells will be unmerged; values in each merged area stay in the top-left cell.</p>}
            <div className="max-h-[420px] overflow-auto">
              <table className="min-w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-[1]">
                  <tr>
                    <th className="sticky left-0 z-[2] border-b border-slate-200 bg-slate-100 px-3 py-2.5 font-semibold text-slate-500">Row</th>
                    {inspection.summary.headers.map((header, index) => <th className="whitespace-nowrap border-b border-slate-200 bg-blue-600 px-3 py-2.5 font-semibold text-white" key={`${header}-${index}`}>{header}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {inspection.summary.previewRows.map((row, rowIndex) => (
                    <tr className={options.bandedRows && rowIndex % 2 === 1 ? "bg-blue-50/50" : "bg-white"} key={rowIndex}>
                      <td className="sticky left-0 border-b border-slate-100 bg-slate-50 px-3 py-2 font-medium text-slate-400">{inspection.summary.headerRow + rowIndex + 1}</td>
                      {inspection.summary.headers.map((header, columnIndex) => (
                        <td className="max-w-72 whitespace-pre-wrap border-b border-slate-100 px-3 py-2 text-slate-700" key={`${header}-${columnIndex}`}>{previewText(row[columnIndex])}</td>
                      ))}
                    </tr>
                  ))}
                  {inspection.summary.previewRows.length === 0 && <tr><td className="px-4 py-7 text-center text-slate-500" colSpan={inspection.summary.columnCount + 1}>This file contains a header but no data rows.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          {result ? (
            <section aria-live="polite" className="animate-fade-up overflow-hidden rounded-2xl border border-emerald-200 bg-white">
              <div className="border-b border-emerald-100 bg-emerald-50/70 p-4 sm:px-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="shrink-0 text-emerald-600" size={20} />
                    <div><p className="text-sm font-bold text-slate-900">Your formatted workbook is ready</p><p className="mt-0.5 text-xs text-slate-600">{result.summary}</p></div>
                  </div>
                  <Button className="shrink-0" onClick={downloadWorkbook}><Download size={16} /> Download .xlsx</Button>
                </div>
                {result.multipleSheets && <p className="mt-3 text-xs leading-5 text-amber-900">Only the selected sheet is included. Charts, pivot tables and macros are not kept.</p>}
                {result.hasMergedCells && <p className="mt-1 text-xs leading-5 text-slate-600">Merged cells were unmerged; values were kept in the top-left cell.</p>}
              </div>
              <p className="flex items-center gap-2 px-4 py-3 text-[11px] text-slate-500"><LockKeyhole className="text-emerald-600" size={13} /> Processed on this device. Your original stays untouched.</p>
            </section>
          ) : (
            <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 sm:flex-row sm:items-center sm:px-5">
              <p className="flex items-center gap-2 text-xs text-slate-600"><LockKeyhole className="shrink-0 text-emerald-600" size={14} /> Your file stays on this device. You can review it before downloading.</p>
              <Button disabled={busy || inspection.summary.rowCount > MAX_ROWS} onClick={formatWorkbook}><FileSpreadsheet size={16} /> Format and preview</Button>
            </div>
          )}
          <button className="focus-ring rounded-lg px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50" onClick={() => { workerRef.current?.terminate(); workerRef.current = null; setInspection(null); setResult(null); setFileName(""); setError(""); setSelectedTypes([]); if (fileInput.current) fileInput.current.value = ""; }}>Choose another file</button>
        </div>
      )}

      {!inspection && !busy && !error && <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500"><LockKeyhole className="text-emerald-600" size={13} /> Files are processed in your browser and never uploaded</p>}
      {!inspection && <p className="flex items-center gap-2 text-[11px] text-slate-400"><FileSpreadsheet size={13} /> A new .xlsx workbook is created. Your original file is never changed.</p>}
    </div>
  );
}

function ColumnTypeRow({ column, value, onChange }: { column: ColumnInfo; value: ColumnType; onChange: (value: ColumnType) => void }) {
  return (
    <tr>
      <td className="max-w-64 truncate px-4 py-2.5 font-medium text-slate-800" title={column.name}>{column.name}</td>
      <td className="px-4 py-2.5 text-slate-500">{column.type}{column.protected && <span className="ml-1.5 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">protected</span>}</td>
      <td className="px-4 py-2.5">
        <select
          aria-label={`Type for ${column.name}`}
          className="focus-ring h-9 min-w-32 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 disabled:bg-slate-50 disabled:text-slate-500"
          disabled={column.protected}
          onChange={(event) => onChange(event.target.value as ColumnType)}
          value={value}
        >
          {columnTypes.map((type) => <option key={type} value={type}>{type}</option>)}
        </select>
      </td>
    </tr>
  );
}

function OptionSelect<Value extends string>({ label, value, options, onChange }: { label: string; value: Value; options: readonly Value[]; onChange: (value: Value) => void }) {
  return (
    <label className="text-xs font-semibold text-slate-700">
      {label}
      <select className="focus-ring mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800" onChange={(event) => onChange(event.target.value as Value)} value={value}>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="flex items-center gap-2 text-xs text-slate-700"><input checked={checked} className="h-4 w-4 accent-blue-600" onChange={(event) => onChange(event.target.checked)} type="checkbox" />{label}</label>;
}

function previewText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toLocaleDateString("en-GB");
  if (typeof value === "object" && "formula" in value) {
    const formula = value as { formula: string; result?: unknown };
    return formula.result === null || formula.result === undefined ? `=${formula.formula}` : String(formula.result);
  }
  return String(value);
}

function summarizeTypes(columns: ColumnInfo[], selectedTypes: ColumnType[]): string {
  const counts = new Map<ColumnType, number>();
  for (const column of columns) {
    const type = column.protected ? "ID/Phone" : selectedTypes[column.index] ?? column.type;
    counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  const labels: Array<[ColumnType, string]> = [
    ["Number", "number"],
    ["Currency", "currency"],
    ["Percent", "percent"],
    ["Date", "date"],
    ["Text", "text"],
    ["ID/Phone", "ID/Phone"],
  ];
  return labels.filter(([type]) => (counts.get(type) ?? 0) > 0).map(([type, label]) => `${counts.get(type)} ${label}`).join(", ");
}
