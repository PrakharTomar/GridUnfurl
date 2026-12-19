# Sheet to Google Slides Generator (Google Sheets template)

Files: `Code.gs` (menu, template check, generation), `Fill.gs` (pure helpers, unit-tested in `tools/sheet-to-slides/logic.test.ts`), `appsscript.json` (scopes: this sheet, Slides, Drive for copies and PDFs).

## Publish the template (once, from the GridUnfurl Google account)
1. Create a blank Google Sheet named **GridUnfurl – Sheet to Slides**.
2. Extensions → Apps Script. Delete the sample code.
3. Project Settings (gear) → tick **Show "appsscript.json" manifest file**. Paste `appsscript.json`.
4. Add files `Code` and `Fill` and paste `Code.gs` and `Fill.gs`. Save.
5. Back in the sheet, reload. Run **GridUnfurl Slides → 1. Set up sheets** (allow access when asked). This creates the Data, Settings and How to use tabs with two sample rows.
   **Do not run Create a sample template or Generate slides in the template.** Settings B1 must stay empty so each visitor links their own template.
6. Share → General access → **Anyone with the link → Viewer**.
7. Copy the sheet URL. In Cloudflare → gridunfurl → Settings → Builds → Variables and secrets, add `NEXT_PUBLIC_TEMPLATE_SHEET_TO_SLIDES` = that URL, then redeploy.

## Updating the script
Paste the new files into the template's Apps Script and save. New copies get the update; existing copies keep their version.
