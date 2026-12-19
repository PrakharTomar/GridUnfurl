import * as pdfjsLib from "pdfjs-dist";
import { processFile, type ConversionRequest, type ConversionResult } from "./process";

type Response =
  | { type: "progress"; progress: number; message: string }
  | ({ type: "complete" } & ConversionResult)
  | { type: "error"; message: string };

type WorkerContext = {
  onmessage: ((event: MessageEvent<ConversionRequest>) => void) | null;
  postMessage(message: Response, transfer?: Transferable[]): void;
};

const workerContext = globalThis as unknown as WorkerContext;
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

function postProgress(progress: number, message: string): void {
  workerContext.postMessage({ type: "progress", progress, message });
}

workerContext.onmessage = async ({ data }) => {
  // pdf.js uses this same channel internally; ignore anything that isn't our request.
  if (data?.type !== "sample" && data?.type !== "convert") return;
  try {
    if (data.type === "sample") postProgress(5, "Creating a sample PDF…");
    const result = await processFile(data, postProgress);
    postProgress(100, "Your Excel workbook is ready.");
    workerContext.postMessage({ type: "complete", ...result }, [result.workbook]);
  } catch (error) {
    workerContext.postMessage({
      type: "error",
      message: error instanceof Error
        ? error.message
        : "We couldn't convert this file. Check its format and try again.",
    });
  }
};
