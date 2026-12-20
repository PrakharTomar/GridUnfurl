"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  ChevronDown,
  Command,
  FileSpreadsheet,
  LayoutGrid,
  Menu,
  Search,
  Sparkles,
  X,
  BookOpen,
} from "lucide-react";
import { populatedCategories, tools } from "@/tools/registry";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InteractionPolish } from "@/components/interaction-polish";
import { SiteFooter } from "@/components/site-footer";
import { ToolIcon } from "@/components/tool-icon";

export function SiteShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMac, setIsMac] = useState(false);
  const [isPhone, setIsPhone] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => {
      setIsPhone(query.matches);
      if (!query.matches) setMobileOpen(false);
    };
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const pathname = usePathname();

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform));
  }, []);

  // Close the phone menu after navigating.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // While the phone menu is open: Escape closes it and the page behind doesn't scroll.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setMobileOpen(false); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  return (
    <div className="page-shell flex min-h-screen flex-col md:flex-row">
      {/* Phone: dim the page behind the open menu; tap to close. */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-10 bg-slate-950/25 backdrop-blur-[2px] transition-opacity duration-300 md:hidden ${mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={() => setMobileOpen(false)}
      />
      <aside className="sidebar sticky top-0 z-20 md:fixed md:inset-y-0 md:left-0">
        <div className="relative z-10 flex items-center justify-between bg-white px-4 py-3 md:bg-transparent md:px-5 md:py-5">
          <Link className="focus-ring flex items-center gap-2.5 rounded-lg" href="/" onClick={() => setMobileOpen(false)}>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
              <FileSpreadsheet size={19} strokeWidth={2.2} />
            </span>
            <span className="text-[17px] font-bold tracking-tight text-slate-900">
              Grid<span className="text-blue-600">Unfurl</span>
            </span>
          </Link>
          <button
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
            className="focus-ring relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 active:bg-slate-200 md:hidden"
            onClick={() => setMobileOpen((open) => !open)}
            type="button"
          >
            <Menu className={`absolute transition-all duration-300 ${mobileOpen ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100"}`} size={20} />
            <X className={`absolute transition-all duration-300 ${mobileOpen ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0"}`} size={20} />
          </button>
        </div>
        <div
          className={`mobile-menu absolute inset-x-0 top-full max-h-[calc(100dvh-64px)] overflow-y-auto overscroll-contain rounded-b-2xl border-b border-slate-200 bg-white px-3 pb-5 pt-1 shadow-xl shadow-slate-900/10 md:static md:max-h-none md:overflow-visible md:rounded-none md:border-0 md:px-4 md:pb-4 md:pt-0 md:shadow-none ${mobileOpen ? "is-open" : ""}`}
          inert={isPhone && !mobileOpen ? true : undefined}
        >
          <SearchLauncher isMac={isMac} />
          <nav aria-label="Main navigation" className="mt-5 space-y-1">
            <NavLink href="/" label="All tools" icon={<LayoutGrid size={17} />} active={pathname === "/"} onClick={() => setMobileOpen(false)} />
            <NavLink href="/guides" label="Guides" icon={<BookOpen size={17} />} active={pathname.startsWith("/guides")} onClick={() => setMobileOpen(false)} />
            <p className="px-3 pb-1 pt-5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Browse categories</p>
            {populatedCategories.map((category) => (
              <NavLink
                key={category.slug}
                href={`/category/${category.slug}`}
                label={category.label}
                active={pathname === `/category/${category.slug}`}
                onClick={() => setMobileOpen(false)}
              />
            ))}
          </nav>
          <div className="mt-6 border-t border-slate-100 pt-4">
            <Link
              href="/request"
              onClick={() => setMobileOpen(false)}
              className="focus-ring flex items-start justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50 px-3.5 py-3 text-blue-800 transition-colors hover:bg-blue-100"
            >
              <span className="flex items-start gap-2.5">
                <Sparkles className="mt-0.5 shrink-0" size={16} />
                <span>
                  <span className="block text-xs font-bold">Request an automation</span>
                  <span className="mt-0.5 block text-[11px] leading-4 text-blue-700">Tell us what would save you time</span>
                </span>
              </span>
              <ArrowUpRight className="mt-0.5 shrink-0" size={14} />
            </Link>
          </div>
          <div className="mt-6 border-t border-slate-100 pt-4">
            <p className="px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">GridUnfurl</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 px-3 text-xs text-slate-500">
              <Link className="hover:text-slate-900" href="/about" onClick={() => setMobileOpen(false)}>About</Link>
              <Link className="hover:text-slate-900" href="/privacy" onClick={() => setMobileOpen(false)}>Privacy</Link>
              <Link className="hover:text-slate-900" href="/terms" onClick={() => setMobileOpen(false)}>Terms</Link>
            </div>
          </div>
        </div>
      </aside>
      <div className="main-content md:ml-[260px]">
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-8 sm:py-9 lg:px-12">
          <div className="animate-fade-up" key={pathname}>{children}</div>
        </main>
        <InteractionPolish />
        <SiteFooter />
      </div>
    </div>
  );
}

