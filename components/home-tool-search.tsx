"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ToolIcon } from "@/components/tool-icon";
import { tools } from "@/tools/registry";

export function HomeToolSearch() {
  const [query, setQuery] = useState("");
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return tools.filter((tool) =>
      [tool.title, tool.description, ...tool.keywords].some((value) => value.toLowerCase().includes(needle)),
    );
  }, [query]);

  return (
    <div className="relative mt-6 max-w-lg">
      <label className="sr-only" htmlFor="home-tool-search">Search tools</label>
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-100">
        <Search className="ml-2 shrink-0 text-slate-400" size={18} />
        <Input
          autoComplete="off"
          className="bare h-11 border-0 bg-transparent px-1 text-[15px] shadow-none"
          id="home-tool-search"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="What would you like to get done?"
          type="search"
          value={query}
        />
        <kbd className="mr-1 hidden shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-500 sm:block">Type to search</kbd>
      </div>
      {query.trim() && (
        <div className="animate-fade-up absolute left-0 right-0 top-[calc(100%+8px)] z-10 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          {matches.length > 0 ? matches.map((tool) => (
            <Link className="group flex items-center gap-3 rounded-lg px-3 py-2.5 transition hover:bg-blue-50/60" href={`/tools/${tool.slug}`} key={tool.slug}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 transition group-hover:bg-blue-600 group-hover:text-white"><ToolIcon size={17} slug={tool.slug} /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-800">{tool.title}</span><span className="mt-1 block text-xs text-slate-500">{tool.oneLineResult}</span></span>
              <ArrowUpRight className="shrink-0 text-slate-300 transition group-hover:text-blue-600" size={16} />
            </Link>
          )) : <p className="px-3 py-4 text-sm text-slate-500">No matching tools yet. Try another search.</p>}
        </div>
      )}
    </div>
  );
}
