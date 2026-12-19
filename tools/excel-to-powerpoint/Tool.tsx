"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { AlignCenter, AlignLeft, AlignRight, CheckCircle2, Download, LayoutGrid, LoaderCircle, LockKeyhole, Presentation, RectangleHorizontal, Sparkles, Table2, TriangleAlert, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BIG_DECK, CARDS_PER_SLIDE, MAX_CARD_FIELDS, MAX_SLIDES, MAX_TABLE_COLUMNS, THEMES, guessColumns, type CardModel, type CardsPerSlide, type DeckMode, type DeckOptions, type DeckStyle, type DeckTheme, type FieldStyle, type SlideModel, type TextAlign } from "./logic";
import { sampleCsv } from "./sample-data";

type FileInfo = { fileName: string; sheetName: string; headerRow: number; headers: string[]; rowCount: number; numericColumns: number[]; guess: ReturnType<typeof guessColumns>; suggestedHighlight: number };
type DeckResult = { pptx: ArrayBuffer; fileName: string; slideCount: number; previewSlides: SlideModel[]; warnings: string[]; style: DeckStyle };
type WorkerMessage =
  | { type: "progress"; progress: number; message: string }
  | ({ type: "inspected" } & FileInfo)
  | ({ type: "complete" } & DeckResult)
  | { type: "error"; message: string };

const pptxMime = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const fieldClass = "focus-ring mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800";
const themes: DeckTheme[] = ["Clean blue", "Dark", "Minimal"];

