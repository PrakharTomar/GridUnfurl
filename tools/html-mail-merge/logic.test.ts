import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

type Plan = {
  error?: string;
  rows: { index: number; action: "send" | "skip"; reason: string; to: string; cc: string[]; bcc: string[] }[];
};
type MergeApi = {
  findPlaceholders(texts: string[]): string[];
  fillTemplate(text: string, headers: string[], row: unknown[], html: boolean): string;
  planMerge(headers: string[], rows: unknown[][], templateTexts: string[]): Plan;
  summarisePlan(plan: Plan): { send: number; skipped: number; reasons: Record<string, number> };
  isValidEmail(value: string): boolean;
};

const source = readFileSync(join(process.cwd(), "apps-script", "html-mail-merge", "Merge.gs"), "utf8");
const context = vm.createContext({});
vm.runInContext(source, context);
const merge = context as unknown as MergeApi;
// Code.gs must at least parse as plain JavaScript (Apps Script V8).
new vm.Script(readFileSync(join(process.cwd(), "apps-script", "html-mail-merge", "Code.gs"), "utf8"));

const headers = ["Email", "First name", "Company", "Cc", "Merge status"];

describe("html mail merge: placeholders", () => {
  it("finds placeholders across subject and body, ignoring case and spacing duplicates", () => {
    expect(merge.findPlaceholders(["Hi {{First name}}", "<p>{{ first NAME }} at {{Company}}</p>"])).toEqual(["First name", "Company"]);
  });

  it("fills values, escapes HTML and keeps line breaks in HTML mode", () => {
    const row = ["a@x.co", "Asha <b>", "R&D\nTeam", "", ""];
    expect(merge.fillTemplate("Hi {{first name}}", headers, row, false)).toBe("Hi Asha <b>");
    expect(merge.fillTemplate("<p>{{First name}} · {{Company}}</p>", headers, row, true)).toBe("<p>Asha &lt;b&gt; · R&amp;D<br>Team</p>");
  });

  it("formats dates and leaves unknown placeholders untouched", () => {
    expect(merge.fillTemplate("On {{Date}}", ["Date"], [new Date(2026, 11, 19)], false)).toBe("On 19 Dec 2026");
    expect(merge.fillTemplate("{{Missing}}", headers, [], false)).toBe("{{Missing}}");
  });
});

describe("html mail merge: planning", () => {
  it("requires an Email column", () => {
    expect(merge.planMerge(["Name"], [["A"]], []).error).toMatch(/column called Email/);
  });

  it("stops when the draft uses a placeholder with no matching column", () => {
    expect(merge.planMerge(headers, [["a@x.co"]], ["Hi {{Frist name}}"]).error).toMatch(/\{\{Frist name\}\}/);
  });

  it("sends valid rows and skips sent, invalid, empty, duplicate and blank rows with reasons", () => {
    const rows = [
      ["a@example.com", "Asha", "Co", "", ""],
      ["b@example.com", "Ravi", "Co", "", "Sent"],
      ["not-an-email", "Bad", "Co", "", ""],
      ["", "No email", "Co", "", ""],
      ["A@example.com", "Asha again", "Co", "", ""],
      ["", "", "", "", ""],
      ["c@example.com", "Cc person", "Co", "boss@example.com; team@example.com", ""],
      ["d@example.com", "Bad cc", "Co", "nope", "Failed: quota"],
    ];
    const plan = merge.planMerge(headers, rows, ["Hi {{First name}}"]);
    expect(plan.rows.map((row) => row.action)).toEqual(["send", "skip", "skip", "skip", "skip", "skip", "send", "skip"]);
    expect(plan.rows.map((row) => row.reason)).toEqual([
      "",
      "Already sent",
      "Invalid email address",
      "No email address",
      "Duplicate of sheet row 2",
      "Blank row",
      "",
      "Invalid Cc/Bcc address: nope",
    ]);
    expect(plan.rows[6].cc).toEqual(["boss@example.com", "team@example.com"]);
    expect(merge.summarisePlan(plan)).toEqual({
      send: 2,
      skipped: 5,
      reasons: { "Already sent": 1, "Invalid email address": 1, "No email address": 1, "Duplicate email": 1, "Invalid Cc/Bcc address": 1 },
    });
  });

  it("retries rows that failed before (only Sent rows are skipped)", () => {
    const plan = merge.planMerge(headers, [["a@example.com", "A", "", "", "Failed: timeout"]], []);
    expect(plan.rows[0].action).toBe("send");
  });

  it("accepts common header spellings for the email column", () => {
    expect(merge.planMerge(["E-mail", "Name"], [["x@example.com", "X"]], []).rows[0].action).toBe("send");
    expect(merge.planMerge(["Email address"], [["x@example.com"]], []).rows[0].action).toBe("send");
  });

  it("validates addresses", () => {
    expect(merge.isValidEmail("first.last+tag@sub.example.co.in")).toBe(true);
    expect(merge.isValidEmail("a@b")).toBe(false);
    expect(merge.isValidEmail("a b@c.com")).toBe(false);
  });
});

