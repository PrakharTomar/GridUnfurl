import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import { ToolIcon } from "@/components/tool-icon";
import type { ToolMetadata } from "@/tools/registry";

/** Compact one-line tool entry for "More tools" lists. */
export function ToolRow({ tool, index = 0 }: { tool: ToolMetadata; index?: number }) {
  return (
    <Link
      className="group animate-fade-up flex min-w-0 items-center gap-3 rounded-xl border border-transparent px-3 py-3 transition duration-200 hover:border-slate-200 hover:bg-white hover:shadow-sm active:scale-[0.99]"
      href={`/tools/${tool.slug}`}
      style={{ "--delay": `${Math.min(index, 10) * 40}ms` } as CSSProperties}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600 shadow-sm ring-1 ring-slate-200 transition duration-200 group-hover:bg-blue-600 group-hover:text-white group-hover:ring-blue-600">
        <ToolIcon size={18} slug={tool.slug} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          {tool.title}
          {tool.delivery === "sheets-template" && <span className="shrink-0 whitespace-nowrap rounded-full bg-blue-50 px-1.5 py-0.5 text-[9px] font-semibold text-blue-700">Google Sheets</span>}
        </span>
        <span className="mt-0.5 line-clamp-2 block text-xs leading-[1.45] text-slate-500 sm:line-clamp-1">{tool.oneLineResult}</span>
      </span>
      <ArrowRight className="shrink-0 text-slate-300 transition duration-200 group-hover:translate-x-1 group-hover:text-blue-600" size={16} />
    </Link>
  );
}