export default function ExcelToPowerpointTool() {
  const fileInput = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [file, setFile] = useState<FileInfo | null>(null);
  const [mode, setMode] = useState<DeckMode>("cards");
  const [theme, setTheme] = useState<DeckTheme>("Clean blue");
  const [includeTitleSlide, setIncludeTitleSlide] = useState(true);
  const [deckTitle, setDeckTitle] = useState("");
  const [deckSubtitle, setDeckSubtitle] = useState("");
  const [titleColumn, setTitleColumn] = useState(0);
  const [subtitleColumn, setSubtitleColumn] = useState(-1);
  const [detailColumns, setDetailColumns] = useState<number[]>([]);
  const [tableColumns, setTableColumns] = useState<number[]>([]);
  const [rowsPerSlide, setRowsPerSlide] = useState(12);
  const [align, setAlign] = useState<TextAlign>("left");
  const [fieldStyle, setFieldStyle] = useState<FieldStyle>("list");
  const [cardsPerSlide, setCardsPerSlide] = useState<CardsPerSlide>(6);
  const [highlightColumn, setHighlightColumn] = useState(-1);
  const [sortByHighlight, setSortByHighlight] = useState(false);
  const [rowLimit, setRowLimit] = useState(0);
  const [includeChart, setIncludeChart] = useState(false);
  const [result, setResult] = useState<DeckResult | null>(null);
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
        const guess = data.guess ?? guessColumns(data.headers);
        setFile(data);
        setDeckTitle(data.sheetName);
        setTitleColumn(guess.titleColumn);
        setSubtitleColumn(guess.subtitleColumn);
        const highlight = data.suggestedHighlight ?? -1;
        setHighlightColumn(highlight);
        setDetailColumns(guess.detailColumns.filter((column) => column !== highlight));
        setTableColumns(data.headers.map((_header, index) => index).slice(0, MAX_TABLE_COLUMNS));
        // Lots of rows: a card grid reads better than one slide per row.
        setMode(data.rowCount > BIG_DECK ? "grid" : "cards");
        setIncludeChart(highlight >= 0 && data.rowCount >= 3);
        setSortByHighlight(false);
        setRowLimit(0);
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
    getWorker().postMessage({ type: "sample", csvText: sampleCsv, fileName: "sample-speakers.csv" });
  }

  const cardLike = mode !== "table";
  const usedRows = file ? (rowLimit > 0 ? Math.min(rowLimit, file.rowCount) : file.rowCount) : 0;
  const chartOn = Boolean(file) && cardLike && includeChart && highlightColumn >= 0 && Boolean(file?.numericColumns.includes(highlightColumn));
  const estimatedSlides = file
    ? (mode === "cards" ? usedRows : mode === "grid" ? Math.ceil(usedRows / cardsPerSlide) : Math.ceil(usedRows / rowsPerSlide)) + (includeTitleSlide ? 1 : 0) + (chartOn ? 1 : 0)
    : 0;
  const selectedFields = cardLike
    ? detailColumns.filter((column) => column !== titleColumn && column !== subtitleColumn && column !== highlightColumn)
    : tableColumns;
  const fieldLimit = cardLike ? MAX_CARD_FIELDS : MAX_TABLE_COLUMNS;
  const gridSlides = Math.ceil(usedRows / 6) + (includeTitleSlide ? 1 : 0) + (chartOn ? 1 : 0);
  const blocker = !file
    ? ""
    : estimatedSlides > MAX_SLIDES
      ? `This would make ${estimatedSlides.toLocaleString()} slides; the limit is ${MAX_SLIDES}. ${mode === "table" ? "Show more rows per slide or use fewer rows." : "Use the card grid or fewer rows."}`
      : selectedFields.length > fieldLimit
        ? `Choose up to ${fieldLimit} ${cardLike ? "detail columns" : "columns"}.`
        : mode === "table" && tableColumns.length === 0
          ? "Choose at least one column for the table."
          : "";

  function build() {
    if (!file || blocker) return;
    start("Starting…");
    const options: DeckOptions = { mode, theme, includeTitleSlide, deckTitle, deckSubtitle, titleColumn, subtitleColumn, detailColumns, tableColumns, rowsPerSlide, align, fieldStyle, cardsPerSlide, highlightColumn, sortByHighlight, rowLimit, includeChart: chartOn };
    getWorker().postMessage({ type: "build", ...options });
  }

  function toggle(list: number[], column: number, setter: (next: number[]) => void) {
    setter(list.includes(column) ? list.filter((item) => item !== column) : [...list, column].sort((a, b) => a - b));
    setResult(null);
  }

  function download() {
    if (!result) return;
    const url = URL.createObjectURL(new Blob([result.pptx], { type: pptxMime }));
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
            <p className="mt-4 text-sm font-bold text-slate-800">Choose a CSV or Excel file</p>
            <p className="mt-1 text-xs text-slate-500">or drag and drop it here</p>
            <p className="mt-3 text-[11px] text-slate-400">.csv or .xlsx · up to 50,000 rows · up to {MAX_SLIDES} slides</p>
            {fileInputElement}
            <Button className="mt-4" onClick={() => fileInput.current?.click()} type="button" variant="secondary">Choose file</Button>
          </div>
          <div className="flex flex-col items-center gap-2 text-center">
            <span className="text-xs text-slate-500">Not ready with a file?</span>
            <Button onClick={useSample} variant="sample"><Sparkles size={15} /> Try with sample data</Button>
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
        <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-800" title={file.fileName}>{file.fileName}</p>
              <p className="mt-1 text-xs text-slate-500">{file.sheetName} · header row {file.headerRow} · {file.rowCount.toLocaleString()} rows</p>
            </div>
            <Button disabled={busy} onClick={() => fileInput.current?.click()} variant="secondary">Choose another file</Button>
            {fileInputElement}
          </div>

          <fieldset className="mt-4">
            <legend className="text-xs font-semibold text-slate-700">Slide layout</legend>
            <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
              {([
                ["cards", "One slide per row", "Speakers, products, candidates", RectangleHorizontal],
                ["grid", "Card grid", "Several rows on each slide", LayoutGrid],
                ["table", "Table slides", "A long table split across slides", Table2],
              ] as const).map(([value, label, hint, Icon]) => (
                <label className={`flex cursor-pointer gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition ${mode === value ? "border-blue-400 bg-blue-50/60 ring-1 ring-blue-200" : "border-slate-200 bg-white hover:border-slate-300"}`} key={value}>
                  <input checked={mode === value} className="sr-only" name="deck-mode" onChange={() => { setMode(value); setResult(null); }} type="radio" />
                  <Icon className={mode === value ? "mt-0.5 shrink-0 text-blue-600" : "mt-0.5 shrink-0 text-slate-400"} size={18} />
                  <span>
                    <span className="font-semibold text-slate-800">{label}</span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {mode === "cards" && usedRows > BIG_DECK && (
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
              <TriangleAlert className="shrink-0" size={15} />
              <span className="min-w-0 flex-1">That&rsquo;s {usedRows.toLocaleString()} slides, one per row. A card grid puts 6 on a slide: {gridSlides.toLocaleString()} slides in all.</span>
              <Button className="min-h-8 px-3 py-1 text-xs" onClick={() => { setMode("grid"); setCardsPerSlide(6); setResult(null); }} variant="secondary"><LayoutGrid size={13} /> Use card grid</Button>
            </div>
          )}

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {cardLike ? (
              <>
                <label className="text-xs font-semibold text-slate-700">
                  Slide heading
                  <select className={fieldClass} onChange={(event) => { setTitleColumn(Number(event.target.value)); setResult(null); }} value={titleColumn}>
                    {file.headers.map((header, index) => <option key={`${header}-${index}`} value={index}>{header}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Second line (optional)
                  <select className={fieldClass} onChange={(event) => { setSubtitleColumn(Number(event.target.value)); setResult(null); }} value={subtitleColumn}>
                    <option value={-1}>None</option>
                    {file.headers.map((header, index) => index !== titleColumn && <option key={`${header}-${index}`} value={index}>{header}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Featured number (optional)
                  <select className={fieldClass} onChange={(event) => { const next = Number(event.target.value); setHighlightColumn(next); if (next < 0) { setSortByHighlight(false); setIncludeChart(false); } setResult(null); }} value={highlightColumn}>
                    <option value={-1}>None</option>
                    {file.numericColumns.filter((index) => index !== titleColumn).map((index) => <option key={index} value={index}>{file.headers[index]}</option>)}
                  </select>
                  <span className="mt-1 block text-[10px] font-normal text-slate-500">Shown big on each card, like a key stat.</span>
                </label>
                {mode === "grid" && (
                  <label className="text-xs font-semibold text-slate-700">
                    Cards per slide
                    <select className={fieldClass} onChange={(event) => { setCardsPerSlide(Number(event.target.value) as CardsPerSlide); setResult(null); }} value={cardsPerSlide}>
                      {CARDS_PER_SLIDE.map((count) => <option key={count} value={count}>{count}</option>)}
                    </select>
                  </label>
                )}
              </>
            ) : (
              <label className="text-xs font-semibold text-slate-700">
                Rows per slide
                <select className={fieldClass} onChange={(event) => { setRowsPerSlide(Number(event.target.value)); setResult(null); }} value={rowsPerSlide}>
                  {[5, 8, 10, 12, 15, 20].map((count) => <option key={count} value={count}>{count}</option>)}
                </select>
              </label>
            )}
            <label className="text-xs font-semibold text-slate-700">
              Theme
              <select className={fieldClass} onChange={(event) => { setTheme(event.target.value as DeckTheme); setResult(null); }} value={theme}>
                {themes.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
          </div>

          {cardLike && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="text-xs font-semibold text-slate-700">
                <span className="block">Text alignment</span>
                <div className="mt-1.5 inline-flex rounded-xl border border-slate-200 bg-white p-1" role="radiogroup" aria-label="Text alignment">
                  {([["left", AlignLeft, "Left"], ["center", AlignCenter, "Centre"], ["right", AlignRight, "Right"]] as const).map(([value, Icon, label]) => (
                    <button aria-checked={align === value} aria-label={label} className={`focus-ring flex h-8 w-10 items-center justify-center rounded-lg transition ${align === value ? "bg-blue-600 text-white" : "text-slate-500 hover:bg-slate-100"}`} key={value} onClick={() => { setAlign(value); setResult(null); }} role="radio" title={label} type="button">
                      <Icon size={16} />
                    </button>
                  ))}
                </div>
              </div>
              <div className="text-xs font-semibold text-slate-700">
                <span className="block">Show details as</span>
                <div className="mt-1.5 inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1" role="radiogroup" aria-label="Show details as">
                  {([["list", "List"], ["boxes", "Boxes"], ["side-by-side", "Side by side"]] as const).map(([value, label]) => (
                    <button aria-checked={fieldStyle === value} className={`focus-ring h-8 rounded-lg px-3 text-xs font-semibold transition ${fieldStyle === value ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"}`} key={value} onClick={() => { setFieldStyle(value); setResult(null); }} role="radio" type="button">
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-700">
              Rows to include
              <select className={fieldClass} onChange={(event) => { setRowLimit(Number(event.target.value)); setResult(null); }} value={rowLimit}>
                <option value={0}>All {file.rowCount.toLocaleString()} rows</option>
                {[10, 20, 50, 100].filter((count) => count < file.rowCount).map((count) => <option key={count} value={count}>{sortByHighlight && cardLike ? "Top" : "First"} {count}</option>)}
              </select>
            </label>
            {cardLike && highlightColumn >= 0 && (
              <div className="space-y-2 pt-5 text-xs font-semibold text-slate-700">
                <label className="flex items-center gap-2">
                  <input checked={sortByHighlight} className="accent-blue-600" onChange={(event) => { setSortByHighlight(event.target.checked); setResult(null); }} type="checkbox" />
                  Highest {file.headers[highlightColumn]} first
                </label>
                <label className="flex items-center gap-2">
                  <input checked={includeChart} className="accent-blue-600" onChange={(event) => { setIncludeChart(event.target.checked); setResult(null); }} type="checkbox" />
                  Add a top-10 chart slide
                </label>
              </div>
            )}
          </div>

          <fieldset className="mt-4">
            <legend className="text-xs font-semibold text-slate-700">
              {cardLike ? `Details on each ${mode === "grid" ? "card" : "slide"} (up to ${MAX_CARD_FIELDS})` : `Table columns (up to ${MAX_TABLE_COLUMNS})`}
            </legend>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {file.headers.map((header, index) => {
                if (cardLike && (index === titleColumn || index === subtitleColumn || index === highlightColumn)) return null;
                const list = cardLike ? detailColumns : tableColumns;
                const checked = list.includes(index);
                return (
                  <label className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${checked ? "border-blue-300 bg-blue-50 text-blue-800" : "border-slate-200 bg-white text-slate-600"}`} key={`${header}-${index}`}>
                    <input checked={checked} className="accent-blue-600" onChange={() => toggle(list, index, cardLike ? setDetailColumns : setTableColumns)} type="checkbox" />
                    {header}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 sm:col-span-2">
              <input checked={includeTitleSlide} className="accent-blue-600" onChange={(event) => { setIncludeTitleSlide(event.target.checked); setResult(null); }} type="checkbox" />
              Start with a title slide
            </label>
            {includeTitleSlide && (
              <>
                <label className="text-xs font-semibold text-slate-700">
                  Deck title
                  <input className={fieldClass} maxLength={120} onChange={(event) => { setDeckTitle(event.target.value); setResult(null); }} value={deckTitle} />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Subtitle (optional)
                  <input className={fieldClass} maxLength={160} onChange={(event) => { setDeckSubtitle(event.target.value); setResult(null); }} placeholder="e.g. Event line-up, March" value={deckSubtitle} />
                </label>
              </>
            )}
            {!includeTitleSlide && mode === "table" && (
              <label className="text-xs font-semibold text-slate-700">
                Heading on each table slide
                <input className={fieldClass} maxLength={120} onChange={(event) => { setDeckTitle(event.target.value); setResult(null); }} value={deckTitle} />
              </label>
            )}
          </div>

          {blocker && <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">{blocker}</p>}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <p className="flex items-center gap-2 text-[11px] text-slate-500">
              <LockKeyhole className="text-emerald-600" size={14} />
              {estimatedSlides.toLocaleString()} {estimatedSlides === 1 ? "slide" : "slides"} · made on this device
            </p>
            <Button disabled={busy || Boolean(blocker)} onClick={build}><Presentation size={16} /> Make slides</Button>
          </div>
        </section>
      )}

      {result && (
        <section aria-live="polite" className="animate-fade-up overflow-hidden rounded-2xl border border-emerald-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-emerald-100 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="shrink-0 text-emerald-600" size={20} />
              <div>
                <p className="text-sm font-bold text-slate-900">Your deck is ready · {result.slideCount.toLocaleString()} {result.slideCount === 1 ? "slide" : "slides"}</p>
                <p className="mt-0.5 text-xs text-slate-600">{result.fileName}</p>
              </div>
            </div>
            <Button className="shrink-0" onClick={download}><Download size={16} /> Download .pptx</Button>
          </div>
          {result.warnings.length > 0 && (
            <ul className="space-y-1 border-b border-amber-100 bg-amber-50/60 px-4 py-3 text-xs text-amber-900 sm:px-5">
              {result.warnings.map((warning) => <li className="flex gap-2" key={warning}><TriangleAlert className="mt-0.5 shrink-0" size={13} />{warning}</li>)}
            </ul>
          )}
          <div className="p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Preview</h3>
              <span className="text-[11px] text-slate-500">First {result.previewSlides.length} of {result.slideCount.toLocaleString()}</span>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {result.previewSlides.map((slide, index) => <SlideThumb key={index} slide={slide} style={result.style} theme={theme} />)}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

const alignClass: Record<TextAlign, string> = { left: "text-left", center: "text-center", right: "text-right" };

/** Miniature of a card's details in the chosen style (matches the .pptx layout). */
function ThumbFields({ fields, style, color, palette, small }: { fields: CardModel["fields"]; style: DeckStyle; color: (hex: string) => string; palette: (typeof THEMES)[DeckTheme]; small?: boolean }) {
  const label = small ? "text-[4px]" : "text-[6px]";
  const value = small ? "text-[5.5px]" : "text-[8px]";
  if (style.fieldStyle === "boxes") {
    const cols = fields.length <= 2 ? fields.length : fields.length <= 4 ? 2 : fields.length <= 6 ? 3 : 4;
    return (
      <div className="mt-1 grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${Math.max(cols, 1)}, minmax(0, 1fr))` }}>
        {fields.map((field) => (
          <div className={`min-w-0 rounded-[3px] px-[3px] py-[2px] ${alignClass[style.align]}`} key={field.label} style={{ background: color(palette.band), border: `0.5px solid ${color(palette.line)}` }}>
            <p className={`truncate font-bold uppercase ${label}`} style={{ color: color(palette.muted) }}>{field.label}</p>
            <p className={`truncate ${value}`} style={{ color: color(palette.text) }}>{field.value}</p>
          </div>
        ))}
      </div>
    );
  }
  if (style.fieldStyle === "side-by-side") {
    return (
      <div className="mt-1">
        {fields.map((field, index) => (
          <div className="flex min-w-0 items-baseline gap-1 py-[1px]" key={field.label} style={{ borderBottom: index < fields.length - 1 ? `0.5px solid ${color(palette.line)}` : undefined }}>
            <span className={`w-[38%] shrink-0 truncate font-bold ${label} ${style.align === "center" ? "text-right" : ""}`} style={{ color: color(palette.muted) }}>{field.label}</span>
            <span className={`min-w-0 flex-1 truncate ${value} ${style.align === "right" ? "text-right" : ""}`} style={{ color: color(palette.text) }}>{field.value}</span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className={`mt-1 grid gap-x-2 gap-y-[2px] ${fields.length > 4 && !small ? "grid-cols-2" : "grid-cols-1"} ${alignClass[style.align]}`}>
      {fields.map((field) => (
        <div className="min-w-0" key={field.label}>
          <p className={`truncate font-bold uppercase ${label}`} style={{ color: color(palette.muted) }}>{field.label}</p>
          <p className={`truncate ${value}`} style={{ color: color(palette.text) }}>{field.value}</p>
        </div>
      ))}
    </div>
  );
}

const GRID_COLUMNS: Record<CardsPerSlide, number> = { 2: 2, 3: 3, 4: 2, 6: 3, 8: 4 };

function SlideThumb({ slide, theme, style }: { slide: SlideModel; theme: DeckTheme; style: DeckStyle }) {
  const palette = THEMES[theme];
  const color = (hex: string) => `#${hex}`;
  const align = alignClass[style.align];
  return (
    <div className="relative aspect-video overflow-hidden rounded-lg border border-slate-200 shadow-sm" style={{ background: color(palette.background) }}>
      {slide.kind === "title" && (
        <div className={`flex h-full flex-col justify-center px-[7%] ${align}`}>
          <p className="truncate text-sm font-bold" style={{ color: color(palette.text) }}>{slide.title}</p>
          {slide.subtitle && <p className="mt-1 truncate text-[10px]" style={{ color: color(palette.muted) }}>{slide.subtitle}</p>}
          <span className="absolute inset-x-0 bottom-0 h-[5%]" style={{ background: color(palette.accent) }} />
        </div>
      )}
      {slide.kind === "card" && (
        <div className={`h-full px-[6%] py-[5%] ${align}`}>
          <span
            className={style.align === "center" ? "absolute inset-x-0 top-0 h-[2%]" : style.align === "right" ? "absolute inset-y-0 right-0 w-[1.2%]" : "absolute inset-y-0 left-0 w-[1.2%]"}
            style={{ background: color(palette.accent) }}
          />
          <p className="truncate text-xs font-bold" style={{ color: color(palette.text) }}>{slide.title}</p>
          {slide.subtitle && <p className="truncate text-[9px]" style={{ color: color(palette.accent) }}>{slide.subtitle}</p>}
          {slide.highlight && (
            <div className="mt-1">
              <p className="truncate text-base font-bold leading-tight" style={{ color: color(palette.accent) }}>{slide.highlight.value}</p>
              <p className="truncate text-[6px] font-bold uppercase" style={{ color: color(palette.muted) }}>{slide.highlight.label}</p>
            </div>
          )}
          <div className={style.align === "center" && style.fieldStyle === "list" && slide.fields.length <= 4 ? "mx-auto w-[60%]" : ""}>
            <ThumbFields color={color} fields={slide.fields.slice(0, 8)} palette={palette} style={style} />
          </div>
        </div>
      )}
      {slide.kind === "grid" && (
        <div className="flex h-full flex-col p-[4%]">
          <div className="flex items-baseline justify-between">
            <p className="truncate text-[9px] font-bold" style={{ color: color(palette.text) }}>{slide.title}</p>
            <span className="text-[6px]" style={{ color: color(palette.muted) }}>{slide.pageLabel}</span>
          </div>
          <div className="mt-1 grid min-h-0 flex-1 gap-[3%]" style={{ gridTemplateColumns: `repeat(${GRID_COLUMNS[slide.perSlide] ?? 3}, minmax(0, 1fr))`, gridAutoRows: "1fr" }}>
            {slide.cards.map((card, index) => (
              <div className={`relative min-w-0 overflow-hidden rounded-[4px] px-[6%] pb-[4%] pt-[6%] ${align}`} key={index} style={{ background: color(palette.band), border: `0.5px solid ${color(palette.line)}` }}>
                <span className="absolute inset-x-[8%] top-0 h-[3px]" style={{ background: color(palette.accent) }} />
                <p className="truncate text-[7px] font-bold" style={{ color: color(palette.text) }}>{card.title}</p>
                {card.subtitle && <p className="truncate text-[5px]" style={{ color: color(palette.accent) }}>{card.subtitle}</p>}
                {card.highlight && <p className="truncate text-[9px] font-bold leading-tight" style={{ color: color(palette.accent) }}>{card.highlight.value}</p>}
                <ThumbFields color={color} fields={card.fields} palette={palette} small style={style} />
              </div>
            ))}
          </div>
        </div>
      )}
      {slide.kind === "chart" && (
        <div className="flex h-full flex-col p-[4%]">
          <p className={`truncate text-[10px] font-bold ${align}`} style={{ color: color(palette.text) }}>{slide.title}</p>
          <div className="mt-1.5 flex min-h-0 flex-1 flex-col justify-between">
            {slide.labels.map((label, index) => {
              const max = Math.max(...slide.values, 1);
              return (
                <div className="flex items-center gap-1" key={index}>
                  <span className="w-[22%] truncate text-right text-[5px]" style={{ color: color(palette.text) }}>{label}</span>
                  <span className="h-[5px] rounded-r-sm" style={{ width: `${Math.max(2, (slide.values[index] / max) * 68)}%`, background: color(palette.accent) }} />
                  <span className="text-[5px]" style={{ color: color(palette.muted) }}>{slide.values[index].toLocaleString()}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {slide.kind === "table" && (
        <div className="h-full p-[4%]">
          <div className="flex items-baseline justify-between">
            <p className="truncate text-[10px] font-bold" style={{ color: color(palette.text) }}>{slide.title}</p>
            <span className="text-[7px]" style={{ color: color(palette.muted) }}>{slide.pageLabel}</span>
          </div>
          <table className="mt-1.5 w-full table-fixed border-collapse text-[6px]">
            <thead><tr>{slide.headers.map((header, index) => <th className="truncate px-0.5 py-0.5 text-left" key={index} style={{ background: color(palette.accent), color: color(palette.tableHeaderText) }}>{header}</th>)}</tr></thead>
            <tbody>
              {slide.rows.slice(0, 10).map((row, rowIndex) => (
                <tr key={rowIndex} style={{ background: color(rowIndex % 2 ? palette.band : palette.background) }}>
                  {row.map((cell, cellIndex) => <td className="truncate px-0.5 py-[1px]" key={cellIndex} style={{ color: color(palette.text) }}>{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
