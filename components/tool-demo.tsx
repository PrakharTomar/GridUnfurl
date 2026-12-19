import type { CSSProperties, ReactNode } from "react";
import { ArrowRight } from "lucide-react";

/**
 * Short looping preview of what a tool does: the "before" file is scanned,
 * then the result builds in. Pure CSS, synthetic data only.
 */

type Cell = string | { v: string; mark?: "add" | "fix" | "warn" | "drop" };
type Table = { file: string; head: string[]; rows: Cell[][] };
type After = { kind: "table"; table: Table } | { kind: "custom"; file: string; render: () => ReactNode };
type Demo = { before: Table; after: After; caption: string };

const MARK: Record<string, string> = { add: "#dcfce7", fix: "#dbeafe", warn: "#fef3c7", drop: "#fee2e2" };
const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

const demos: Record<string, Demo> = {
  "list-matcher": {
    caption: "Two lists matched, even with different spellings",
    before: { file: "your-list.xlsx", head: ["Name", "Phone"], rows: [["Asha Rao", "98100 22113"], ["ravi kumar", "+91 99880 41200"], ["Meera I.", "—"]] },
    after: { kind: "table", table: { file: "matched.xlsx", head: ["Name", "Matched to", "Result"], rows: [["Asha Rao", "A. Rao", { v: "Matched", mark: "add" }], ["ravi kumar", "Ravi Kumar", { v: "Matched", mark: "add" }], ["Meera I.", "Meera Iyer", { v: "Possible", mark: "warn" }]] } },
  },
  "data-cleaner": {
    caption: "Spaces, capitals and phone formats tidied",
    before: { file: "contacts.csv", head: ["Name", "Phone"], rows: [["  asha RAO ", "9810022113"], ["RAVI kumar", "099880-41200"], ["meera  iyer", "+91 98 7012 3456"]] },
    after: { kind: "table", table: { file: "contacts-clean.xlsx", head: ["Name", "Phone"], rows: [[{ v: "Asha Rao", mark: "fix" }, { v: "+91 98100 22113", mark: "fix" }], [{ v: "Ravi Kumar", mark: "fix" }, { v: "+91 99880 41200", mark: "fix" }], [{ v: "Meera Iyer", mark: "fix" }, { v: "+91 98701 23456", mark: "fix" }]] } },
  },
  "duplicate-finder": {
    caption: "Repeated rows found and removed",
    before: { file: "leads.xlsx", head: ["Name", "Email"], rows: [["Asha Rao", "asha@mail.com"], ["Asha Rao", "ASHA@mail.com"], ["Ravi Kumar", "ravi@mail.com"]] },
    after: { kind: "table", table: { file: "leads-unique.xlsx", head: ["Name", "Email", "Status"], rows: [["Asha Rao", "asha@mail.com", { v: "Kept", mark: "add" }], ["Asha Rao", "ASHA@mail.com", { v: "Duplicate", mark: "drop" }], ["Ravi Kumar", "ravi@mail.com", { v: "Kept", mark: "add" }]] } },
  },
  "column-splitter": {
    caption: "One column split into many",
    before: { file: "people.csv", head: ["Full name"], rows: [["Asha Rao"], ["Ravi Kumar"], ["Meera Iyer"]] },
    after: { kind: "table", table: { file: "people-split.xlsx", head: ["First", "Last"], rows: [[{ v: "Asha", mark: "fix" }, { v: "Rao", mark: "fix" }], [{ v: "Ravi", mark: "fix" }, { v: "Kumar", mark: "fix" }], [{ v: "Meera", mark: "fix" }, { v: "Iyer", mark: "fix" }]] } },
  },
  "sheet-merger": {
    caption: "Two sheets joined on a shared column",
    before: { file: "orders.csv + customers.csv", head: ["Order", "Cust ID"], rows: [["#1041", "C-07"], ["#1042", "C-12"], ["#1043", "C-07"]] },
    after: { kind: "table", table: { file: "merged.xlsx", head: ["Order", "Cust ID", "Customer"], rows: [["#1041", "C-07", { v: "Asha Rao", mark: "add" }], ["#1042", "C-12", { v: "Ravi Kumar", mark: "add" }], ["#1043", "C-07", { v: "Asha Rao", mark: "add" }]] } },
  },
  "excel-formatter": {
    caption: "Plain sheet turned into a tidy, readable table",
    before: { file: "report.csv", head: ["region", "sales"], rows: [["north", "125000"], ["south", "98000.5"], ["west", "143200"]] },
    after: { kind: "table", table: { file: "report-formatted.xlsx", head: ["Region", "Sales"], rows: [["North", { v: "₹1,25,000", mark: "fix" }], ["South", { v: "₹98,001", mark: "fix" }], ["West", { v: "₹1,43,200", mark: "fix" }]] } },
  },
  "pdf-table-to-excel": {
    caption: "Table inside a PDF pulled into Excel",
    before: { file: "invoice.pdf", head: ["Item  Qty  Rate"], rows: [["Cables   4   250"], ["Router   1   2,400"], ["Switch   2   1,150"]] },
    after: { kind: "table", table: { file: "invoice.xlsx", head: ["Item", "Qty", "Rate"], rows: [["Cables", { v: "4", mark: "add" }, { v: "250", mark: "add" }], ["Router", { v: "1", mark: "add" }, { v: "2,400", mark: "add" }], ["Switch", { v: "2", mark: "add" }, { v: "1,150", mark: "add" }]] } },
  },
  "instant-dashboard": {
    caption: "Any sheet becomes KPIs and charts",
    before: { file: "sales.xlsx", head: ["Month", "Revenue"], rows: [["Jan", "4.2 L"], ["Feb", "6.8 L"], ["Mar", "5.5 L"]] },
    after: { kind: "custom", file: "dashboard", render: () => (
      <div className="flex h-full flex-col gap-2 p-3">
        <div className="demo-in rounded-md bg-slate-50 px-2 py-1.5 text-[11px] font-bold text-slate-800" style={d(0)}>₹16.5 L <span className="font-medium text-emerald-600">↑ 18%</span></div>
        <div className="flex flex-1 items-end gap-1.5">
          {[45, 72, 58, 88, 66].map((h, i) => <span className="demo-bar flex-1 rounded-t bg-gradient-to-t from-blue-600 to-blue-400" key={i} style={{ height: `${h}%`, ...d(i * 90) }} />)}
        </div>
      </div>
    ) },
  },
  "excel-to-powerpoint": {
    caption: "Each row becomes a slide",
    before: { file: "team.xlsx", head: ["Name", "Role"], rows: [["Asha Rao", "Design"], ["Ravi Kumar", "Sales"], ["Meera Iyer", "Ops"]] },
    after: { kind: "custom", file: "team.pptx", render: () => <Slides labels={["Asha Rao", "Ravi Kumar", "Meera Iyer"]} /> },
  },
  "sheet-to-slides": {
    caption: "A Slides template filled once per row",
    before: { file: "Certificates sheet", head: ["Name", "Course"], rows: [["Asha Rao", "Excel basics"], ["Ravi Kumar", "Excel basics"], ["Meera Iyer", "Dashboards"]] },
    after: { kind: "custom", file: "Google Slides", render: () => <Slides certificate labels={["Asha Rao", "Ravi Kumar", "Meera Iyer"]} /> },
  },
  "html-mail-merge": {
    caption: "One draft, a personal email for every row",
    before: { file: "Recipients sheet", head: ["First name", "Email"], rows: [["Asha", "asha@mail.com"], ["Ravi", "ravi@mail.com"], ["Meera", "meera@mail.com"]] },
    after: { kind: "custom", file: "Gmail", render: () => (
      <div className="space-y-1.5 p-3">
        {["Asha", "Ravi", "Meera"].map((n, i) => (
          <div className="demo-in flex items-center gap-2 rounded-md bg-white px-2 py-1.5 text-[11px] shadow-sm ring-1 ring-slate-200" key={n} style={d(i * 160)}>
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[9px] font-bold text-blue-700">{n[0]}</span>
            <span className="truncate text-slate-700">Dear <b>{n}</b>, you&rsquo;re invited…</span>
            <span className="ml-auto text-[9px] font-semibold text-emerald-600">Sent</span>
          </div>
        ))}
      </div>
    ) },
  },
  "gmail-to-sheet": {
    caption: "Matching emails listed in a sheet",
    before: { file: "Gmail inbox", head: ["From", "Subject"], rows: [["Asha Rao", "Invoice #208"], ["Ravi Kumar", "Invoice #209"], ["Newsletter", "Weekly digest"]] },
    after: { kind: "table", table: { file: "Emails sheet", head: ["Date", "From", "Subject"], rows: [[{ v: "12 Dec", mark: "add" }, { v: "Asha Rao", mark: "add" }, { v: "Invoice #208", mark: "add" }], [{ v: "14 Dec", mark: "add" }, { v: "Ravi Kumar", mark: "add" }, { v: "Invoice #209", mark: "add" }]] } },
  },
};

