"use client";

import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  Upload,
  X,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { MatchOptions, MatchStrictness } from "../../lib/match/types";
import {
  DEFAULT_COLUMN_MAPPING,
  getMappedFields,
  guessColumnMapping,
  parseDecisionStore,
  serializeDecisionStore,
  validateSharedMappings,
  type ColumnMapping,
  type DecisionStore,
  type ListSide,
  type MatchDisplayRow,
  type MatchSummary,
  type StoredDecision,
} from "./logic";
import { listMatcherSample } from "./sample-data";

type SheetOption = { name: string; rowCount: number; columnCount: number };
type Inspection = {
  side: ListSide;
  sheets: SheetOption[];
  selectedSheetIndex: number;
  sheetName: string;
  fileName: string;
  headerRow: number;
  headers: string[];
  rowCount: number;
  previewRows: string[][];
};
type DuplicateBRow = { rowNumber: number; duplicateOfRow: number; reason: string };
type MatchPresentation = {
  summary: MatchSummary;
  matched: MatchDisplayRow[];
  possible: MatchDisplayRow[];
  notFound: MatchDisplayRow[];
  onlyInB: Array<{ rowNumber: number; values: string[] }>;
  duplicatesInB: DuplicateBRow[];
  allA: MatchDisplayRow[];
};
type WorkerMessage =
  | { type: "progress"; progress: number; message: string }
  | ({ type: "inspected" } & Inspection)
  | ({ type: "result" } & MatchPresentation)
  | { type: "exported"; workbook: ArrayBuffer; fileName: string }
  | { type: "error"; side?: ListSide; message: string };
type TabName = "Matched" | "Possible" | "Not found in B" | "Only in B" | "A with match columns";

const STORAGE_KEY = "gridunfurl-list-matcher-decisions-v1";
const WORKBOOK_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const tabs: TabName[] = ["Matched", "Possible", "Not found in B", "Only in B", "A with match columns"];

