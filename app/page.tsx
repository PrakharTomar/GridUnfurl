import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Download, Eye, ShieldCheck, Sparkles, Upload } from "lucide-react";
import { HomeToolSearch } from "@/components/home-tool-search";
import { ToolIcon } from "@/components/tool-icon";
import { ToolRow } from "@/components/tool-row";
import { buttonProps } from "@/components/ui/button";
import { populatedCategories, tools } from "@/tools/registry";

const HERO_SLUGS = ["list-matcher", "instant-dashboard", "html-mail-merge"] as const;

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

export default function HomePage() {
  const heroes = HERO_SLUGS.map((slug) => tools.find((tool) => tool.slug === slug)).filter((tool): tool is (typeof tools)[number] => Boolean(tool));
  const others = tools.filter((tool) => !HERO_SLUGS.includes(tool.slug as (typeof HERO_SLUGS)[number]));

  return (
    <div className="mx-auto max-w-6xl">
      {/* Hero */}
      <section className="grid gap-10 pb-14 pt-4 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:pb-20 lg:pt-10">
        <div>
          <span className="inline-flex h-7 items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 text-xs font-medium text-emerald-700">
            <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" /></span>
            Free · no sign-up · files never leave your device
          </span>
          <h1 className="mt-6 max-w-2xl text-[40px] font-bold leading-[1.05] tracking-[-0.045em] text-slate-950 sm:text-6xl lg:text-[64px]">
            Spreadsheet chores, <span className="bg-gradient-to-r from-blue-600 to-indigo-500 bg-clip-text text-transparent">done in a click.</span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-slate-600 sm:text-lg">
            Match lists, clean data, build dashboards and send mail merges, right in your browser.
          </p>
          <HomeToolSearch />
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link {...buttonProps("primary", "h-12 w-full px-6 text-[15px] sm:w-auto")} href="/tools/list-matcher">Try the List Matcher <ArrowRight size={17} /></Link>
            <Link {...buttonProps("secondary", "h-12 w-full px-6 text-[15px] sm:w-auto")} href="#tools">See all {tools.length} tools</Link>
          </div>
        </div>
        <HeroVisual />
      </section>

      {/* Hero tools */}
      <section aria-labelledby="start-here" className="pb-14">
        <p className="eyebrow">Start here</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl" id="start-here">Three tools people come back for</h2>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {heroes.map((tool, index) => (
            <Link
              className="panel group animate-fade-up flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-600/10"
              href={`/tools/${tool.slug}`}
              key={tool.slug}
              style={delay(index * 90)}
            >
              <div className="relative h-40 overflow-hidden border-b border-slate-100 bg-gradient-to-br from-blue-50 via-white to-indigo-50">
                {tool.slug === "list-matcher" && <MatcherPreview />}
                {tool.slug === "instant-dashboard" && <DashboardPreview />}
                {tool.slug === "html-mail-merge" && <MailPreview />}
              </div>
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white"><ToolIcon size={17} slug={tool.slug} /></span>
                  <h3 className="text-base font-bold text-slate-900">{tool.title}</h3>
                </div>
                <p className="mt-3 flex-1 text-sm leading-6 text-slate-600">{tool.oneLineResult}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700">
                  Open {tool.title.split(" for ")[0]} <ArrowRight className="transition duration-200 group-hover:translate-x-1" size={15} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Everything else */}
      <section aria-labelledby="more-tools" className="scroll-mt-6 border-t border-slate-200 pt-12 pb-14" id="tools">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">More tools</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900" id="more-tools">Small jobs, done properly</h2>
          </div>
          <span className="text-xs text-slate-500">{tools.length} tools · all free</span>
        </div>
        <div className="mt-6 grid gap-8 lg:grid-cols-2">
          {populatedCategories.map((category) => {
            const list = others.filter((tool) => tool.category === category.slug);
            if (list.length === 0) return null;
            return (
              <div key={category.slug}>
                <div className="flex items-center justify-between px-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">{category.label}</h3>
                  <Link className="text-xs font-semibold text-blue-700 hover:underline" href={`/category/${category.slug}`}>View all</Link>
                </div>
                <div className="mt-2 space-y-1">{list.map((tool, index) => <ToolRow index={index} key={tool.slug} tool={tool} />)}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* How it works */}
      <section className="panel overflow-hidden p-6 sm:p-10">
        <div className="text-center">
          <p className="eyebrow">How it works</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">Your file never leaves your computer</h2>
        </div>
        <ol className="relative mx-auto mt-10 grid max-w-4xl gap-8 sm:grid-cols-3">
          <span aria-hidden="true" className="absolute left-[16%] right-[16%] top-7 hidden border-t-2 border-dashed border-blue-100 sm:block" />
          {[
            [<Upload key="u" size={22} />, "Drop your file", "Excel or CSV. It's read by your browser, not uploaded."],
            [<Eye key="e" size={22} />, "Check the preview", "See exactly what changes before you save anything."],
            [<Download key="d" size={22} />, "Download", "A new file. Your original stays as it was."],
          ].map(([icon, title, body], index) => (
            <li className="relative text-center" key={String(title)}>
              <span className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/25">
                {icon as ReactNode}
                <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px] font-bold text-blue-700 ring-2 ring-blue-100">{index + 1}</span>
              </span>
              <h3 className="mt-4 text-sm font-bold text-slate-900">{title as string}</h3>
              <p className="mx-auto mt-1 max-w-[220px] text-xs leading-5 text-slate-500">{body as string}</p>
            </li>
          ))}
        </ol>
        <div className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-slate-600">
          {["No sign-up", "No uploads", "Free to use", "Works on any computer"].map((item) => <span className="flex items-center gap-1.5" key={item}><Check className="text-emerald-600" size={14} />{item}</span>)}
        </div>
      </section>

      {/* Request */}
      <section className="relative my-10 overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-600 p-7 text-white sm:p-10">
        <div aria-hidden="true" className="float-slow absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10" />
        <div aria-hidden="true" className="float-slow absolute -bottom-16 right-24 h-40 w-40 rounded-full bg-white/10" style={delay(1500)} />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-100"><Sparkles size={15} /> Have an idea?</p>
            <h2 className="mt-2 text-2xl font-bold">Tell us what eats your week.</h2>
            <p className="mt-1 text-sm text-blue-100">We build the most requested automations next.</p>
          </div>
          <Link {...buttonProps("light", "h-12 shrink-0 px-6")} href="/request">Request an automation <ArrowUpRight size={16} /></Link>
        </div>
      </section>
    </div>
  );
}

function HeroVisual() {
  const bars = [42, 68, 55, 84, 63, 92];
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div className="absolute -inset-6 rounded-[36px] bg-gradient-to-br from-blue-200/50 via-indigo-100/40 to-emerald-100/50 blur-2xl" />
      <div className="relative rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-900/5">
        <div className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-300" /><span className="h-2.5 w-2.5 rounded-full bg-amber-300" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-300" /><span className="ml-auto text-[10px] text-slate-400">sales-2026.xlsx</span></div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[["Orders", "1,284"], ["Revenue", "₹42.6 L"], ["Customers", "318"]].map(([label, value], index) => (
            <div className="animate-fade-up rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5" key={label} style={delay(200 + index * 120)}>
              <p className="text-base font-bold tabular-nums text-slate-900">{value}</p>
              <p className="text-[10px] text-slate-500">{label}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-xl border border-slate-100 p-3">
          <p className="text-[11px] font-semibold text-slate-700">Revenue by month</p>
          <div className="mt-3 flex h-28 items-end gap-2">
            {bars.map((height, index) => (
              <span className="grow-up flex-1 rounded-t-md bg-gradient-to-t from-blue-600 to-blue-400" key={index} style={{ height: `${height}%`, ...delay(400 + index * 90) }} />
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-[9px] text-slate-400">{["Jan", "Feb", "Mar", "Apr", "May", "Jun"].map((month) => <span key={month}>{month}</span>)}</div>
        </div>
      </div>
      <div className="float-slow absolute -left-6 top-[46%] hidden rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lg sm:block" style={delay(300)}>
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700"><Check size={13} /> Asha Rao ↔ A. Rao</p>
        <p className="text-[10px] text-slate-500">Matched · 96%</p>
      </div>
      <div className="float-slow absolute -bottom-5 -right-3 hidden rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lg sm:block" style={delay(1800)}>
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-800"><ShieldCheck className="text-emerald-600" size={13} /> 0 files uploaded</p>
        <p className="text-[10px] text-slate-500">Everything ran on this device</p>
      </div>
    </div>
  );
}

function MatcherPreview() {
  const rows = [["Asha Rao", "A. Rao", "Matched"], ["ravi kumar", "Ravi Kumar", "Matched"], ["Meera I.", "Meera Iyer", "Check"]];
  return (
    <div className="absolute inset-0 flex items-center justify-center p-5">
      <div className="w-full space-y-1.5">
        {rows.map(([left, right, result], index) => (
          <div className="animate-fade-up flex items-center gap-2 text-[11px]" key={left} style={delay(150 + index * 150)}>
            <span className="flex-1 truncate rounded-md bg-white px-2 py-1.5 text-slate-700 shadow-sm ring-1 ring-slate-200">{left}</span>
            <ArrowRight className="shrink-0 text-blue-400 transition group-hover:translate-x-0.5" size={13} />
            <span className="flex-1 truncate rounded-md bg-white px-2 py-1.5 text-slate-700 shadow-sm ring-1 ring-slate-200">{right}</span>
            <span className={`w-16 shrink-0 rounded-md px-1.5 py-1.5 text-center font-semibold ${result === "Matched" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{result}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DashboardPreview() {
  const bars = [35, 60, 48, 80, 66, 92, 74];
  return (
    <div className="absolute inset-0 flex items-end gap-1.5 px-6 pb-5 pt-10">
      <span className="absolute left-5 top-4 rounded-md bg-white px-2 py-1 text-[11px] font-bold text-slate-800 shadow-sm ring-1 ring-slate-200">₹42.6 L <span className="font-medium text-emerald-600">↑ 18%</span></span>
      {bars.map((height, index) => (
        <span className="grow-up flex-1 rounded-t-md bg-gradient-to-t from-blue-600 to-indigo-400 transition-all duration-300 group-hover:opacity-90" key={index} style={{ height: `${height}%`, ...delay(index * 70) }} />
      ))}
    </div>
  );
}

function MailPreview() {
  return (
    <div className="absolute inset-0 flex items-center justify-center p-5">
      <div className="w-full rounded-xl bg-white p-3 text-[11px] shadow-sm ring-1 ring-slate-200">
        <p className="text-slate-500">To: <span className="text-slate-700">asha@example.com</span></p>
        <p className="mt-2 text-slate-800">
          Dear <span className="relative inline-block">
            <span className="rounded bg-blue-100 px-1 font-semibold text-blue-700 transition duration-300 group-hover:opacity-0">{"{{First name}}"}</span>
            <span className="absolute inset-0 rounded bg-emerald-50 px-1 font-semibold text-emerald-700 opacity-0 transition duration-300 group-hover:opacity-100">Asha</span>
          </span>,
        </p>
        <p className="mt-1 text-slate-500">You&rsquo;re invited to Demo Day…</p>
        <p className="mt-2 inline-flex rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">× 120 personalised emails</p>
      </div>
    </div>
  );
}