export function hasToolDemo(slug: string) {
  return slug in demos;
}

export function ToolDemo({ slug }: { slug: string }) {
  const demo = demos[slug];
  if (!demo) return null;
  return (
    <figure aria-label={`Preview: ${demo.caption}`} className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-blue-50/60 p-4 sm:p-6" role="img">
      <div aria-hidden="true" className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <Window file={demo.before.file} label="Before">
          <div className="relative">
            <MiniTable table={demo.before} />
            <span className="demo-scan pointer-events-none absolute inset-x-0 h-6 -translate-y-1/2 bg-gradient-to-b from-transparent via-blue-400/25 to-transparent" />
          </div>
        </Window>
        <span className="mx-auto flex h-9 w-9 rotate-90 items-center justify-center rounded-full bg-blue-600 text-white shadow-md shadow-blue-600/30 sm:rotate-0"><ArrowRight size={16} /></span>
        <Window accent file={demo.after.kind === "table" ? demo.after.table.file : demo.after.file} label="After">
          {demo.after.kind === "table" ? <MiniTable animate table={demo.after.table} /> : <div className="h-[118px]">{demo.after.render()}</div>}
        </Window>
      </div>
      <figcaption className="mt-4 text-center text-xs font-medium text-slate-500">{demo.caption}</figcaption>
    </figure>
  );
}

