import Link from "next/link";
import { ArrowRight, FileSpreadsheet } from "lucide-react";
import type { ToolMetadata } from "@/tools/registry";

export function ToolCard({ tool }: { tool: ToolMetadata }) {
  return (
    <Link href={`/tools/${tool.slug}`} className="panel group block p-5 transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <FileSpreadsheet size={19} />
        </span>
        <ArrowRight className="mt-1 text-slate-300 transition group-hover:translate-x-1 group-hover:text-blue-600" size={17} />
      </div>
      <h3 className="mt-4 text-sm font-bold text-slate-900">{tool.title}</h3>
      <p className="mt-1.5 text-xs leading-5 text-slate-500">{tool.oneLineResult}</p>
      <span className="mt-4 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">Free · runs in your browser</span>
    </Link>
  );
}