export default function ListMatcherTool() {
  const fileInputA = useRef<HTMLInputElement>(null);
  const fileInputB = useRef<HTMLInputElement>(null);
  const decisionInput = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const decisionsRef = useRef<DecisionStore>({});
  const [inspections, setInspections] = useState<Partial<Record<ListSide, Inspection>>>({});
  const [mappings, setMappings] = useState<Record<ListSide, ColumnMapping>>({
    A: DEFAULT_COLUMN_MAPPING,
    B: DEFAULT_COLUMN_MAPPING,
  });
  const [labels, setLabels] = useState<Record<ListSide, string>>({ A: "Your list", B: "Reference list" });
  const [decisions, setDecisions] = useState<DecisionStore>({});
  const [presentation, setPresentation] = useState<MatchPresentation | null>(null);
  const [activeTab, setActiveTab] = useState<TabName>("Matched");
  const [strictness, setStrictness] = useState<MatchStrictness>("balanced");
  const [phoneCountry, setPhoneCountry] = useState<NonNullable<MatchOptions["phoneCountry"]>>("IN");
  const [gmailEquivalence, setGmailEquivalence] = useState(true);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [draggingSide, setDraggingSide] = useState<ListSide | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = parseDecisionStore(saved);
        decisionsRef.current = parsed;
        setDecisions(parsed);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "We couldn't read saved review decisions.");
    }
    return () => workerRef.current?.terminate();
  }, []);

  function getWorker(): Worker {
    if (workerRef.current) return workerRef.current;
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
      if (data.type === "inspected") {
        setInspections((current) => ({ ...current, [data.side]: data }));
        setMappings((current) => ({ ...current, [data.side]: guessColumnMapping(data.headers) }));
        setPresentation(null);
        setBusy(false);
        setError("");
        return;
      }
      if (data.type === "result") {
        setPresentation(data);
        setBusy(false);
        setError("");
        return;
      }
      downloadFile(data.workbook, data.fileName, WORKBOOK_MIME);
      setBusy(false);
      setNotice("Your new six-sheet workbook is downloaded. Your original files were not changed.");
    };
    worker.onerror = () => {
      setError("We couldn't process those files. Choose valid .csv or .xlsx files and try again.");
      setBusy(false);
      worker.terminate();
      workerRef.current = null;
    };
    return worker;
  }

  async function loadFile(side: ListSide, file?: File): Promise<void> {
    if (!file) return;
    if (!/\.(csv|xlsx)$/i.test(file.name)) {
      setError("Choose a .csv or .xlsx file.");
      return;
    }
    setError("");
    setNotice("");
    setPresentation(null);
    setBusy(true);
    setProgress(0);
    try {
      const buffer = await file.arrayBuffer();
      getWorker().postMessage({ type: "inspect", side, fileName: file.name, fileBuffer: buffer }, [buffer]);
    } catch {
      setError("We couldn't open that file. Choose it again and try once more.");
      setBusy(false);
    }
  }

  function useSample(): void {
    setError("");
    setNotice("");
    setPresentation(null);
    setBusy(true);
    setProgress(0);
    setLabels({ A: "Your list", B: "Reference list" });
    getWorker().postMessage({
      type: "sample",
      outreachCsv: listMatcherSample.outreachCsv,
      registrationsCsv: listMatcherSample.registrationsCsv,
    });
  }

  function selectSheet(side: ListSide, sheetIndex: number): void {
    const inspection = inspections[side];
    if (!inspection) return;
    getWorker().postMessage({
      type: "select",
      side,
      sheetIndex,
      headerRow: inspection.headerRow,
    });
  }

  function selectHeaderRow(side: ListSide, headerRow: number): void {
    const inspection = inspections[side];
    if (!inspection || !Number.isInteger(headerRow) || headerRow < 1) return;
    setInspections((current) => ({
      ...current,
      [side]: { ...inspection, headerRow },
    }));
    getWorker().postMessage({
      type: "select",
      side,
      sheetIndex: inspection.selectedSheetIndex,
      headerRow,
    });
  }

  function updateMapping(side: ListSide, field: keyof ColumnMapping, value: number | null): void {
    setMappings((current) => ({
      ...current,
      [side]: { ...current[side], [field]: value },
    }));
    setPresentation(null);
  }

  function runMatcher(): void {
    setError("");
    setNotice("");
    try {
      validateSharedMappings(mappings.A, mappings.B);
    } catch (validationError) {
      setError(validationError instanceof Error ? validationError.message : "Map a field on both lists.");
      return;
    }
    setBusy(true);
    setProgress(0);
    const options: MatchOptions = {
      strictness,
      phoneCountry,
      gmailEquivalence,
    };
    getWorker().postMessage({
      type: "match",
      mappingA: mappings.A,
      mappingB: mappings.B,
      labelA: labels.A.trim() || "Your list",
      labelB: labels.B.trim() || "Reference list",
      options,
      decisions: decisionsRef.current,
    });
  }

  function saveDecisions(next: DecisionStore): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        format: "gridunfurl-list-matcher-decisions-v1",
        decisions: next,
      }));
      decisionsRef.current = next;
      setDecisions(next);
      workerRef.current?.postMessage({ type: "refresh", decisions: next });
      setNotice("Your review decision is saved in this browser.");
      setError("");
    } catch {
      setError("We couldn't save that decision in this browser. Check available browser storage and try again.");
    }
  }

  function decide(row: MatchDisplayRow, status: StoredDecision["status"]): void {
    if (!row.decisionKey) return;
    const next = {
      ...decisionsRef.current,
      [row.decisionKey]: { status, date: new Date().toISOString().slice(0, 10) },
    };
    saveDecisions(next);
  }

  async function importDecisions(file?: File): Promise<void> {
    if (!file) return;
    try {
      const imported = parseDecisionStore(await file.text());
      saveDecisions({ ...decisionsRef.current, ...imported });
      setNotice(`Imported ${Object.keys(imported).length.toLocaleString()} remembered decisions.`);
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "We couldn't import that decisions file.");
    } finally {
      if (decisionInput.current) decisionInput.current.value = "";
    }
  }

  function exportDecisions(): void {
    const text = serializeDecisionStore(decisionsRef.current);
    downloadFile(new TextEncoder().encode(text), "list-matcher-decisions.json", "application/json");
    setNotice("Your hashed review decisions are exported. No names or contact details are included.");
  }

  function clearDecisions(): void {
    if (!window.confirm("Clear all remembered List Matcher decisions from this browser?")) return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      decisionsRef.current = {};
      setDecisions({});
      workerRef.current?.postMessage({ type: "refresh", decisions: {} });
      setNotice("Remembered decisions have been cleared from this browser.");
      setError("");
    } catch {
      setError("We couldn't clear browser storage. Check your browser settings and try again.");
    }
  }

  function downloadWorkbook(): void {
    if (!presentation) return;
    setBusy(true);
    setError("");
    setNotice("");
    getWorker().postMessage({ type: "export", decisions: decisionsRef.current });
  }

  const hasBothLists = Boolean(inspections.A && inspections.B);
  const sharedFields = hasBothLists
    ? getMappedFields(mappings.A).filter((field) => getMappedFields(mappings.B).includes(field))
    : [];
  return (
    <div className="space-y-6">
      {!presentation && (
        <div className="flex items-center gap-2 rounded-xl bg-blue-50 px-4 py-3 text-xs text-blue-800">
          <LockKeyhole size={15} /> Compare two lists privately in this browser. Files are never uploaded.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <ListUpload
          side="A"
          inputRef={fileInputA}
          inspection={inspections.A}
          label={labels.A}
          mapping={mappings.A}
          dragging={draggingSide === "A"}
          onLabel={(value) => setLabels((current) => ({ ...current, A: value }))}
          onFile={(file) => void loadFile("A", file)}
          onDrag={(dragging) => setDraggingSide(dragging ? "A" : null)}
          onSheet={(index) => selectSheet("A", index)}
          onHeader={(value) => selectHeaderRow("A", value)}
          onMapping={(field, value) => updateMapping("A", field, value)}
        />
        <ListUpload
          side="B"
          inputRef={fileInputB}
          inspection={inspections.B}
          label={labels.B}
          mapping={mappings.B}
          dragging={draggingSide === "B"}
          onLabel={(value) => setLabels((current) => ({ ...current, B: value }))}
          onFile={(file) => void loadFile("B", file)}
          onDrag={(dragging) => setDraggingSide(dragging ? "B" : null)}
          onSheet={(index) => selectSheet("B", index)}
          onHeader={(value) => selectHeaderRow("B", value)}
          onMapping={(field, value) => updateMapping("B", field, value)}
        />
      </div>

      {!presentation && !inspections.A && !inspections.B && (
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="text-xs text-slate-500">Not ready with your files?</span>
          <Button onClick={useSample} variant="sample"><Sparkles size={15} /> Try with sample data</Button>
        </div>
      )}

      {hasBothLists && (
        <>
          <details className="rounded-2xl border border-slate-200 bg-white p-4">
            <summary className="focus-ring cursor-pointer text-sm font-semibold text-slate-800">Advanced match settings</summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <label className="space-y-1.5 text-xs font-medium text-slate-700">
                Match strictness
                <select className="focus-ring h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm" onChange={(event) => setStrictness(event.target.value as MatchStrictness)} value={strictness}>
                  <option value="strict">Strict</option><option value="balanced">Balanced</option><option value="loose">Loose</option>
                </select>
              </label>
              <label className="space-y-1.5 text-xs font-medium text-slate-700">
                Default phone country
                <select className="focus-ring h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm" onChange={(event) => setPhoneCountry(event.target.value as typeof phoneCountry)} value={phoneCountry}>
                  {[["IN", "India"], ["US", "United States"], ["GB", "United Kingdom"], ["CA", "Canada"], ["AU", "Australia"], ["AE", "United Arab Emirates"]].map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 self-end pb-2 text-xs font-medium text-slate-700">
                <input checked={gmailEquivalence} className="h-4 w-4 accent-blue-600" onChange={(event) => setGmailEquivalence(event.target.checked)} type="checkbox" />
                Treat Gmail dots and Googlemail as the same
              </label>
            </div>
          </details>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-slate-500">
              {sharedFields.length > 0
                ? `Comparing shared fields: ${sharedFields.join(", ")}`
                : "Map at least one field that both lists share."}
              <span className="ml-2">Maximum 50,000 rows per list.</span>
            </div>
            <Button className="shrink-0" disabled={busy || !hasBothLists} onClick={runMatcher} type="button">
              {busy ? <LoaderCircle className="animate-spin" size={16} /> : <RefreshCw size={16} />}
              Match lists
            </Button>
          </div>
        </>
      )}

      {busy && (
        <div aria-live="polite" className="animate-fade-up space-y-2 rounded-xl border border-blue-100 bg-blue-50/50 p-4">
          <div className="flex items-center justify-between gap-3 text-xs font-medium text-blue-800">
            <span>{progressMessage || "Working on your lists…"}</span><span>{progress}%</span>
          </div>
          <div aria-label="Processing progress" aria-valuemax={100} aria-valuemin={0} aria-valuenow={progress} className="h-2 overflow-hidden rounded-full bg-blue-100" role="progressbar">
            <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}
      {error && <p className="animate-fade-up rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p>}
      {notice && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{notice}</p>}

      {presentation && (
        <section aria-label="Matching results" aria-live="polite" className="animate-fade-up space-y-5 border-t border-slate-200 pt-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <SummaryCard label="Matched" value={presentation.summary.matched} tone="green" />
            <SummaryCard label="Possible" value={presentation.summary.possible} tone="blue" />
            <SummaryCard label="Not found in B" value={presentation.summary.notFound} tone="neutral" />
            <SummaryCard label="Only in B" value={presentation.summary.onlyInB} tone="neutral" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Match result categories">
              {tabs.map((tab) => (
                <button
                  aria-selected={activeTab === tab}
                  className={`focus-ring rounded-lg px-3 py-2 text-xs font-semibold ${activeTab === tab ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  role="tab"
                  type="button"
                >
                  {tab}
                  <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${activeTab === tab ? "bg-white/20" : "bg-white"}`}>
                    {presentation.summary[tabCountKey(tab)]}
                  </span>
                </button>
              ))}
            </div>
            <Button disabled={busy} onClick={downloadWorkbook} type="button">
              {busy ? <LoaderCircle className="animate-spin" size={16} /> : <Download size={16} />}
              Download six-sheet .xlsx
            </Button>
          </div>

          <ResultPanel
            activeTab={activeTab}
            presentation={presentation}
            mappingA={mappings.A}
            mappingB={mappings.B}
            onDecision={decide}
          />

          <div className="animate-fade-up rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-800">Remembered review decisions</h3>
                <p className="mt-1 text-xs text-slate-500">{Object.keys(decisions).length.toLocaleString()} decisions stored locally as SHA-256 hashes, never as names.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button className="min-h-9 px-3 text-xs" onClick={exportDecisions} type="button" variant="secondary">Export decisions</Button>
                <Button className="min-h-9 px-3 text-xs" onClick={() => decisionInput.current?.click()} type="button" variant="secondary">Import decisions</Button>
                <Button className="min-h-9 px-3 text-xs" onClick={clearDecisions} type="button" variant="ghost"><X size={14} />Clear all</Button>
                <input
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(event) => void importDecisions(event.target.files?.[0])}
                  ref={decisionInput}
                  type="file"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      <input accept=".csv,.xlsx" className="hidden" onChange={(event) => void loadFile("A", event.target.files?.[0])} ref={fileInputA} type="file" />
      <input accept=".csv,.xlsx" className="hidden" onChange={(event) => void loadFile("B", event.target.files?.[0])} ref={fileInputB} type="file" />
    </div>
  );
}

function ListUpload({
  side,
  inputRef,
  inspection,
  label,
  mapping,
  dragging,
  onLabel,
  onFile,
  onDrag,
  onSheet,
  onHeader,
  onMapping,
}: {
  side: ListSide;
  inputRef: RefObject<HTMLInputElement | null>;
  inspection?: Inspection;
  label: string;
  mapping: ColumnMapping;
  dragging: boolean;
  onLabel: (value: string) => void;
  onFile: (file?: File) => void;
  onDrag: (dragging: boolean) => void;
  onSheet: (index: number) => void;
  onHeader: (row: number) => void;
  onMapping: (field: keyof ColumnMapping, value: number | null) => void;
}) {
  const listLabel = side === "A" ? "Your list" : "Reference list";
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700"><FileSpreadsheet size={16} /></span>
        <div><h3 className="text-sm font-bold text-slate-900">{listLabel}</h3><p className="text-[11px] text-slate-500">List {side}</p></div>
      </div>
      <label className="mt-4 block space-y-1.5 text-xs font-semibold text-slate-700">
        Output label
        <Input aria-label={`${listLabel} output label`} className="h-10" maxLength={40} onChange={(event) => onLabel(event.target.value)} value={label} />
      </label>
      <button
        className={`focus-ring mt-3 flex min-h-28 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-4 text-center transition ${dragging ? "border-blue-500 bg-blue-50" : "border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-blue-50/50"}`}
        onClick={() => inputRef.current?.click()}
        onDragEnter={(event) => { event.preventDefault(); onDrag(true); }}
        onDragLeave={(event) => { event.preventDefault(); onDrag(false); }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          onDrag(false);
          onFile(event.dataTransfer.files[0]);
        }}
        type="button"
      >
        {inspection ? <CheckCircle2 className="text-emerald-600" size={20} /> : <Upload className="text-blue-600" size={20} />}
        <span className="mt-2 text-sm font-semibold text-slate-800">{inspection ? inspection.fileName : "Choose or drop a CSV / Excel file"}</span>
        <span className="mt-1 text-[11px] text-slate-500">{inspection ? `${inspection.rowCount.toLocaleString()} data rows · ${inspection.headers.length} columns` : ".csv and .xlsx · up to 50,000 rows"}</span>
      </button>
      {inspection && (
        <div className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {inspection.sheets.length > 1 && (
              <label className="space-y-1 text-xs font-medium text-slate-700">
                Worksheet
                <select className={selectClass} onChange={(event) => onSheet(Number(event.target.value))} value={inspection.selectedSheetIndex}>
                  {inspection.sheets.map((sheet, index) => <option key={`${sheet.name}-${index}`} value={index}>{sheet.name}</option>)}
                </select>
              </label>
            )}
            <label className="space-y-1 text-xs font-medium text-slate-700">
              Header row
              <Input className="h-10" min={1} onChange={(event) => onHeader(Number(event.target.value))} type="number" value={inspection.headerRow} />
            </label>
          </div>
          <p className="text-[11px] font-semibold text-slate-600">Map columns <span className="font-normal text-slate-500">· guessed from your headers; change any dropdown</span></p>
          <div className="grid gap-2 sm:grid-cols-2">
            <ColumnSelect field="fullName" label="Full name" headers={inspection.headers} mapping={mapping} onChange={onMapping} />
            <ColumnSelect field="firstName" label="First name" headers={inspection.headers} mapping={mapping} onChange={onMapping} />
            <ColumnSelect field="lastName" label="Last name" headers={inspection.headers} mapping={mapping} onChange={onMapping} />
            <ColumnSelect field="phone" label="Phone" headers={inspection.headers} mapping={mapping} onChange={onMapping} />
            <ColumnSelect field="email" label="Email" headers={inspection.headers} mapping={mapping} onChange={onMapping} />
          </div>
          {inspection.previewRows.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-slate-100">
              <table className="w-full min-w-max text-left text-[10px]">
                <thead className="bg-slate-50 text-slate-600"><tr>{inspection.headers.map((header) => <th className="max-w-40 truncate px-2 py-1.5 font-semibold" key={header}>{header}</th>)}</tr></thead>
                <tbody>{inspection.previewRows.slice(0, 2).map((row, rowIndex) => <tr className="border-t border-slate-100 text-slate-500" key={rowIndex}>{row.map((value, index) => <td className="max-w-40 truncate px-2 py-1.5" key={index}>{value || "—"}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

const selectClass = "focus-ring h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800";

function ColumnSelect({
  field,
  label,
  headers,
  mapping,
  onChange,
}: {
  field: keyof ColumnMapping;
  label: string;
  headers: string[];
  mapping: ColumnMapping;
  onChange: (field: keyof ColumnMapping, value: number | null) => void;
}) {
  return (
    <label className="space-y-1 text-[11px] font-medium text-slate-600">
      {label}
      <select className={selectClass} onChange={(event) => onChange(field, event.target.value === "" ? null : Number(event.target.value))} value={mapping[field] ?? ""}>
        <option value="">Not mapped</option>
        {headers.map((header, index) => <option key={`${header}-${index}`} value={index}>{header}</option>)}
      </select>
    </label>
  );
}

function SummaryCard({ label, value, tone }: { label: string; value: number; tone: "green" | "blue" | "neutral" }) {
  const colors = {
    green: "border-emerald-200 bg-emerald-50/50 text-emerald-800",
    blue: "border-blue-200 bg-blue-50/50 text-blue-800",
    neutral: "border-slate-200 bg-white text-slate-800",
  };
  return (
    <div className={`rounded-xl border p-3 sm:p-4 ${colors[tone]}`}>
      <p className="text-[11px] font-medium opacity-80">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight">{value.toLocaleString()}</p>
    </div>
  );
}

function ResultPanel({
  activeTab,
  presentation,
  mappingA,
  mappingB,
  onDecision,
}: {
  activeTab: TabName;
  presentation: MatchPresentation;
  mappingA: ColumnMapping;
  mappingB: ColumnMapping;
  onDecision: (row: MatchDisplayRow, status: StoredDecision["status"]) => void;
}) {
  const count = presentation.summary[tabCountKey(activeTab)];
  const list = activeTab === "Matched"
    ? presentation.matched
    : activeTab === "Possible"
      ? presentation.possible
      : activeTab === "Not found in B"
        ? presentation.notFound
        : activeTab === "A with match columns"
          ? presentation.allA
          : [];

  if (activeTab === "Only in B") {
    return (
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-4 py-3 text-xs text-slate-500">
          Showing {presentation.onlyInB.length.toLocaleString()} of {count.toLocaleString()} reference rows. Duplicate reference rows are excluded.
          {presentation.duplicatesInB.length > 0 && <span className="mt-1 block text-amber-800">{presentation.duplicatesInB.length} duplicate B rows: {presentation.duplicatesInB.slice(0, 5).map((row) => `B row ${row.rowNumber}: ${row.reason}`).join(" · ")}</span>}
        </div>
        <SimpleRows rows={presentation.onlyInB.map((row) => ({ label: `B row ${row.rowNumber}`, values: row.values }))} />
      </div>
    );
  }

  const mapping = activeTab === "Not found in B" || activeTab === "A with match columns" ? mappingA : null;
  const aColumn = mapping ? primaryNameIndex(mapping) : null;
  const bColumn = activeTab === "Matched" || activeTab === "Possible" ? primaryNameIndex(mappingB) : null;
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-4 py-3 text-xs text-slate-500">
        Showing {Math.min(list.length, 50).toLocaleString()} of {count.toLocaleString()} rows.
      </div>
      {list.length === 0 ? (
        <div className="px-4 py-9 text-center text-sm text-slate-500">No rows in this tab.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2.5">A row</th>
                {activeTab !== "Not found in B" && <th className="px-3 py-2.5">B row</th>}
                <th className="px-3 py-2.5">Your list</th>
                {activeTab !== "Not found in B" && <th className="px-3 py-2.5">Reference list</th>}
                <th className="px-3 py-2.5">Score</th>
                <th className="px-3 py-2.5">Why</th>
                {activeTab === "Possible" && <th className="px-3 py-2.5">Review</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((row) => (
                <tr className="align-top" key={row.assignment.listARow}>
                  <td className="px-3 py-3 font-semibold text-slate-700">{row.assignment.listARow}</td>
                  {activeTab !== "Not found in B" && <td className="px-3 py-3 text-slate-600">{row.assignment.listBRow ?? "—"}</td>}
                  <td className="max-w-52 px-3 py-3 text-slate-700">{previewLine(row.aValues, aColumn)}</td>
                  {activeTab !== "Not found in B" && <td className="max-w-52 px-3 py-3 text-slate-700">{previewLine(row.bValues, bColumn)}</td>}
                  <td className="px-3 py-3 font-semibold text-slate-700">{row.assignment.displayScore === undefined ? "—" : `${row.assignment.displayScore.toFixed(1)}%`}</td>
                  <td className="min-w-52 max-w-80 px-3 py-3 leading-5 text-slate-600">{row.assignment.reasons.join(" · ") || "No candidate qualified"}</td>
                  {activeTab === "Possible" && (
                    <td className="px-3 py-3">
                      <div className="flex gap-1.5">
                        <Button className="min-h-8 px-2.5 text-[10px]" onClick={() => onDecision(row, "accepted")} type="button">Accept</Button>
                        <Button className="min-h-8 px-2.5 text-[10px]" onClick={() => onDecision(row, "rejected")} type="button" variant="secondary">Reject</Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function SimpleRows({ rows }: { rows: Array<{ label: string; values: string[] }> }) {
  if (rows.length === 0) return <div className="px-4 py-9 text-center text-sm text-slate-500">No rows in this tab.</div>;
  return (
    <div className="divide-y divide-slate-100">
      {rows.map((row) => <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:gap-4" key={row.label}>
        <span className="shrink-0 text-xs font-semibold text-slate-600">{row.label}</span>
        <span className="min-w-0 break-words text-xs text-slate-500">{row.values.filter(Boolean).slice(0, 6).join(" · ") || "Blank row"}</span>
      </div>)}
    </div>
  );
}

function primaryNameIndex(mapping: ColumnMapping): number | null {
  return mapping.fullName ?? mapping.firstName ?? mapping.lastName;
}

function previewLine(values: string[] | undefined, preferredIndex: number | null): string {
  if (!values) return "—";
  const preferred = preferredIndex === null ? "" : values[preferredIndex] ?? "";
  const rest = values.filter((value, index) => index !== preferredIndex && value).slice(0, 2);
  return [preferred, ...rest].filter(Boolean).join(" · ") || "Blank row";
}

function tabCountKey(tab: TabName): keyof MatchSummary {
  if (tab === "Matched") return "matched";
  if (tab === "Possible") return "possible";
  if (tab === "Not found in B") return "notFound";
  if (tab === "Only in B") return "onlyInB";
  return "allA";
}

function downloadFile(data: ArrayBuffer | Uint8Array, fileName: string, mime: string): void {
  const bytes = new Uint8Array(data.byteLength);
  bytes.set(data instanceof Uint8Array ? data : new Uint8Array(data));
  const blob = new Blob([bytes.buffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