function Window({ file, label, accent, children }: { file: string; label: string; accent?: boolean; children: ReactNode }) {
  return (
    <div className={`overflow-hidden rounded-xl border bg-white shadow-sm ${accent ? "border-blue-200 shadow-blue-600/10" : "border-slate-200"}`}>
      <div className="flex items-center gap-1.5 border-b border-slate-100 px-3 py-2">
        <span className="h-2 w-2 rounded-full bg-red-300" /><span className="h-2 w-2 rounded-full bg-amber-300" /><span className="h-2 w-2 rounded-full bg-emerald-300" />
        <span className="ml-2 truncate text-[10px] text-slate-400">{file}</span>
        <span className={`ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${accent ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-500"}`}>{label}</span>
      </div>
      {children}
    </div>
  );
}

function MiniTable({ table, animate }: { table: Table; animate?: boolean }) {
  return (
    <table className="w-full table-fixed text-left text-[11px]">
      <thead><tr className="bg-slate-50">{table.head.map((h) => <th className="truncate px-2.5 py-1.5 font-semibold text-slate-600" key={h}>{h}</th>)}</tr></thead>
      <tbody>
        {table.rows.map((row, r) => (
          <tr className={`border-t border-slate-100 ${animate ? "demo-in" : ""}`} key={r} style={animate ? d(r * 160) : undefined}>
            {row.map((cell, c) => {
              const v = typeof cell === "string" ? cell : cell.v;
              const mark = typeof cell === "string" ? undefined : cell.mark;
              return (
                <td className="truncate px-2.5 py-1.5 text-slate-700" key={c}>
                  {mark ? <span className={`demo-mark rounded px-1 py-0.5 ${mark === "drop" ? "line-through decoration-red-400" : ""}`} style={{ "--mark": MARK[mark], ...d(r * 160) } as CSSProperties}>{v}</span> : v}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Slides({ labels, certificate }: { labels: string[]; certificate?: boolean }) {
  return (
    <div className="relative h-full p-3">
      {labels.map((label, i) => (
        <div
          className="demo-in absolute flex aspect-video w-[62%] flex-col items-start rounded-md bg-white px-2.5 py-2 text-left shadow-md ring-1 ring-slate-200"
          key={label}
          style={{ left: `${8 + i * 12}%`, top: `${8 + i * 9}%`, zIndex: i, ...d(i * 200) }}
        >
          {certificate && <span className="text-[7px] font-bold uppercase tracking-widest text-amber-600">Certificate</span>}
          <span className="text-[11px] font-bold text-slate-800">{label}</span>
          <span className="mt-1 h-1 w-10 rounded bg-blue-200" />
        </div>
      ))}
    </div>
  );
}
