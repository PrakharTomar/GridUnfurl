import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

type Message = { id?: string; date: Date; from: string; to?: string; cc?: string; subject: string; body?: string; attachments?: string[]; labels?: string[]; link?: string };
type Api = {
  EMAIL_COLUMNS: string[];
  CONTACT_COLUMNS: string[];
  safeCell(value: unknown): unknown;
  parseAddress(raw: string): { name: string; email: string };
  splitAddressList(raw: string): { name: string; email: string }[];
  buildGmailQuery(fields: Record<string, unknown>): string;
  clipText(value: string, max: number): string;
  emailRow(message: Message, bodyLength: number): unknown[];
  contactRows(messages: Message[]): unknown[][];
};

const dir = join(process.cwd(), "apps-script", "gmail-to-sheet");
const context = vm.createContext({});
vm.runInContext(readFileSync(join(dir, "Extract.gs"), "utf8"), context);
const api = context as unknown as Api;
const code = readFileSync(join(dir, "Code.gs"), "utf8");
new vm.Script(code);

describe("gmail to sheet: addresses", () => {
  it("parses names, quotes and bare addresses", () => {
    expect(api.parseAddress('"Rao, Asha" <Asha.Rao@Example.com>')).toEqual({ name: "Rao, Asha", email: "asha.rao@example.com" });
    expect(api.parseAddress("orders@shop.example")).toEqual({ name: "", email: "orders@shop.example" });
    expect(api.parseAddress("Undisclosed recipients")).toEqual({ name: "", email: "" });
  });

  it("splits lists without breaking quoted commas", () => {
    expect(api.splitAddressList('"Rao, Asha" <a@x.co>, b@y.co; Ravi <r@z.co>').map((item) => item.email)).toEqual(["a@x.co", "b@y.co", "r@z.co"]);
    expect(api.splitAddressList("")).toEqual([]);
  });
});

describe("gmail to sheet: search builder", () => {
  it("turns friendly fields into a Gmail search", () => {
    expect(api.buildGmailQuery({
      from: "orders@shop.example",
      subject: "invoice (March)",
      label: "Client work",
      after: new Date(2026, 3, 1),
      before: new Date(2026, 5, 30),
      hasAttachment: "Yes",
      advanced: "-is:spam",
    })).toBe("from:orders@shop.example subject:(invoice March) label:Client-work after:2026/04/01 before:2026/06/30 has:attachment -is:spam");
  });

  it("quotes multi-word names and ignores empty or non-date values", () => {
    expect(api.buildGmailQuery({ from: "Asha Rao", to: "", after: "", hasAttachment: "No" })).toBe('from:"Asha Rao"');
    expect(api.buildGmailQuery({})).toBe("");
  });
});

describe("gmail to sheet: rows", () => {
  const message: Message = {
    id: "m1",
    date: new Date(2026, 0, 5),
    from: "Asha Rao <asha@example.com>",
    to: "me@example.com, Team <team@example.com>",
    cc: "",
    subject: "=SUM(A1) quarterly numbers",
    body: "Hello   there,\n\nPlease find the report attached. ".repeat(20),
    attachments: ["report.pdf", "data.xlsx"],
    labels: ["Clients"],
    link: "https://mail.google.com/mail/u/0/#all/t1",
  };

  it("builds one row per email in column order, safely", () => {
    const row = api.emailRow(message, 40);
    expect(row).toHaveLength(api.EMAIL_COLUMNS.length);
    expect(row.slice(1, 6)).toEqual(["Asha Rao", "asha@example.com", "me@example.com, team@example.com", "", "'=SUM(A1) quarterly numbers"]);
    expect((row[6] as string).length).toBe(40);
    expect(row[6]).toMatch(/^Hello there, Please find/);
    expect(row.slice(7)).toEqual(["report.pdf, data.xlsx", "Clients", message.link, "m1"]);
  });

  it("groups senders into a contact list, most active first", () => {
    const rows = api.contactRows([
      { date: new Date(2026, 0, 1), from: "asha@example.com", subject: "First" },
      { date: new Date(2026, 0, 9), from: "Asha Rao <ASHA@example.com>", subject: "Latest" },
      { date: new Date(2026, 0, 3), from: "Ravi <ravi@example.com>", subject: "Hi" },
      { date: new Date(2026, 0, 4), from: "no address here", subject: "Ignored" },
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual(["Asha Rao", "asha@example.com", 2, new Date(2026, 0, 1), new Date(2026, 0, 9), "Latest"]);
    expect(rows[1].slice(0, 3)).toEqual(["Ravi", "ravi@example.com", 1]);
    expect(rows[0]).toHaveLength(api.CONTACT_COLUMNS.length);
  });

  it("protects formula-like values only", () => {
    expect(api.safeCell("+91 98765")).toBe("'+91 98765");
    expect(api.safeCell("hello")).toBe("hello");
    expect(api.safeCell(5)).toBe(5);
  });
});

describe("gmail to sheet: manifest", () => {
  const manifest = JSON.parse(readFileSync(join(dir, "appsscript.json"), "utf8")) as { oauthScopes: string[] };
  it("declares a scope for every Google service the script calls", () => {
    const needs: [RegExp, string][] = [
      [/Session\.get(Active|Effective)User\(\)\.getEmail/, "https://www.googleapis.com/auth/userinfo.email"],
      [/GmailApp\./, "https://mail.google.com/"],
      [/SpreadsheetApp\./, "https://www.googleapis.com/auth/spreadsheets.currentonly"],
      [/getUi\b/, "https://www.googleapis.com/auth/script.container.ui"],
    ];
    for (const [pattern, scope] of needs) if (pattern.test(code)) expect(manifest.oauthScopes).toContain(scope);
  });

  it("never sends, deletes or changes email", () => {
    expect(code).not.toMatch(/\.(sendEmail|moveToTrash|markRead|markUnread|addLabel|removeLabel|star|unstar|createDraft|reply|forward)\(/);
  });
});
