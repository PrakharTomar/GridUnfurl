# GridUnfurl project instructions

- Every tool runs 100% in the browser. Tools make no network requests after page load, and user files are never uploaded.
- Each tool lives in `tools/<slug>/` and contains `Tool.tsx` (UI), `logic.ts` (pure functions with no DOM access), `logic.test.ts` (Vitest tests using files from `fixtures/<slug>/`), and `meta.ts` (title, one-line result, description, category, version, keywords, and FAQ).
- Run heavy processing in a Web Worker and show progress while it runs.
- Register every tool in `tools/registry.ts`. Generate the sidebar, search, category pages, and sitemap from the registry.
- Use ExcelJS for styled XLSX files, PapaParse for CSV, PptxGenJS for PowerPoint, pdf-lib for PDFs, and libphonenumber-js for phone numbers.
- Never hard-code a user's column names. When a tool needs columns, let users map them with dropdowns pre-filled by guessing from headers.
- Use plain-language errors, preview results before download, and never modify the original file.
- Design for a light theme with a neutral background, one blue accent, green success states, Inter, rounded-xl cards, generous spacing, WCAG AA contrast, and mobile responsiveness.
- Do not add accounts, payments, databases, analytics, or testimonials.
