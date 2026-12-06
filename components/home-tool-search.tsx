"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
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
          className="h-10 border-0 px-1 shadow-none focus-visible:outline-0 focus-visible:ring-0"
          id="home-tool-search"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="What would you like to get done?"
          type="search"
          value={query}
        />
        <span className="hidden shrink-0 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white sm:block">Search</span>
      </div>
      {query.trim() && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-10 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          {matches.length > 0 ? matches.map((tool) => (
            <Link className="flex items-center justify-between gap-3 rounded-lg px-3 py-3 hover:bg-slate-50" href={`/tools/${tool.slug}`} key={tool.slug}>
              <span><span className="block text-sm font-semibold text-slate-800">{tool.title}</span><span className="mt-1 block text-xs text-slate-500">{tool.oneLineResult}</span></span>
              <ArrowUpRight className="shrink-0 text-slate-400" size={16} />
            </Link>
          )) : <p className="px-3 py-4 text-sm text-slate-500">No matching tools yet. Try another search.</p>}
        </div>
      )}
    </div>
  );
}