describe("html mail merge: built-in example", () => {
  const api = context as unknown as MergeApi & { EXAMPLE_SUBJECT: string; EXAMPLE_TEXT: string; exampleHtml(): string; HOW_TO_ROWS: string[][] };
  it("uses only placeholders that the default Recipients columns provide", () => {
    const plan = merge.planMerge(headers, [["a@example.com", "Asha", "Sample Co", "", ""]], [api.EXAMPLE_SUBJECT, api.exampleHtml()]);
    expect(plan.error).toBeUndefined();
    expect(merge.fillTemplate(api.EXAMPLE_SUBJECT, headers, ["a@example.com", "Asha", "Sample Co"], false)).toBe("Invitation for Asha – Demo Day");
  });
  it("writes the how-to as single-column rows", () => {
    expect(api.HOW_TO_ROWS.every((row) => row.length === 1)).toBe(true);
    expect(api.exampleHtml()).toContain("<p>Hi {{First name}},</p>");
  });
});

describe("html mail merge: manifest", () => {
  const manifest = JSON.parse(readFileSync(join(process.cwd(), "apps-script", "html-mail-merge", "appsscript.json"), "utf8")) as { oauthScopes: string[] };
  const code = readFileSync(join(process.cwd(), "apps-script", "html-mail-merge", "Code.gs"), "utf8");
  it("declares a scope for every Google service the script calls", () => {
    const needs: [RegExp, string][] = [
      [/Session\.get(Active|Effective)User\(\)\.getEmail/, "https://www.googleapis.com/auth/userinfo.email"],
      [/GmailApp\./, "https://mail.google.com/"],
      [/MailApp\.getRemainingDailyQuota/, "https://www.googleapis.com/auth/script.send_mail"],
      [/SpreadsheetApp\./, "https://www.googleapis.com/auth/spreadsheets.currentonly"],
      [/(HtmlService|getUi)\b/, "https://www.googleapis.com/auth/script.container.ui"],
    ];
    for (const [pattern, scope] of needs) {
      if (pattern.test(code)) expect(manifest.oauthScopes).toContain(scope);
    }
  });
});

describe("html mail merge: ready-made templates", async () => {
  const { emailTemplates, templateBodyHtml, templateColumns } = await import("./templates");
  it("has unique ids and opens with a Dear {{First name}} greeting", () => {
    expect(new Set(emailTemplates.map((item) => item.id)).size).toBe(emailTemplates.length);
    for (const template of emailTemplates) expect(template.body.startsWith("Dear {{First name}},")).toBe(true);
  });
  it("lists the columns each template needs, and the merge accepts them", () => {
    const invoice = emailTemplates.find((item) => item.id === "payment-reminder")!;
    expect(templateColumns(invoice)).toEqual(["Invoice no", "Due date", "First name", "Amount"]);
    for (const template of emailTemplates) {
      const columns = ["Email", ...templateColumns(template)];
      const plan = merge.planMerge(columns, [["a@example.com", ...templateColumns(template).map(() => "x")]], [template.subject, templateBodyHtml(template)]);
      expect(plan.error).toBeUndefined();
      expect(plan.rows[0].action).toBe("send");
    }
  });
  it("turns paragraphs into HTML and escapes special characters", () => {
    const html = templateBodyHtml({ id: "t", name: "t", useFor: "", subject: "", body: "Dear {{First name}},\n\nA & B <ok>\nLine two" });
    expect(html).toBe("<p>Dear {{First name}},</p><p>A &amp; B &lt;ok&gt;<br>Line two</p>");
  });
});
