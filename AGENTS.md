# GridUnfurl project instructions

- Every tool runs 100% in the browser. Tools make no network requests after page load, and user files are never uploaded.
- Exception: /request sends only the typed form fields to the Apps Script endpoint. Tools never make network requests.
- Exception: the footer visit counter calls /api/visits (worker/index.ts, one Durable Object). It sends and stores nothing about the visitor. Tools themselves still make no network requests.
- Each tool lives in `tools/<slug>/` and contains `Tool.tsx` (UI), `logic.ts` (pure functions with no DOM access), `logic.test.ts` (Vitest tests using files from `fixtures/<slug>/`), and `meta.ts` (title, one-line result, description, category, version, keywords, and FAQ).
- Run heavy processing in a Web Worker and show progress while it runs.
- Register every tool in `tools/registry.ts`. Generate the sidebar, search, category pages, and sitemap from the registry.
- Use ExcelJS for styled XLSX files, PapaParse for CSV, PptxGenJS for PowerPoint, pdf-lib for PDFs, and libphonenumber-js for phone numbers.
- Never hard-code a user's column names. When a tool needs columns, let users map them with dropdowns pre-filled by guessing from headers.
- Use plain-language errors, preview results before download, and never modify the original file.
- Design for a light theme with a neutral background, one blue accent, green success states, Inter, rounded-xl cards, generous spacing, WCAG AA contrast, and mobile responsiveness.
- Do not add accounts, payments, databases, analytics, or testimonials.

## Google Sheets template tools
- Tools that must live in Google Sheets or Gmail set `delivery: "sheets-template"` in meta.ts. Their Apps Script lives in `apps-script/<slug>/`, pure helpers in a separate .gs file with Vitest tests in `tools/<slug>/logic.test.ts`. The page shows a "Make a copy" button from `tools/sheets-templates.ts`. The file-input, worker and 50,000-row checklist items do not apply; preview-before-send, plain-language errors and never sending twice do.

## Publishing checklist (a tool is not done until all pass)
- Accepts .xlsx and .csv.
- Handles 50,000 rows without freezing (Web Worker); clear message above that limit.
- "Try with sample data" button using a realistic messy sample.
- Preview before download; the original file is never changed.
- Plain-language errors, never a stack trace.
- No network calls after page load.
- Passes at least 3 messy fixtures in fixtures/<slug>/.
- Guide section and GIF slot on the tool page.
- Version in meta.ts and one line in CHANGELOG.md.
- No real company, organisation, person or sheet names, IDs, logos or data in code, samples or screenshots.

## Workflow
- Build each tool from specs/<slug>.md. Read the spec first; if it conflicts with these rules, stop and ask.
- One tool or fix per branch.
- End every task with a "Review packet": what changed (max 5 bullets), checklist pass/fail per item, npm test summary, anything not done and why.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