function SearchLauncher({ isMac }: { isMac: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
      if (event.key === "Escape") setOpen(false);
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return tools;
    return tools.filter((tool) =>
      [tool.title, tool.description, ...tool.keywords].some((value) => value.toLowerCase().includes(needle)),
    );
  }, [query]);

  function openTool(slug: string) {
    setOpen(false);
    setQuery("");
    router.push(`/tools/${slug}`);
  }

  return (
    <>
      <button
        className="focus-ring flex h-10 w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs text-slate-500 transition hover:border-slate-300 hover:bg-white"
        onClick={() => setOpen(true)}
      >
        <Search size={15} />
        <span className="flex-1">Search tools</span>
        <kbd className="flex items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px]">{isMac ? <><Command size={10} />K</> : "Ctrl K"}</kbd>
      </button>
      {open && (
        <div
          className="animate-fade-up fixed inset-0 z-50 flex items-start justify-center bg-slate-950/30 px-4 pt-[12vh] backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section aria-label="Search tools" aria-modal="true" className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl ring-1 ring-black/5" role="dialog">
            <div className="flex items-center gap-3 border-b border-slate-100 px-4">
              <Search className="text-slate-400" size={18} />
              <Input
                autoFocus
                aria-label="Search for a tool"
                className="bare h-14 border-0 bg-transparent px-0 text-[15px] shadow-none"
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && matches[0]) openTool(matches[0].slug);
                }}
                placeholder="What would you like to get done?"
                value={query}
              />
              <button aria-label="Close search" className="focus-ring rounded-md p-1 text-slate-400 hover:bg-slate-100" onClick={() => setOpen(false)}><X size={17} /></button>
            </div>
            <div className="max-h-[55vh] overflow-y-auto p-2">
              <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">{query ? "Matching tools" : "Available tools"}</p>
              {matches.map((tool) => (
                <button key={tool.slug} className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-blue-50/60" onClick={() => openTool(tool.slug)}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 transition group-hover:bg-blue-600 group-hover:text-white"><ToolIcon size={17} slug={tool.slug} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-800">{tool.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500">{tool.oneLineResult}</span>
                  </span>
                  <ChevronDown className="-rotate-90 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-600" size={15} />
                </button>
              ))}
              {matches.length === 0 && <p className="px-3 py-8 text-center text-sm text-slate-500">No tools found. Try a different search.</p>}
            </div>
            <div className="border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-400">Press <kbd className="rounded border border-slate-200 px-1 py-0.5">Enter</kbd> to open the first result · <kbd className="rounded border border-slate-200 px-1 py-0.5">Esc</kbd> to close</div>
          </section>
        </div>
      )}
    </>
  );
}

function NavLink({ href, label, icon, active, onClick }: { href: string; label: string; icon?: React.ReactNode; active: boolean; onClick: () => void }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`focus-ring flex min-h-10 items-center gap-3 rounded-xl px-3 text-[13px] transition ${
        active ? "bg-blue-50 font-semibold text-blue-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
      }`}
    >
      {icon ?? <span className={`ml-1.5 h-1.5 w-1.5 rounded-full ${active ? "bg-blue-600" : "bg-slate-300"}`} />}
      {label}
    </Link>
  );
}
