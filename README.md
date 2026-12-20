<div align="center">

<img src="public/favicon.svg" width="72" height="72" alt="GridUnfurl logo" />

# GridUnfurl

**Free tools for the busywork around your work.**
Match lists, clean data, build dashboards and send mail merges, right in your browser.
No sign-up, and your files never leave your device.

[**Open the site →**](https://www.gridunfurl.workers.dev) · [Guides](https://www.gridunfurl.workers.dev/guides) · [Request an automation](https://www.gridunfurl.workers.dev/request)

[![CI](https://github.com/PrakharTomar/GridUnfurl/actions/workflows/ci.yml/badge.svg)](https://github.com/PrakharTomar/GridUnfurl/actions/workflows/ci.yml)
![Tools](https://img.shields.io/badge/tools-12-2563eb)
![Tests](https://img.shields.io/badge/tests-235%20passing-16a34a)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Cloudflare](https://img.shields.io/badge/hosted%20on-Cloudflare-f38020?logo=cloudflare&logoColor=white)

<br />

<img src="docs/images/home.png" alt="GridUnfurl homepage" width="900" />

</div>

---

## Contents

- [What it is](#what-it-is)
- [The tools](#the-tools)
- [See it in action](#see-it-in-action)
- [How it works](#how-it-works)
- [Privacy by design](#privacy-by-design)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Run it locally](#run-it-locally)
- [Add a new tool](#add-a-new-tool)
- [Quality and testing](#quality-and-testing)
- [Deployment](#deployment)
- [Roadmap](#roadmap)

---

## What it is

GridUnfurl is a website of **one-click automations** for everyday office work: the spreadsheet, email and slide chores that eat hours every week.

Most "free converters" ask you to upload your file to their server. GridUnfurl works the other way round:

| | Typical online tool | GridUnfurl |
| --- | --- | --- |
| Where your file goes | Uploaded to someone's server | **Stays in your browser** |
| Sign-up | Often required | **Never** |
| Price | Free tier, then paywall | **Free** |
| Messy real-world files | Often break | Built and tested for them |
| Preview before download | Rare | **Always** |

It's built for India and global users from day one: Indian phone formats and lakh/crore number grouping are handled alongside international ones.

---

## The tools

<table>
<tr><th>Tool</th><th>What it does</th><th>Runs in</th></tr>
<tr><td colspan="3"><b>Excel & Sheets</b></td></tr>
<tr><td>⭐ <b>List Matcher</b></td><td>Match two spreadsheets on names, phones and emails, and see <i>why</i> each match was made.</td><td>Browser</td></tr>
<tr><td>⭐ <b>Instant Dashboard</b></td><td>Drop in any spreadsheet and get the right KPIs and charts in seconds. Detects 17 kinds of business data.</td><td>Browser</td></tr>
<tr><td><b>Data Cleaner</b></td><td>Fix messy names, phones and emails in one pass, with every change listed.</td><td>Browser</td></tr>
<tr><td><b>Duplicate Finder</b></td><td>Find exact and near-duplicate rows, keep the first, review what was removed.</td><td>Browser</td></tr>
<tr><td><b>Sheet Merger</b></td><td>Join two sheets on a shared column, like VLOOKUP for every column at once.</td><td>Browser</td></tr>
<tr><td><b>Column Splitter</b></td><td>Split full names, emails or any separated column into new columns.</td><td>Browser</td></tr>
<tr><td><b>Excel Formatter</b></td><td>Turn a raw export into a clean, readable Excel sheet.</td><td>Browser</td></tr>
<tr><td colspan="3"><b>PowerPoint & Documents</b></td></tr>
<tr><td><b>Excel to PowerPoint</b></td><td>Rows become slides: one per row, card grids or tables, with an editable chart slide.</td><td>Browser</td></tr>
<tr><td><b>Sheet to Google Slides</b></td><td>Fill your own Slides design once per row: certificates, ID cards, badges.</td><td>Your Google account</td></tr>
<tr><td colspan="3"><b>Email</b></td></tr>
<tr><td>⭐ <b>HTML Mail Merge for Gmail</b></td><td>Send a personal copy of one Gmail draft to everyone in a sheet, with <code>{{placeholders}}</code>.</td><td>Your Google account</td></tr>
<tr><td><b>Gmail to Sheet</b></td><td>Copy the emails you choose into a Google Sheet, read-only.</td><td>Your Google account</td></tr>
<tr><td colspan="3"><b>Data & Files</b></td></tr>
<tr><td><b>PDF Table to Excel</b></td><td>Pull tables out of text-based PDFs into an editable workbook.</td><td>Browser</td></tr>
</table>

⭐ = the three "start here" tools featured on the homepage. Every tool has a [step-by-step guide](https://www.gridunfurl.workers.dev/guides).

---

## See it in action

Every tool page opens with a short looping preview of what the tool does:

<p align="center"><img src="docs/images/tool-preview.gif" alt="Animated preview: a list is scanned, then the matched results build in" width="760" /></p>

<table>
<tr>
<td width="50%"><img src="docs/images/start-here.png" alt="Start here section with three featured tools" /><br /><sub><b>Homepage:</b> three featured tools, each with a live mini preview.</sub></td>
<td width="50%"><img src="docs/images/tool-page.png" alt="A tool page" /><br /><sub><b>Tool page:</b> icon header, key facts, a preview, then the tool itself.</sub></td>
</tr>
<tr>
<td><img src="docs/images/list-matcher-results.png" alt="List Matcher results" /><br /><sub><b>List Matcher:</b> matched, possible and unmatched rows, each with a score and the reason.</sub></td>
<td><img src="docs/images/instant-dashboard.png" alt="Instant Dashboard" /><br /><sub><b>Instant Dashboard:</b> data type detected, KPIs and charts chosen automatically, all editable.</sub></td>
</tr>
<tr>
<td><img src="docs/images/excel-to-powerpoint.png" alt="Excel to PowerPoint result" /><br /><sub><b>Excel to PowerPoint:</b> a card-grid deck with a chart slide, previewed before download.</sub></td>
<td><img src="docs/images/sheets-template-tool.png" alt="Google Sheets template tool" /><br /><sub><b>Google Sheets tools:</b> one click copies a ready-made template into your own Drive.</sub></td>
</tr>
<tr>
<td><img src="docs/images/guide.png" alt="A guide page" /><br /><sub><b>Guides:</b> plain how-tos written for what people search, linked to each tool.</sub></td>
<td align="center"><img src="docs/images/mobile.png" alt="Mobile view" width="230" /><br /><sub><b>Mobile:</b> every page works on a phone.</sub></td>
</tr>
</table>

---

## How it works

GridUnfurl is a **static website**. There's no application server and no database for files. The tools are JavaScript that runs on the visitor's own device.

```mermaid
flowchart LR
    U([Visitor]) -->|opens a page| CF[Cloudflare<br/>static pages]
    CF -->|HTML, JS, CSS| B

    subgraph B [Visitor's browser]
        direction TB
        UI[Tool page<br/>React UI] -->|file + options| W[Web Worker<br/>does the heavy work]
        W -->|preview + progress| UI
        W -->|new .xlsx / .pptx| D[(Download)]
    end

    subgraph G [Visitor's Google account]
        T[Copied Sheet +<br/>Apps Script]
    end

    UI -. "Make a copy" .-> T
    R[Request form] -->|typed fields only| AS[Apps Script<br/>web app] --> S[(Request sheet<br/>+ email)]
    F[Footer counter] -->|/api/visits| DO[Cloudflare Worker<br/>+ Durable Object]
```

There are two kinds of tool:

**1. Browser tools (9 tools).** The file is read and processed entirely inside the visitor's browser:

```mermaid
sequenceDiagram
    actor User
    participant Page as Tool page
    participant Worker as Web Worker
    User->>Page: Drop a file (or "Try with sample data")
    Page->>Worker: File bytes
    Worker->>Worker: Read CSV / Excel / PDF, find the header row,<br/>tidy messy cells, guess columns
    Worker-->>Page: Columns + preview
    User->>Page: Check the guessed columns and options
    Page->>Worker: Run
    Worker-->>Page: Progress updates
    Worker-->>Page: Result preview + new file
    User->>Page: Download (the original is never changed)
```

Heavy work runs in a **Web Worker**, so the page never freezes. Files up to 50,000 rows are handled.

**2. Google Sheets template tools (3 tools).** Mail merge, Gmail extraction and Slides generation have to live inside Google. The visitor clicks **Make a copy**. Google copies a template sheet, with its Apps Script, into the visitor's own Drive. The script then runs in their account under their permissions. GridUnfurl never sees their emails or files.

### What every tool shares

All browser tools read files through one shared reader (`tools/excel-formatter/logic.ts`), so every tool handles messy, real-world files the same way:

- finds the real header row below title rows
- puts multi-line headers on one line and removes web footnote marks like `[1]`
- fills categories merged down a column and strips invisible characters
- picks the sheet with the most data
- skips trailing "Total" rows where they'd be double counted

---

## Privacy by design

| Data | Where it goes |
| --- | --- |
| Files you drop into a tool | **Nowhere.** Processed in your browser, never uploaded. |
| Sheets template tools | Run inside **your own** Google account on **your own** files. |
| Request form | Only the fields you type, sent to a Google Sheet owned by the site. |
| Visit counter | A single number. No cookies, no IP address, no device details stored. |

Tools make **no network requests** after the page loads. This is a project rule (see [`AGENTS.md`](AGENTS.md)) and is checked in testing.

---

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | **Next.js 16** (static export), **React 19** | Pages pre-built to plain files: fast, cheap, secure |
| Language | **TypeScript 5** | Catches mistakes before users do |
| Styling | **Tailwind CSS 4**, shadcn/ui-style components, lucide icons | Consistent, accessible design |
| Spreadsheets | **ExcelJS** (styled .xlsx), **PapaParse** (CSV) | Real Excel output with formatting |
| Slides | **PptxGenJS** | Editable .pptx with native charts |
| PDF | **pdf.js** | Reads text-based PDFs in the browser |
| Phones | **libphonenumber-js** | Indian and international numbers |
| Charts | **Recharts** | Interactive dashboard charts |
| Google tools | **Google Apps Script** | Runs in the user's own Google account |
| Hosting | **Cloudflare Workers** (static assets + one Durable Object) | Free tier, global, fast |
| Tests | **Vitest**, Playwright browser checks | Every tool tested on messy files |

---

## Project structure

```text
GridUnfurl/
├── app/                    Pages (Next.js App Router)
│   ├── page.tsx              Homepage
│   ├── tools/[slug]/         One page per tool, generated from the registry
│   ├── guides/               Guides index and one guide per tool
│   ├── category/[slug]/      Category pages
│   └── request/ about/ privacy/ terms/
├── tools/                  One folder per tool
│   ├── registry.ts           The list of tools; drives nav, search, sitemap
│   └── <slug>/
│       ├── Tool.tsx            The tool's interface
│       ├── logic.ts            Pure functions: the actual work, no browser APIs
│       ├── logic.test.ts       Tests against the files in fixtures/<slug>/
│       ├── worker.ts           Runs logic in a Web Worker
│       ├── meta.ts             Title, summary, category, FAQ, version
│       └── sample-data.ts      Realistic, messy sample for "Try with sample data"
├── apps-script/            Google Apps Script for the Sheets template tools
├── components/             Site shell, footer, tool page, previews, buttons
├── guides/                 Guide content + tests
├── lib/                    Shared matching and normalising (names, phones, emails)
├── fixtures/               Messy test files for every tool
├── specs/                  One spec per tool, written before it was built
├── worker/                 Cloudflare Worker: visit counter API
└── wrangler.jsonc          Cloudflare config
```

---

## Run it locally

Requires **Node.js 20+** (CI uses Node 24).

```bash
git clone https://github.com/PrakharTomar/GridUnfurl.git
cd GridUnfurl
npm install
npm run dev          # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm test` | Run all tests (Vitest) |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Build the static site into `out/` |
| `npx wrangler dev` | Run the built site with the Cloudflare Worker (counter API) |

**Optional environment variables** (set in Cloudflare for production):

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public site address, used in the sitemap and metadata |
| `NEXT_PUBLIC_REQUEST_ENDPOINT` | Apps Script web app URL for the request form ([setup](apps-script/request-intake/README.md)) |
| `NEXT_PUBLIC_TEMPLATE_HTML_MAIL_MERGE` | Template sheet link for the Mail Merge tool |
| `NEXT_PUBLIC_TEMPLATE_GMAIL_TO_SHEET` | Template sheet link for Gmail to Sheet |
| `NEXT_PUBLIC_TEMPLATE_SHEET_TO_SLIDES` | Template sheet link for Sheet to Slides |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | Google Search Console ownership code (the `content` value only) |
| `NEXT_PUBLIC_BING_SITE_VERIFICATION` | Bing Webmaster Tools ownership code (the `content` value only) |

Without these, the site still builds. The request form falls back to email, and template tools show "coming soon".

---

## Add a new tool

Every tool follows the same pattern, so adding one is mechanical:

```mermaid
flowchart LR
    A[Write<br/>specs/slug.md] --> B[Add messy files to<br/>fixtures/slug/]
    B --> C[logic.ts +<br/>logic.test.ts]
    C --> D[worker.ts +<br/>Tool.tsx]
    D --> E[meta.ts +<br/>sample-data.ts]
    E --> F[Register in<br/>tools/registry.ts]
    F --> G[Preview in tool-demo.tsx<br/>+ a guide]
    G --> H[Open a PR:<br/>CI must pass]
```

A tool isn't done until it passes the publishing checklist in [`AGENTS.md`](AGENTS.md):

- accepts .xlsx and .csv, and handles 50,000 rows without freezing
- has a "Try with sample data" button with a realistic messy sample
- previews before download and never changes the original file
- shows plain-language errors and makes no network calls
- passes at least 3 messy fixtures
- has no real company or person data anywhere

---

## Quality and testing

- **235 automated tests** across 23 test files, run on every pull request by GitHub Actions (typecheck → test → build).
- **Messy-file fixtures** for every tool: title rows, merged cells, multi-line headers, footnotes, totals rows, mixed phone formats.
- **Apps Script tests:** the scripts' pure helpers run in Node, including a check that every Google service used has its permission declared.
- **Browser checks** with Playwright: each tool's sample run, uploads, downloads, mobile layout, and no console errors.
- `main` is protected: changes land only through pull requests that pass CI.

---

## Deployment

The site deploys automatically to Cloudflare whenever `main` changes.

```mermaid
flowchart LR
    PR[Pull request] --> CI{GitHub Actions<br/>typecheck · test · build}
    CI -->|pass| M[Merge to main]
    M --> CB[Cloudflare Workers Builds<br/>npm run build]
    CB --> WD[npx wrangler deploy]
    WD --> L([Live site])
```

`wrangler.jsonc` serves the static `out/` folder. Only `/api/*` runs Worker code: the visit counter, backed by one Durable Object.

---

## Roadmap

- [x] Phase 0: setup, brand, hosting, CI
- [x] Phase 1: 12 tools, guides, previews, messy-data handling, visit counter
- [ ] Custom domain and Google Search Console
- [ ] Privacy-friendly analytics (Cloudflare Web Analytics)
- [ ] Outside user testing (5 people) and fixes
- [ ] More tools and guides from user requests
- [ ] Phase 4: the paid **Outreach & Events Kit** (Razorpay for India, global payments)

Have an idea? [Request an automation](https://www.gridunfurl.workers.dev/request).

---

<div align="center">

Made by **Prakhar Tomar** · [YouTube](https://www.youtube.com/@GridUnfurl) · [Instagram](https://www.instagram.com/gridunfurl) · gridunfurl@gmail.com

</div>
