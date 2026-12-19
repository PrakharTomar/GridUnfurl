import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import { ToolIcon } from "@/components/tool-icon";
import type { ToolMetadata } from "@/tools/registry";

export function ToolCard({ tool, index = 0 }: { tool: ToolMetadata; index?: number }) {
  const inSheets = tool.delivery === "sheets-template";
  return (
    <Link
      className="panel group animate-fade-up relative block p-4 transition duration-200 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-600/5 active:translate-y-0 active:scale-[0.99] sm:p-5"
      href={`/tools/${tool.slug}`}
      style={{ "--delay": `${Math.min(index, 8) * 50}ms` } as CSSProperties}
    >
      <ArrowRight className="absolute right-4 top-4 text-slate-300 transition duration-200 group-hover:translate-x-1 group-hover:text-blue-600 sm:right-5 sm:top-5" size={17} />
      <div className="flex items-start gap-3 pr-6 sm:block sm:pr-0">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition duration-200 group-hover:scale-105 group-hover:bg-blue-600 group-hover:text-white">
          <ToolIcon slug={tool.slug} />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 sm:mt-4">{tool.title}</h3>
          <p className="mt-1 text-xs leading-5 text-slate-500 sm:mt-1.5">{tool.oneLineResult}</p>
          <span className={`mt-3 inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold sm:mt-4 ${inSheets ? "bg-blue-50 text-blue-700" : "bg-emerald-50 text-emerald-700"}`}>
            {inSheets ? "Free · runs in your Google account" : "Free · runs in your browser"}
          </span>
        </div>
      </div>
    </Link>
  );
}
