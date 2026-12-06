import { analyzeCsv, createXlsx } from "./logic";

type WorkerRequest = { csvText: string };
type WorkerProgress = { type: "progress"; progress: number; message: string };
type WorkerResult =
  | WorkerProgress
  | { type: "complete"; headers: string[]; rows: string[][]; rowCount: number; workbook: ArrayBuffer }
  | { type: "error"; message: string };

type WorkerContext = {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(message: WorkerResult, transfer?: Transferable[]): void;
};

const workerContext = globalThis as unknown as WorkerContext;

workerContext.onmessage = async ({ data }) => {
  try {
    workerContext.postMessage({ type: "progress", progress: 10, message: "Reading your CSV…" });
    const analysis = analyzeCsv(data.csvText);
    workerContext.postMessage({ type: "progress", progress: 45, message: "Preparing your preview…" });
    workerContext.postMessage({ type: "progress", progress: 75, message: "Building your Excel file…" });
    const workbookBytes = await createXlsx(analysis);
    const preview: WorkerResult = {
      type: "complete",
      headers: analysis.headers,
      rows: analysis.rows.slice(0, 10),
      rowCount: analysis.rowCount,
      workbook: workbookBytes,
    };
    workerContext.postMessage({ type: "progress", progress: 100, message: "Your preview is ready." });
    workerContext.postMessage(preview, [workbookBytes]);
  } catch (error) {
    workerContext.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : "Something went wrong while reading this CSV.",
    });
  }
};
